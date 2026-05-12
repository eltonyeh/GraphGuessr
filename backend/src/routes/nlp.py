from fastapi import APIRouter
from fastapi.responses import StreamingResponse
import logging
import json
import asyncio
import time
import concurrent.futures

from models.schemas import UserMessage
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


def _emit(progress: asyncio.Queue, event: str, payload: dict) -> None:
    progress.put_nowait((event, payload))


async def _emit_phase(progress: asyncio.Queue, phase: str, status: str,
                      t_start: float, scope: str, candidate_idx: int | None = None) -> None:
    payload = {
        "scope": scope,
        "phase": phase,
        "status": status,
        "elapsed_ms": int((time.time() - t_start) * 1000),
    }
    if candidate_idx is not None:
        payload["candidate_idx"] = candidate_idx
    _emit(progress, "phase", payload)


async def _process_location(target_loc_data: dict, extracted_themes: list, idx: int,
                            progress: asyncio.Queue, run_started: float) -> dict | None:
    """Processes a single location candidate through Phases 1 to 3, emitting SSE progress events."""
    search_name = target_loc_data['search_name']

    async def phase(name: str, status: str) -> None:
        await _emit_phase(progress, name, status, run_started, "candidate", idx)

    try:
        # --- PHASE 1: Hallmarks ---
        await phase("phase_1", "started")
        p1_prompt = Phase_1_Template(json.dumps({
            "search_name": search_name,
            "match_reasoning": target_loc_data['match_reasoning'],
            "extracted_themes": extracted_themes
        }))
        p1_out = json.loads(await asyncio.to_thread(call_gemini, p1_prompt))
        target_name = p1_out["target_name_search"]
        hallmarks = p1_out["hallmark_nodes_search"]
        await phase("phase_1", "complete")

        # --- PHASE 1.5: Disambiguation ---
        await phase("phase_1_5", "started")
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
        await phase("phase_1_5", "complete")

        # --- PHASE 2: Ontology ---
        await phase("phase_2", "started")
        cache_json = load_golden_cache()
        p2_prompt = Phase_2_Template(target_name, p1_out["target_persona"], json.dumps(extracted_themes),
                                     json.dumps(cache_json))
        p2_out = json.loads(await asyncio.to_thread(call_gemini, p2_prompt))
        await phase("phase_2", "complete")

        # --- DATABASE: Ego & Spatial ---
        await phase("db_ego_spatial", "started")
        ego_q = generate_ego_query(target_qid, p2_out["selected_properties"])
        ego_result = await asyncio.to_thread(query_wikidata, ego_q, [0.5])

        spatial_q = generate_spatial_query(p2_out["bounding_box"], p2_out["selected_classes"])
        spatial_result = await asyncio.to_thread(query_wikidata, spatial_q)

        raw_spatial_nodes = {}
        if spatial_result and "results" in spatial_result:
            for b in spatial_result["results"]["bindings"]:
                qid = b["neighbor"]["value"].split("/")[-1]
                label = b["neighborLabel"]["value"]
                if qid != target_qid: raw_spatial_nodes[label] = qid
        await phase("db_ego_spatial", "complete")

        # --- PHASE 2.5: Pruning ---
        await phase("phase_2_5", "started")
        filtered_spatial_nodes = raw_spatial_nodes
        if len(raw_spatial_nodes) > 6:
            p2_5_prompt = Phase_2_5_Template(target_name, json.dumps(extracted_themes), json.dumps(raw_spatial_nodes))
            p2_5_out = json.loads(await asyncio.to_thread(call_gemini, p2_5_prompt))
            approved_qids = p2_5_out.get("filtered_spatial_nodes", [])
            filtered_spatial_nodes = {n: q for n, q in raw_spatial_nodes.items() if q in approved_qids}
        await phase("phase_2_5", "complete")

        # --- PATHFINDING (Threaded) ---
        await phase("db_pathfinding", "started")
        valid_hallmarks = {n: q for n, q in resolved_qids.items() if q and n != target_name}
        nodes_to_connect = {**valid_hallmarks, **filtered_spatial_nodes}

        path_results = {}

        def _fetch(n_name, n_qid):
            return n_qid, query_wikidata(generate_path_query(target_qid, n_qid))

        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
            loop = asyncio.get_running_loop()
            tasks = [loop.run_in_executor(executor, _fetch, name, qid) for name, qid in nodes_to_connect.items()]
            for task in await asyncio.gather(*tasks):
                qid, res = task
                path_results[f"wd:{qid}"] = res
        await phase("db_pathfinding", "complete")

        # --- PHASE 3: Assembly ---
        await phase("phase_3", "started")
        graph = build_graph(f"wd:{target_qid}", target_name, ego_result, spatial_result, path_results, nodes_to_connect)

        # Meta-data fetch
        try:
            lat, lng = await asyncio.to_thread(get_coords_by_qid, target_qid)
        except Exception:
            lat, lng = None, None
        await phase("phase_3", "complete")

        candidate = {
            "id": idx,
            "name": target_name,
            "lat": lat, "lng": lng,
            "probability": 90,
            "label": f"{target_name}",
            "description": p1_out.get("target_persona", ""),
            "summary": p1_out.get("target_persona", "No summary available."),
            "wikiUrl": f"https://www.wikidata.org/wiki/{target_qid}",
            "graph": graph,
        }

        _emit(progress, "candidate_done", {"idx": idx, "candidate": candidate})
        logger.info(f"Successfully built graph for {target_name} in {time.time() - run_started:.2f}s")
        return candidate

    except Exception as e:
        logger.error(f"Failed to process location {search_name}: {e}")
        _emit(progress, "candidate_failed", {"idx": idx, "name": search_name, "reason": str(e)})
        return None


def _format_sse(event: str, payload: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(payload)}\n\n"


async def _run_pipeline(user_msg: str, progress: asyncio.Queue) -> None:
    run_started = time.time()
    try:
        await _emit_phase(progress, "phase_0", "started", run_started, "global")
        raw_p0 = await asyncio.to_thread(call_gemini, Phase_0_Template(user_msg))
        p0_out = json.loads(raw_p0)
        await _emit_phase(progress, "phase_0", "complete", run_started, "global")

        inferred = [
            {"idx": i, "name": loc.get("search_name", f"Candidate {i + 1}")}
            for i, loc in enumerate(p0_out["inferred_locations"])
        ]
        _emit(progress, "inferred_candidates", {"candidates": inferred})

        tasks = [
            _process_location(loc, p0_out["extracted_themes"], i, progress, run_started)
            for i, loc in enumerate(p0_out["inferred_locations"])
        ]
        results = await asyncio.gather(*tasks)
        candidates = [r for r in results if r is not None]

        _emit(progress, "complete", {"candidates": candidates})
    except Exception as e:
        logger.exception("NLP Pipeline Crash")
        _emit(progress, "error", {"reason": str(e)})
    finally:
        # Sentinel: tells the SSE generator to close.
        progress.put_nowait(None)


@router.post("/prompt")
async def receive_prompt(user_msg: UserMessage):
    progress: asyncio.Queue = asyncio.Queue()
    runner = asyncio.create_task(_run_pipeline(user_msg.message, progress))

    async def event_stream():
        try:
            while True:
                item = await progress.get()
                if item is None:
                    break
                event, payload = item
                yield _format_sse(event, payload)
        finally:
            if not runner.done():
                runner.cancel()
            try:
                await runner
            except (asyncio.CancelledError, Exception):
                pass

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
