import json
import time
import concurrent.futures

# Ensure these match the actual file/module names in your project
from helper import (
    call_gemini, gather_wikidata_candidates, load_golden_cache,
    generate_ego_query, generate_spatial_query, generate_path_query,
    query_wikidata, build_graph
)
from prompts import (
    Phase_0_Template, Phase_1_Template, Phase_1_2_Template,
    Phase_2_Template, Phase_2_5_Template
)


def run_test():
    print("\n==================================================")
    print("      TURBOTAMARIN PIPELINE DATA TRACE TEST       ")
    print("==================================================\n")

    user_input = "A futuristic garden city known for its massive solar-powered supertrees, a luxury hotel with a ship-shaped infinity pool on its roof, and a world-record indoor waterfall housed inside a giant glass biodome."
    print(f"USER INPUT: \"{user_input}\"")

    # Tracking variable initialization
    t_start = time.time()

    # ----------------------------------------
    # PHASE 0: Inference
    # ----------------------------------------
    print("\n--- [PHASE 0: EXTRACT & INFER] ---")
    p0_prompt = Phase_0_Template(user_input)
    p0_out = json.loads(call_gemini(p0_prompt))
    print(f"Extracted Themes: {p0_out['extracted_themes']}")

    target_loc_data = p0_out['inferred_locations'][0]
    print(f"Primary Location Guessed: '{target_loc_data['search_name']}'")
    print(f"Reasoning: {target_loc_data['match_reasoning']}")

    t_phase0 = time.time()

    # ----------------------------------------
    # PHASE 1: Hallmarks
    # ----------------------------------------
    print("\n--- [PHASE 1: HALLMARK GENERATION] ---")
    p1_prompt = Phase_1_Template(json.dumps({
        "search_name": target_loc_data['search_name'],
        "match_reasoning": target_loc_data['match_reasoning'],
        "extracted_themes": p0_out['extracted_themes']
    }))
    p1_out = json.loads(call_gemini(p1_prompt))
    target_name = p1_out["target_name_search"]
    hallmarks = p1_out["hallmark_nodes_search"]

    print(f"Target Persona: {p1_out['target_persona']}")
    print(f"Raw Hallmarks Generated ({len(hallmarks)}):")
    for h in hallmarks:
        print(f"  - {h}")

    t_phase1 = time.time()

    # ----------------------------------------
    # PHASE 1.5: Disambiguation
    # ----------------------------------------
    print("\n--- [PHASE 1.5: WIKIDATA Q-ID RESOLUTION] ---")
    candidate_payload = gather_wikidata_candidates(target_name, hallmarks, target_retries=[1, 2])

    p1_5_prompt = Phase_1_2_Template(json.dumps({
        "Context": {
            "target_persona": p1_out["target_persona"],
            "match_reasoning": target_loc_data["match_reasoning"]
        },
        **candidate_payload
    }))

    resolved_qids = json.loads(call_gemini(p1_5_prompt))
    target_qid = resolved_qids.get(target_name)

    if not target_qid and "Resolved_Target_Name" in resolved_qids:
        target_qid = resolved_qids["Resolved_Target_Name"]

    if not target_qid:
        print("\nCRITICAL: LLM failed to resolve the target node. Aborting.")
        return

    print("Resolved Entities:")
    for name, qid in resolved_qids.items():
        print(f"  - {name}: {qid if qid else 'NULL (Discarded)'}")

    t_phase1_5 = time.time()

    # ----------------------------------------
    # PHASE 2: Spatial & Ontology
    # ----------------------------------------
    print("\n--- [PHASE 2: ONTOLOGY MAPPING] ---")
    cache_json = load_golden_cache()

    rev_props = {v: k for k, v in cache_json.get("properties", {}).items()}
    rev_classes = {v: k for k, v in cache_json.get("classes", {}).items()}

    p2_prompt = Phase_2_Template(
        target_name=target_name,
        target_persona=p1_out["target_persona"],
        extracted_themes=json.dumps(p0_out["extracted_themes"]),
        golden_cache_json=json.dumps(cache_json)
    )
    p2_out = json.loads(call_gemini(p2_prompt))

    bbox = p2_out["bounding_box"]
    selected_pids = p2_out["selected_properties"]
    selected_qids = p2_out["selected_classes"]

    print(f"Bounding Box Coordinates: SW({bbox['sw_lon']}, {bbox['sw_lat']}) to NE({bbox['ne_lon']}, {bbox['ne_lat']})")
    print(f"Selected Ego Properties:")
    for pid in selected_pids:
        print(f"  - {pid}: {rev_props.get(pid, 'Unknown Property')}")

    print(f"Selected Spatial Classes:")
    for qid in selected_qids:
        print(f"  - {qid}: {rev_classes.get(qid, 'Unknown Class')}")

    t_phase2 = time.time()

    # ----------------------------------------
    # WIKIDATA EXECUTION (EGO & SPATIAL)
    # ----------------------------------------
    print("\n--- [DATABASE: SPARQL EXECUTION & TRACING] ---")

    # 1. Ego Query (Retry once after 0.5s if it fails)
    ego_q = generate_ego_query(target_qid, selected_pids)
    ego_result = query_wikidata(ego_q, retries=[0.5])

    print("\n[1] EGO GRAPH SPINE (Target Identity Links):")
    if ego_result and "results" in ego_result:
        for b in ego_result["results"]["bindings"][:15]:
            prop_id = b.get("property", {}).get("value", "").split("/")[-1]
            obj_label = b.get("oLabel", {}).get("value", "Unknown Node")
            prop_name = rev_props.get(prop_id, prop_id)
            print(f"  - {target_name} --[{prop_name}]--> {obj_label}")
        if len(ego_result["results"]["bindings"]) > 15:
            print(f"  ... and {len(ego_result['results']['bindings']) - 15} more.")

    # 2. Spatial Query (No retries)
    spatial_q = generate_spatial_query(bbox, selected_qids)
    spatial_result = query_wikidata(spatial_q, retries=[])

    print(f"\n[2] SPATIAL GRAPH (Raw Background Texture):")

    raw_spatial_nodes = {}
    if spatial_result and "results" in spatial_result:
        for b in spatial_result["results"]["bindings"]:
            n_qid = b.get("neighbor", {}).get("value", "").split("/")[-1]
            n_label = b.get("neighborLabel", {}).get("value", "Unknown Node")
            if n_qid != target_qid:
                raw_spatial_nodes[n_label] = n_qid

    print(f"  - Found {len(raw_spatial_nodes)} raw spatial nodes.")

    t_db_spatial = time.time()

    # ----------------------------------------
    # PHASE 2.5: Spatial Node Filtering
    # ----------------------------------------
    print("\n--- [PHASE 2.5: LLM SPATIAL PRUNING] ---")

    if len(raw_spatial_nodes) <= 6:
        print("6 or fewer spatial nodes found. Skipping pruning phase.")
        filtered_spatial_nodes = raw_spatial_nodes
    else:
        p2_5_prompt = Phase_2_5_Template(
            target_name=target_name,
            extracted_themes=json.dumps(p0_out["extracted_themes"]),
            spatial_nodes_json=json.dumps(raw_spatial_nodes)
        )
        p2_5_out = json.loads(call_gemini(p2_5_prompt))
        approved_qids = p2_5_out.get("filtered_spatial_nodes", [])

        filtered_spatial_nodes = {name: qid for name, qid in raw_spatial_nodes.items() if qid in approved_qids}

    print(f"Kept {len(filtered_spatial_nodes)} highest-value spatial nodes for pathfinding:")
    for name, qid in filtered_spatial_nodes.items():
        print(f"  - {name} ({qid})")

    t_phase2_5 = time.time()

    # ----------------------------------------
    # WIKIDATA EXECUTION (PATHFINDING)
    # ----------------------------------------
    print("\n[3] PATHFINDING (Max 2 Hops for Hallmarks & Filtered Spatial Nodes):")
    path_results = {}
    valid_hallmarks = {name: qid for name, qid in resolved_qids.items() if qid and name != target_name}

    nodes_to_connect = {**valid_hallmarks, **filtered_spatial_nodes}

    def fetch_path(n_name, n_qid):
        path_q = generate_path_query(target_qid, n_qid)
        res = query_wikidata(path_q, retries=[])
        return n_name, n_qid, res

    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
        futures = {executor.submit(fetch_path, name, qid): (name, qid) for name, qid in nodes_to_connect.items()}

        for future in concurrent.futures.as_completed(futures):
            n_name, n_qid, res = future.result()

            path_results[f"wd:{n_qid}"] = res

            if not res or not res.get("results", {}).get("bindings"):
                print(f"  - [wd:{n_qid}] {n_name}: Timeout/No path found. Forcing direct fallback edge.")
            else:
                b = res["results"]["bindings"][0]
                length = int(b["length"]["value"])
                path_str = f"[{target_name}]"

                if length == 1:
                    path_str += f" -> [{n_name}]"
                elif length == 2:
                    m1 = b.get("mid1Label", {}).get("value", "Mid1")
                    path_str += f" -> {m1} -> [{n_name}]"

                print(f"  - [wd:{n_qid}] {n_name} (Length {length}): {path_str}")

    t_db_path = time.time()

    # ----------------------------------------
    # PHASE 3: Build Graph
    # ----------------------------------------
    print("\n--- [PHASE 3: GRAPH ASSEMBLY] ---")
    final_graph = build_graph(f"wd:{target_qid}", target_name, ego_result, spatial_result, path_results,
                              nodes_to_connect)

    t_phase3 = time.time()

    print("\n==================================================")
    print(f" SUCCESS: Graph compiled for '{target_name}'")
    print(f" TOTAL NODES: {len(final_graph['nodes'])}")
    print(f" TOTAL EDGES: {len(final_graph['edges'])}")
    print("==================================================\n")

    # ----------------------------------------
    # PERFORMANCE METRICS
    # ----------------------------------------
    print("--- [PERFORMANCE METRICS] ---")
    print(f"Phase 0 (Inference):      {t_phase0 - t_start:.2f}s")
    print(f"Phase 1 (Hallmarks):      {t_phase1 - t_phase0:.2f}s")
    print(f"Phase 1.5 (Disambig):     {t_phase1_5 - t_phase1:.2f}s")
    print(f"Phase 2 (Ontology):       {t_phase2 - t_phase1_5:.2f}s")
    print(f"Database (Ego/Spatial):   {t_db_spatial - t_phase2:.2f}s")
    print(f"Phase 2.5 (Pruning):      {t_phase2_5 - t_db_spatial:.2f}s")
    print(f"Database (Pathfinding):   {t_db_path - t_phase2_5:.2f}s")
    print(f"Phase 3 (Assembly):       {t_phase3 - t_db_path:.2f}s")
    print("-----------------------------")
    print(f"TOTAL EXECUTION TIME:     {t_phase3 - t_start:.2f}s\n")


if __name__ == "__main__":
    run_test()