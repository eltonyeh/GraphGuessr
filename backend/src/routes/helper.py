import os
from xml.parsers.expat import model
import requests
import openai
import time
from routes.prompts import Phase_1_Template, Phase_2_Template, coordinates_prompt
import json

client = openai.OpenAI(
    api_key=os.getenv("LITE_LLM"),
    base_url="https://aikey-gateway.ivia.ch"
)

def call_gemini(prompt: str) -> str:
    response = client.chat.completions.create(
        # gemini-2.5-flash
        model="gemini/ggap/gemini-3-flash-preview",
        messages=[
            {"role": "user", "content": prompt}
        ]
    )
    return response.choices[0].message.content

### wikidata
WIKIDATA_ENDPOINT = "https://query.wikidata.org/sparql"

def get_coords_by_qid(qid: str):
    try:
        resp = requests.get("https://www.wikidata.org/w/api.php", params={
            "action": "wbgetentities",
            "ids": qid,
            "props": "claims",
            "format": "json",
        }, headers={"User-Agent": "KnowledgeGraphRouter/1.0"}, timeout=10)
        resp.raise_for_status()

        claims = resp.json()["entities"][qid]["claims"]
        coord = claims["P625"][0]["mainsnak"]["datavalue"]["value"]
        return coord["latitude"], coord["longitude"]

    except (requests.RequestException, KeyError, IndexError):
        return None
        

def query_wikidata(sparql_query: str):
    res = None
    headers = {
        "Accept": "application/sparql-results+json",
        "User-Agent": "KnowledgeGraphRouter/1.0"
    }
    retries_limit = 1
    for i in range(retries_limit):
        try:
            response = requests.get(
                WIKIDATA_ENDPOINT,
                params={"query": sparql_query},
                headers=headers,
                timeout= 10
            )
            response.raise_for_status()
            res = response.json()
            break
        except:
            continue
    return res

def resolve_wikidata_ids(search_terms, language="en", loc_to_qid={}):
    search_endpoint = "https://www.wikidata.org/w/api.php"
    headers = {"User-Agent": "KnowledgeGraphRouter/1.0"}

    def has_coords(qids: list[str]) -> set[str]:
        resp = requests.get(search_endpoint, params={
            "action": "wbgetentities",
            "ids": "|".join(qids),
            "props": "claims",
            "format": "json",
        }, headers=headers)
        entities = resp.json().get("entities", {})
        return {
            qid for qid, data in entities.items()
            if "P625" in data.get("claims", {})
        }

    for term in search_terms:
        params = {
            "action": "wbsearchentities",
            "format": "json",
            "language": language,
            "uselang": language,
            "search": term,
            "limit": 10
        }

        retries_limit = 3
        while retries_limit:
            try:
                response = requests.get(search_endpoint, headers=headers, params=params)
                response.raise_for_status()
                data = response.json()

                if "search" not in data or len(data["search"]) == 0:
                    print(f"Warning: No Wikidata match found for '{term}'")
                    loc_to_qid[term] = None
                    break

                qids = [r["id"] for r in data["search"]]
                qid_with_coords = has_coords(qids)

                loc_to_qid[term] = next(
                    (q for q in qids if q in qid_with_coords),
                    None
                )

                if loc_to_qid[term] is None:
                    print(f"Warning: No geo match found for '{term}'")

                break

            except requests.exceptions.RequestException as e:
                time.sleep(0.5)
                retries_limit -= 1
                loc_to_qid[term] = None

        time.sleep(0.2)

    return loc_to_qid

def build_graph(target_id, target_label, ego_result, spatial_result, path_results):
    nodes = {}
    edges = []
    edge_counter = 1

    # 1. Add target node
    nodes[target_id] = {"id": target_id, "label": target_label, "isTarget": True}

    # 2. From EGO: add P131 admin container as intermediate node
    #    and connect it to the target
    if ego_result != None:
        for binding in ego_result["results"]["bindings"]:
            try:
                prop = binding["property"]["value"]
                if "P131" in prop:
                    node_id = "wd:" + binding["o"]["value"].split("/")[-1]
                    label = binding["oLabel"]["value"]
                    if node_id not in nodes:
                        nodes[node_id] = {"id": node_id, "label": label, "isTarget": False}
                    edges.append({
                        "id": f"e{edge_counter}",
                        "nodeA": node_id,
                        "nodeB": target_id
                    })
                    edge_counter += 1
            except:
                continue

    # 3. From SPATIAL: register each neighbor
    if spatial_result != None:
        neighbor_ids = []
        for binding in spatial_result["results"]["bindings"]:
            try:
                node_id = "wd:" + binding["neighbor"]["value"].split("/")[-1]
                label = binding["neighborLabel"]["value"]
                if node_id not in nodes:
                    nodes[node_id] = {"id": node_id, "label": label, "isTarget": False}
                neighbor_ids.append(node_id)
            except:
                continue

    # 4. From PATH results: connect each neighbor to its closest known node
    #    path_results is a dict: { neighbor_id -> path_binding }
    if path_results != None:
        for neighbor_id, path_binding in path_results.items():
            try:
                bindings = path_binding["results"]["bindings"]
                if not bindings:
                    # No path found → connect directly to target as fallback
                    edges.append({
                        "id": f"e{edge_counter}",
                        "nodeA": neighbor_id,
                        "nodeB": target_id
                    })
                else:
                    b = bindings[0]  # Already ordered by length, take shortest
                    length = int(b["length"]["value"])

                    if length == 1:
                        # Direct connection to NODE_ID
                        edges.append({
                            "id": f"e{edge_counter}",
                            "nodeA": neighbor_id,
                            "nodeB": target_id  # or whichever NODE_ID was queried
                        })
                    else:
                        # Use mid2 as the anchor (it's the node just before NODE_ID)
                        mid2_id = "wd:" + b["mid2"]["value"].split("/")[-1]
                        mid2_label = b["mid2Label"]["value"]
                        if mid2_id not in nodes:
                            nodes[mid2_id] = {"id": mid2_id, "label": mid2_label, "isTarget": False}
                            # Also add edge from mid2 to its parent (target or known node)
                            edges.append({
                                "id": f"e{edge_counter}",
                                "nodeA": mid2_id,
                                "nodeB": target_id
                            })
                            edge_counter += 1
                        edges.append({
                            "id": f"e{edge_counter}",
                            "nodeA": neighbor_id,
                            "nodeB": mid2_id
                        })
                edge_counter += 1
            except:
                continue

    return {
        "nodes": list(nodes.values()),
        "edges": edges
    }


def parse_spatial_result(spatial_result, loc_to_qid = {}, locations = []):
    
    if spatial_result == None:
        return loc_to_qid, locations
    for b in spatial_result["results"]["bindings"]:
        try:
            qid = b["neighbor"]["value"].split("/")[-1]   # e.g. "Q3434130"
            label = b["neighborLabel"]["value"]           # e.g. "Højbro Plads"
            
            loc_to_qid[label] = qid
            locations.append(label)
        except:
            continue
    
    return loc_to_qid, locations

if __name__ == "__main__":

    test_prompt = "user input xxxxxxxx"
    # Phase 0: LLM gues some options

    locatioins = ["zurich"]
    for idx, location in enumerate(locatioins[:1]):
        # ============================================================
        # Phase 1: [Gemini] Entity & Hallmark Resolver
        # ============================================================
        prompt = Phase_1_Template(location)
        phase_1_output = call_gemini(prompt)
        try: 
            phase_1_output = json.loads(phase_1_output)
        except json.JSONDecodeError:
            print(f"Critical Error: Invalid JSON received from Gemini for location '{location}'. Aborting.")
            continue
        # phase_1_output = {'target_name_search': 'Copenhagen', 'target_persona': 'Historic Nordic Coastal Capital City', 'is_spatial': True, 'hallmark_nodes_search': ['The Little Mermaid', 'Tivoli Gardens', 'Nyhavn', 'Amalienborg Palace', 'Christiansborg Palace', 'Rosenborg Castle', 'Øresund Bridge', 'Round Tower', 'Copenhagen City Hall', "Frederik's Church"]}
        target = phase_1_output["target_name_search"]
        locations = [ phase_1_output["target_name_search"] ] + phase_1_output["hallmark_nodes_search"]

        # Q_ID + resolve coordinates
        loc_to_qid = resolve_wikidata_ids(locations)
        if loc_to_qid[target] is None:
            print(f"Critical Error: Could not resolve target '{target}' to a Wikidata Q-ID. Aborting.")
            continue
        
        ## Phase 1.5 Ask LLM about coordinates
        prompt = coordinates_prompt(loc_to_qid[target])
        neighboring_coordinates = call_gemini(prompt) 
        # neighboring_coordinates = SW(12.5300, 55.6600) NE(12.6100, 55.7000)

        # ========================================================
        # Phase 2: [Gemini] SPARQL Generator + Wikidata Querying
        # ========================================================
        prompt = Phase_2_Template(loc_to_qid[target], neighboring_coordinates)
        three_queries = call_gemini(prompt)
        three_queries = json.loads(three_queries)

        
        # This is not useful.
        # TODO: remove it from the prompt-phase2
        ego_queries = three_queries["ego_queries"]
        ego_result = query_wikidata(ego_queries)
        print(f"{ego_result=}")

        spatial_query = three_queries["spatial_query"]
        spatial_result = query_wikidata(spatial_query)
        loc_to_qid, locations = parse_spatial_result(spatial_result, loc_to_qid, locations)
        print(f"{spatial_result=}")

        path_template = three_queries["path_template"]
        path_results = {}
        for node in locations[1:]:
            try:
                print("P....")
                Q = path_template.replace("{{TARGET_ID}}", loc_to_qid[target]).replace("{{NODE_ID}}", loc_to_qid[node])
                path_result = query_wikidata(Q)
                path_results[node] = path_result
                print(f"{path_result=}")
            except Exception as e:
                print(f"Error occurred while processing node '{node}': {e}")
                
        print(f"{ego_result=}, {spatial_result=}, {path_results=}")
        
        # ========================================================
        # Phase 3: [Gemini] Summary  + Compile
        # ========================================================
        target_info = {}
        target_info["id"] = idx
        target_info["name"] = target
        target_info["lat"], target_info["lng"] = get_coords_by_qid(loc_to_qid[target])
        
        ## TODO: Ask Gemini
        target_info["probability"] = 51
        target_info["label"] = f"{target} ({target_info['probability']}%)"
        target_info["description"] = "Fujisawa is a coastal Japanese city near Enoshima Island and Sagami Bay, known for beaches, shrines, and oceanfront scenery."
        target_info["imageUrl"] ="https://upload.wikimedia.org/wikipedia/commons/a/ae/Kataseyama4.jpg"
        target_info["wikiUrl"] = f"http://www.wikidata.org/entity/{loc_to_qid[target]}"
        target_info["summary"] = "Strong coastal clustering around Sa"
        target_info["graph"] = build_graph(loc_to_qid[target], target, ego_result, spatial_result, path_results)
    