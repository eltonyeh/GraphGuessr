from fastapi import APIRouter
import logging
import json
import asyncio
import time
import concurrent.futures

from models.schemas import UserMessage, PromptResponse
from routes.helper import (
    call_gemini, query_wikidata, gather_wikidata_candidates,
    build_graph, get_coords_by_qid, generate_ego_query,
    generate_spatial_query, generate_path_query, load_golden_cache
)
from routes.prompts import (
    Phase_0_Template, Phase_1_Template, Phase_1_2_Template,
    Phase_2_Template, Phase_2_5_Template
)

router = APIRouter(prefix="/nlp", tags=["NLP"])
logger = logging.getLogger(__name__)


async def _process_location(target_loc_data: dict, extracted_themes: list, idx: int) -> dict:
    """Processes a single location candidate through Phases 1 to 3."""
    t_start = time.time()
    search_name = target_loc_data['search_name']

    try:
        # --- PHASE 1: Hallmarks ---
        p1_prompt = Phase_1_Template(json.dumps({
            "search_name": search_name,
            "match_reasoning": target_loc_data['match_reasoning'],
            "extracted_themes": extracted_themes
        }))
        p1_out = json.loads(await asyncio.to_thread(call_gemini, p1_prompt))
        target_name = p1_out["target_name_search"]
        hallmarks = p1_out["hallmark_nodes_search"]

        # --- PHASE 1.5: Disambiguation ---
        # Critical resolution: 1s, 2s retries for target
        candidate_payload = await asyncio.to_thread(gather_wikidata_candidates, target_name, hallmarks)
        p1_5_prompt = Phase_1_2_Template(json.dumps({
            "Context": {"target_persona": p1_out["target_persona"],
                        "match_reasoning": target_loc_data["match_reasoning"]},
            **candidate_payload
        }))
        resolved_qids = json.loads(await asyncio.to_thread(call_gemini, p1_5_prompt))
        target_qid = resolved_qids.get(target_name) or resolved_qids.get("Resolved_Target_Name")

        if not target_qid:
            raise ValueError(f"Could not resolve Q-ID for {target_name}")

        # --- PHASE 2: Ontology ---
        cache_json = load_golden_cache()
        p2_prompt = Phase_2_Template(target_name, p1_out["target_persona"], json.dumps(extracted_themes),
                                     json.dumps(cache_json))
        p2_out = json.loads(await asyncio.to_thread(call_gemini, p2_prompt))

        # --- DATABASE: Ego & Spatial ---
        ego_q = generate_ego_query(target_qid, p2_out["selected_properties"])
        ego_result = await asyncio.to_thread(query_wikidata, ego_q, [0.5])  # Minor retry

        spatial_q = generate_spatial_query(p2_out["bounding_box"], p2_out["selected_classes"])
        spatial_result = await asyncio.to_thread(query_wikidata, spatial_q)

        raw_spatial_nodes = {}
        if spatial_result and "results" in spatial_result:
            for b in spatial_result["results"]["bindings"]:
                qid = b["neighbor"]["value"].split("/")[-1]
                label = b["neighborLabel"]["value"]
                if qid != target_qid: raw_spatial_nodes[label] = qid

        # --- PHASE 2.5: Pruning ---
        filtered_spatial_nodes = raw_spatial_nodes
        if len(raw_spatial_nodes) > 6:
            p2_5_prompt = Phase_2_5_Template(target_name, json.dumps(extracted_themes), json.dumps(raw_spatial_nodes))
            p2_5_out = json.loads(await asyncio.to_thread(call_gemini, p2_5_prompt))
            approved_qids = p2_5_out.get("filtered_spatial_nodes", [])
            filtered_spatial_nodes = {n: q for n, q in raw_spatial_nodes.items() if q in approved_qids}

        # --- PATHFINDING (Threaded) ---
        valid_hallmarks = {n: q for n, q in resolved_qids.items() if q and n != target_name}
        nodes_to_connect = {**valid_hallmarks, **filtered_spatial_nodes}

        path_results = {}

        def _fetch(n_name, n_qid):
            return n_qid, query_wikidata(generate_path_query(target_qid, n_qid))

        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
            loop = asyncio.get_event_loop()
            tasks = [loop.run_in_executor(executor, _fetch, name, qid) for name, qid in nodes_to_connect.items()]
            for task in await asyncio.gather(*tasks):
                qid, res = task
                path_results[f"wd:{qid}"] = res

        # --- PHASE 3: Assembly ---
        graph = build_graph(f"wd:{target_qid}", target_name, ego_result, spatial_result, path_results, nodes_to_connect)

        # Meta-data fetch
        try:
            lat, lng = await asyncio.to_thread(get_coords_by_qid, target_qid)
        except:
            lat, lng = None, None

        logger.info(f"Successfully built graph for {target_name} in {time.time() - t_start:.2f}s")
        return {
            "id": idx,
            "name": target_name,
            "lat": lat, "lng": lng,
            "probability": 90,
            "label": f"{target_name}",
            "description": p1_out.get("target_persona", ""),
            "summary": p1_out.get("target_persona", "No summary available."),
            "wikiUrl": f"https://www.wikidata.org/wiki/{target_qid}",
            "graph": graph
        }

    except Exception as e:
        logger.error(f"Failed to process location {search_name}: {e}")
        return None


@router.post("/prompt", response_model=PromptResponse)
async def receive_prompt(user_msg: UserMessage):
    try:
        # Phase 0: The only blocking call
        raw_p0 = await asyncio.to_thread(call_gemini, Phase_0_Template(user_msg.message))
        p0_out = json.loads(raw_p0)

        # Run all 3 candidate locations in parallel to save time
        tasks = [
            _process_location(loc_data, p0_out["extracted_themes"], i)
            for i, loc_data in enumerate(p0_out["inferred_locations"])
        ]
        results = await asyncio.gather(*tasks)
        candidates = [r for r in results if r is not None]

        return PromptResponse(
            received_message=user_msg.message,
            sparql="See individual candidate graphs",
            candidates=json.dumps(candidates),
            status="success"
        )

    except Exception as e:
        logger.exception("NLP Pipeline Crash")
        return PromptResponse(received_message=user_msg.message, sparql="", candidates="[]", status="failed")