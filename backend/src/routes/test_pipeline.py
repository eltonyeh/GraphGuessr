import json
import time
import asyncio

from helper import (
    call_gemini, gather_wikidata_candidates, load_golden_cache,
    generate_ego_query, generate_spatial_query, generate_path_query,
    query_wikidata, build_graph
)
from prompts import (
    Phase_1_Template, Phase_2_Template, Phase_3_Template, Phase_3_Fallback_Template, Phase_4_Template, Phase_5_Template
)


async def run_test():
    print("\n==================================================")
    print("      GRAPHGUESSR PIPELINE DATA TRACE TEST       ")
    print("==================================================\n")

    user_input = input("Input your sentence: ")
    print(f"USER INPUT: \"{user_input}\"")

    t_start = time.time()

    # --- PHASE 1: Inference ---
    print("\n--- [PHASE 1: LLM Inference] ---")
    p1_out = json.loads(await asyncio.to_thread(call_gemini, Phase_1_Template(user_input)))
    t_phase1 = time.time()
    extracted_themes = p1_out['extracted_themes']
    target_loc_data = p1_out['inferred_locations'][0]
    search_name_initial = target_loc_data['search_name']
    match_reasoning = target_loc_data['match_reasoning']
    print(f"Primary Location Guessed: '{search_name_initial}'")

    # --- PHASE 2: Hallmark Generation ---
    print("\n--- [PHASE 2: LLM Hallmark Generation] ---")
    p2_prompt = Phase_2_Template(json.dumps({"search_name": search_name_initial, "match_reasoning": match_reasoning, "extracted_themes": extracted_themes}))
    p2_out = json.loads(await asyncio.to_thread(call_gemini, p2_prompt))
    t_phase2 = time.time()
    target_name_optimized = p2_out["target_name_search"]
    hallmarks = p2_out["hallmark_nodes_search"]
    target_persona = p2_out["target_persona"]
    print(f"Generated Hallmarks: {hallmarks}")

    # --- PHASE 3: Disambiguation (with Fallback) ---
    print("\n--- [PHASE 3: LLM Disambiguation] ---")
    target_qid = None
    resolved_qids = {}
    target_name_final = target_name_optimized
    
    try:
        candidate_payload = await gather_wikidata_candidates(target_name_optimized, hallmarks)
        p3_prompt = Phase_3_Template(json.dumps({"Context": {"target_persona": target_persona, "match_reasoning": match_reasoning}, **candidate_payload}))
        resolved_qids = json.loads(await asyncio.to_thread(call_gemini, p3_prompt))
        target_qid = resolved_qids.get(target_name_optimized) or resolved_qids.get("Resolved_Target_Name")
    except Exception as e:
        print(f"  - An exception occurred during initial QID resolution: {e}")
        target_qid = None
    
    t_phase3 = time.time()
    target_qid_unresolved = not target_qid

    if target_qid_unresolved:
        print("CRITICAL: Could not resolve target QID. Star graph fallback is not yet implemented in this test script.")
        return
    else:
        print(f"Final Resolved Target: '{target_name_final}' -> {target_qid}")

    # --- PHASE 4: Ontology Mapping ---
    print("\n--- [PHASE 4: LLM Ontology Mapping] ---")
    cache_json = load_golden_cache()
    p4_prompt = Phase_4_Template(target_name_final, target_persona, json.dumps(extracted_themes), json.dumps(cache_json))
    p4_out = json.loads(await asyncio.to_thread(call_gemini, p4_prompt))
    t_phase4 = time.time()

    # --- DB: Ego & Spatial Queries ---
    print("\n--- [DB: Ego & Spatial Queries] ---")
    ego_q = generate_ego_query(target_qid, p4_out["selected_properties"])
    spatial_q = generate_spatial_query(p4_out["bounding_box"], p4_out["selected_classes"])
    ego_result, spatial_result = await asyncio.gather(
        query_wikidata(ego_q, [0.5]),
        query_wikidata(spatial_q)
    )
    raw_spatial_nodes = {}
    if spatial_result and "results" in spatial_result:
        for b in spatial_result["results"]["bindings"]:
            qid = b["neighbor"]["value"].split("/")[-1]
            if qid != target_qid: raw_spatial_nodes[b["neighborLabel"]["value"]] = qid
    t_db_ego_spatial = time.time()
    print(f"Found {len(raw_spatial_nodes)} raw spatial nodes.")

    # --- PHASE 5: Spatial Pruning ---
    print("\n--- [PHASE 5: LLM Spatial Pruning] ---")
    filtered_spatial_nodes = raw_spatial_nodes
    if len(raw_spatial_nodes) > 6:
        p5_prompt = Phase_5_Template(target_name_final, json.dumps(extracted_themes), json.dumps(raw_spatial_nodes))
        p5_out = json.loads(await asyncio.to_thread(call_gemini, p5_prompt))
        approved_qids = p5_out.get("filtered_spatial_nodes", [])
        filtered_spatial_nodes = {n: q for n, q in raw_spatial_nodes.items() if q in approved_qids}
    t_phase5 = time.time()

    # --- DB: Pathfinding Queries ---
    print("\n--- [DB: Pathfinding Queries] ---")
    valid_hallmarks = {n: q for n, q in resolved_qids.items() if q and n != target_name_final}
    nodes_to_connect = {**valid_hallmarks, **filtered_spatial_nodes}
    path_results = {}
    path_tasks = [query_wikidata(generate_path_query(target_qid, qid)) for qid in nodes_to_connect.values()]
    path_results_list = await asyncio.gather(*path_tasks)
    for i, qid in enumerate(nodes_to_connect.values()):
        path_results[f"wd:{qid}"] = path_results_list[i]
    t_db_pathfinding = time.time()
    print(f"Pathfinding complete for {len(nodes_to_connect)} nodes.")

    # --- Assembly ---
    print("\n--- [Assembly] ---")
    graph_target_id = f"wd:{target_qid}"
    final_graph = build_graph(graph_target_id, target_name_final, ego_result, spatial_result, path_results, nodes_to_connect, False)
    t_assembly = time.time()

    print("\n==================================================")
    print(f" SUCCESS: Graph compiled for '{target_name_final}'")
    print(f" TOTAL NODES: {len(final_graph['nodes'])}")
    print(f" TOTAL EDGES: {len(final_graph['edges'])}")
    print("==================================================\n")

    print("--- [PERFORMANCE METRICS] ---")
    print(f"Phase 1 (Inference):        {t_phase1 - t_start:.2f}s")
    print(f"Phase 2 (Hallmarks):        {t_phase2 - t_phase1:.2f}s")
    print(f"Phase 3 (Disambiguation):   {t_phase3 - t_phase2:.2f}s")
    print(f"Phase 4 (Ontology):         {t_phase4 - t_phase3:.2f}s")
    print(f"DB (Ego/Spatial):           {t_db_ego_spatial - t_phase4:.2f}s")
    print(f"Phase 5 (Pruning):          {t_phase5 - t_db_ego_spatial:.2f}s")
    print(f"DB (Pathfinding):           {t_db_pathfinding - t_phase5:.2f}s")
    print(f"Assembly:                   {t_assembly - t_db_pathfinding:.2f}s")
    print("-----------------------------")
    print(f"TOTAL EXECUTION TIME:       {t_assembly - t_start:.2f}s\n")


if __name__ == "__main__":
    asyncio.run(run_test())
