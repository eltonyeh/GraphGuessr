import os
import httpx
import openai
import time
import json
import asyncio
from dotenv import load_dotenv

# Load the environment variables from the .env file
load_dotenv()

client = openai.OpenAI(
    api_key=os.getenv("LITE_LLM"),
    base_url="https://aikey-gateway.ivia.ch"
)


def call_gemini(prompt: str) -> str:
    # This remains synchronous as the openai library's async client might have a different setup
    response = client.chat.completions.create(
        model="gemini/ggap/gemini-3-flash-preview",
        messages=[
            {"role": "user", "content": prompt}
        ]
    )
    content = response.choices[0].message.content.strip()
    if content.startswith("```json"):
        content = content[7:]
    if content.startswith("```"):
        content = content[3:]
    if content.endswith("```"):
        content = content[:-3]
    return content.strip()


# ==========================================
# 1. UTILITIES & API CONNECTORS
# ==========================================
WIKIDATA_ENDPOINT = "https://query.wikidata.org/sparql"
API_CLIENT = httpx.AsyncClient(timeout=30.0)

async def get_coords_by_qid(qid: str):
    try:
        resp = await API_CLIENT.get("https://www.wikidata.org/w/api.php", params={
            "action": "wbgetentities",
            "ids": qid,
            "props": "claims",
            "format": "json",
        }, headers={"User-Agent": "TurboTamarinBot/1.0 (test@example.com)"})
        resp.raise_for_status()

        claims = resp.json()["entities"][qid]["claims"]
        coord = claims["P625"][0]["mainsnak"]["datavalue"]["value"]
        return coord["latitude"], coord["longitude"]
    except (httpx.RequestError, KeyError, IndexError) as e:
        print(f"Error fetching coordinates for {qid}: {e}")
        return None


async def query_wikidata(sparql_query: str, retries=None):
    if retries is None:
        retries = []

    headers = {
        "Accept": "application/sparql-results+json",
        "User-Agent": "TurboTamarinBot/1.0 (test@example.com)"
    }

    delays = retries + [0]
    for attempt, delay in enumerate(delays):
        try:
            response = await API_CLIENT.get(
                WIKIDATA_ENDPOINT,
                params={"query": sparql_query},
                headers=headers,
            )
            response.raise_for_status()
            return response.json()
        except httpx.RequestError as e:
            print(f"Wikidata query failed: {e}")
            if attempt < len(retries):
                await asyncio.sleep(retries[attempt])
            else:
                return None
        except Exception as e:
            print(f"An unexpected error occurred during Wikidata query: {e}")
            return None


# ==========================================
# 2. CACHE LOADER
# ==========================================
def load_golden_cache():
    try:
        with open("cached_id.json", "r") as f:
            return json.load(f)
    except Exception as e:
        print(f"Warning: Could not load cache ({e}). Using mock fallback cache.")
        return {
            "properties": {"country": "P17", "located in administrative entity": "P131", "coordinate location": "P625",
                           "architectural style": "P149"},
            "classes": {"shrine": "Q697295", "castle": "Q23413", "pedestrian crossing": "Q8066", "skyscraper": "Q11303",
                        "ruin": "Q109607"}
        }


# ==========================================
# 3. CANDIDATE GATHERER
# ==========================================
async def gather_wikidata_candidates(target_name: str, hallmarks: list, language="en", target_retries=None) -> dict:
    if target_retries is None:
        target_retries = [1, 2]

    endpoint = "https://www.wikidata.org/w/api.php"
    headers = {"User-Agent": "TurboTamarinBot/1.0 (test@example.com)"}

    payload = {
        "Target_Candidates": {target_name: []},
        "Hallmark_Candidates": {}
    }

    async def fetch_candidates(term: str, limit: int, retries=None):
        if retries is None:
            retries = []

        params = {
            "action": "wbsearchentities", "format": "json", "language": language,
            "uselang": language, "search": term, "limit": limit
        }

        delays = retries + [0]
        for attempt, delay in enumerate(delays):
            try:
                resp = await API_CLIENT.get(endpoint, headers=headers, params=params, timeout=10.0)
                resp.raise_for_status()
                data = resp.json().get("search", [])
                return [{"id": item["id"], "desc": item.get("description", "No description")} for item in data]
            except httpx.RequestError as e:
                print(f"--> API Error fetching '{term}': {e}")
                if attempt < len(retries):
                    await asyncio.sleep(retries[attempt])
                else:
                    return []
    
    # Fetch target and hallmarks concurrently
    target_task = fetch_candidates(target_name, limit=5, retries=target_retries)
    hallmark_tasks = [fetch_candidates(mark, limit=3) for mark in hallmarks]
    
    results = await asyncio.gather(target_task, *hallmark_tasks)
    
    payload["Target_Candidates"][target_name] = results[0]
    for i, mark in enumerate(hallmarks):
        payload["Hallmark_Candidates"][mark] = results[i+1]

    return payload


# ==========================================
# 4. SPARQL STRING GENERATORS
# ==========================================
def generate_ego_query(target_qid: str, selected_pids: list) -> str:
    prop_str = " ".join([f"wdt:{pid}" for pid in selected_pids])
    return f"""
    SELECT ?property ?o ?oLabel ?q ?qv ?qvLabel WHERE {{ 
        VALUES ?property {{ {prop_str} }} 
        wd:{target_qid} ?property ?o . 
        OPTIONAL {{ 
            ?property wikibase:claim ?p_claim . 
            ?property wikibase:statementProperty ?p_statement . 
            wd:{target_qid} ?p_claim ?statement . 
            ?statement ?p_statement ?o . 
            ?statement ?q ?qv . 
        }} 
        SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }} 
    }}
    """


def generate_spatial_query(bbox: dict, selected_qids: list) -> str:
    class_str = " ".join([f"wd:{qid}" for qid in selected_qids])
    return f"""
    SELECT ?neighbor ?neighborLabel WHERE {{ 
        SERVICE wikibase:box {{ 
            ?neighbor wdt:P625 ?location . 
            bd:serviceParam wikibase:cornerSouthWest "Point({bbox['sw_lon']} {bbox['sw_lat']})"^^geo:wktLiteral . 
            bd:serviceParam wikibase:cornerNorthEast "Point({bbox['ne_lon']} {bbox['ne_lat']})"^^geo:wktLiteral . 
        }} 
        VALUES ?exact_class {{ {class_str} }} 
        ?neighbor wdt:P31 ?exact_class . 
        SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }} 
    }} LIMIT 50
    """


def generate_path_query(target_qid: str, node_qid: str) -> str:
    return f"""
    SELECT ?length ?mid1 ?mid1Label WHERE {{ 
      {{ wd:{target_qid} (wdt:P131|^wdt:P131|wdt:P276|^wdt:P276|wdt:P361|^wdt:P361) wd:{node_qid} . BIND(1 AS ?length) }} 
      UNION 
      {{ wd:{target_qid} (wdt:P131|^wdt:P131|wdt:P276|^wdt:P276|wdt:P361|^wdt:P361) ?mid1 . ?mid1 (wdt:P131|^wdt:P131|wdt:P276|^wdt:P276|wdt:P361|^wdt:P361) wd:{node_qid} . BIND(2 AS ?length) }} 
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }} 
    }} ORDER BY ?length LIMIT 1
    """


# ==========================================
# 5. GRAPH ASSEMBLERS
# ==========================================
def build_graph(target_id, target_label, ego_result, spatial_result, path_results, nodes_mapping, target_qid_unresolved=False):
    """
    Constructs a knowledge graph. If target_qid_unresolved is True, it builds a simple star graph.
    """
    nodes = {}
    edges = []
    seen_edges = set()
    edge_counter = 1

    def add_node(nid, label, is_t=False):
        if nid not in nodes:
            nodes[nid] = {"id": nid, "label": label, "isTarget": is_t}

    def add_edge(nA, nB):
        nonlocal edge_counter
        pair = tuple(sorted([nA, nB]))
        if pair not in seen_edges and nA != nB:
            seen_edges.add(pair)
            edges.append({"id": f"e{edge_counter}", "nodeA": nA, "nodeB": nB})
            edge_counter += 1

    add_node(target_id, target_label, True)

    if target_qid_unresolved:
        # Build a simple star graph
        for name, qid in nodes_mapping.items():
            if qid != target_id:
                add_node(qid, name)
                add_edge(target_id, qid)
        return {"nodes": list(nodes.values()), "edges": edges}

    # --- Full Graph Construction ---
    
    # 2. Pre-seed Hallmark and Filtered Spatial Nodes
    for name, qid in nodes_mapping.items():
        add_node(f"wd:{qid}", name)

    # 3. Process Ego Graph (Identity Spine)
    if ego_result:
        for b in ego_result.get("results", {}).get("bindings", []):
            try:
                if b["o"]["type"] == "uri" and "entity/Q" in b["o"]["value"]:
                    nid = "wd:" + b["o"]["value"].split("/")[-1]
                    label = b["oLabel"]["value"]
                    add_node(nid, label)
                    add_edge(nid, target_id)
            except Exception:
                pass

    # 4. Process Pathfinding (Hallmarks & Curation)
    if path_results:
        for nid, path_binding in path_results.items():
            if not path_binding or not path_binding.get("results", {}).get("bindings"):
                add_edge(nid, target_id)
            else:
                b = path_binding["results"]["bindings"][0]
                length = int(b["length"]["value"])
                if length == 1:
                    add_edge(nid, target_id)
                elif length == 2:
                    mid1_id = "wd:" + b["mid1"]["value"].split("/")[-1]
                    mid1_label = b["mid1Label"]["value"]
                    add_node(mid1_id, mid1_label)
                    add_edge(target_id, mid1_id)
                    add_edge(mid1_id, nid)

    return {"nodes": list(nodes.values()), "edges": edges}
