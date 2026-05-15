from fastapi import APIRouter
from fastapi.responses import StreamingResponse
import logging
import json
import asyncio
import time
import concurrent.futures
import hashlib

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

# Fast path: fully-completed pipeline results. key -> candidates list.
_prompt_cache: dict[str, list] = {}

# Stage cache: partially-completed pipeline results for resume-on-reconnect.
# key -> {"phase_0": p0_out, "candidates": {idx: {"phase_1": ..., ...}}}
_stage_cache: dict[str, dict] = {}


def _cache_key(msg: str) -> str:
    normalized = " ".join(msg.strip().lower().split())
    return hashlib.sha256(normalized.encode()).hexdigest()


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
                            progress: asyncio.Queue, run_started: float,
                            candidate_cache: dict) -> dict | None:
    """Processes a single location candidate through Phases 1 to 3, emitting SSE progress events."""
    search_name = target_loc_data['search_name']

    async def phase(name: str, status: str) -> None:
        await _emit_phase(progress, name, status, run_started, "candidate", idx)

    try:
        # --- PHASE 1: Hallmarks ---
        if "phase_1" in candidate_cache:
            p1_out = candidate_cache["phase_1"]
            await phase("phase_1", "complete")
        else:
            await phase("phase_1", "started")
            p1_prompt = Phase_1_Template(json.dumps({
                "search_name": search_name,
                "match_reasoning": target_loc_data['match_reasoning'],
                "extracted_themes": extracted_themes
            }))
            p1_out = json.loads(await asyncio.to_thread(call_gemini, p1_prompt))
            candidate_cache["phase_1"] = p1_out
            await phase("phase_1", "complete")

        target_name = p1_out["target_name_search"]
        hallmarks = p1_out["hallmark_nodes_search"]

        # --- PHASE 1.5: Disambiguation ---
        if "phase_1_5" in candidate_cache:
            resolved_qids = candidate_cache["phase_1_5"]
            await phase("phase_1_5", "complete")
        else:
            await phase("phase_1_5", "started")
            candidate_payload = await asyncio.to_thread(gather_wikidata_candidates, target_name, hallmarks)
            p1_5_prompt = Phase_1_2_Template(json.dumps({
                "Context": {"target_persona": p1_out["target_persona"],
                            "match_reasoning": target_loc_data["match_reasoning"]},
                **candidate_payload
            }))
            resolved_qids = json.loads(await asyncio.to_thread(call_gemini, p1_5_prompt))
            candidate_cache["phase_1_5"] = resolved_qids
            await phase("phase_1_5", "complete")

        target_qid = resolved_qids.get(target_name) or resolved_qids.get("Resolved_Target_Name")
        if not target_qid:
            raise ValueError(f"Could not resolve Q-ID for {target_name}")

        # --- PHASE 2: Ontology ---
        if "phase_2" in candidate_cache:
            p2_out = candidate_cache["phase_2"]
            await phase("phase_2", "complete")
        else:
            await phase("phase_2", "started")
            cache_json = load_golden_cache()
            p2_prompt = Phase_2_Template(target_name, p1_out["target_persona"],
                                         json.dumps(extracted_themes), json.dumps(cache_json))
            p2_out = json.loads(await asyncio.to_thread(call_gemini, p2_prompt))
            candidate_cache["phase_2"] = p2_out
            await phase("phase_2", "complete")

        # --- DATABASE: Ego & Spatial ---
        if "db_ego_spatial" in candidate_cache:
            db_es = candidate_cache["db_ego_spatial"]
            ego_result = db_es["ego_result"]
            spatial_result = db_es["spatial_result"]
            raw_spatial_nodes = db_es["raw_spatial_nodes"]
            await phase("db_ego_spatial", "complete")
        else:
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
                    if qid != target_qid:
                        raw_spatial_nodes[label] = qid

            candidate_cache["db_ego_spatial"] = {
                "ego_result": ego_result,
                "spatial_result": spatial_result,
                "raw_spatial_nodes": raw_spatial_nodes,
            }
            await phase("db_ego_spatial", "complete")

        # --- PHASE 2.5: Pruning ---
        if "phase_2_5" in candidate_cache:
            filtered_spatial_nodes = candidate_cache["phase_2_5"]
            await phase("phase_2_5", "complete")
        else:
            await phase("phase_2_5", "started")
            filtered_spatial_nodes = raw_spatial_nodes
            if len(raw_spatial_nodes) > 6:
                p2_5_prompt = Phase_2_5_Template(target_name, json.dumps(extracted_themes),
                                                 json.dumps(raw_spatial_nodes))
                p2_5_out = json.loads(await asyncio.to_thread(call_gemini, p2_5_prompt))
                approved_qids = p2_5_out.get("filtered_spatial_nodes", [])
                filtered_spatial_nodes = {n: q for n, q in raw_spatial_nodes.items() if q in approved_qids}
            candidate_cache["phase_2_5"] = filtered_spatial_nodes
            await phase("phase_2_5", "complete")

        # --- PATHFINDING (Threaded) ---
        if "db_pathfinding" in candidate_cache:
            pf = candidate_cache["db_pathfinding"]
            path_results = pf["path_results"]
            nodes_to_connect = pf["nodes_to_connect"]
            await phase("db_pathfinding", "complete")
        else:
            await phase("db_pathfinding", "started")
            valid_hallmarks = {n: q for n, q in resolved_qids.items() if q and n != target_name}
            nodes_to_connect = {**valid_hallmarks, **filtered_spatial_nodes}

            path_results = {}

            def _fetch(_, n_qid):
                return n_qid, query_wikidata(generate_path_query(target_qid, n_qid))

            with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
                loop = asyncio.get_running_loop()
                fetch_tasks = [loop.run_in_executor(executor, _fetch, name, qid)
                               for name, qid in nodes_to_connect.items()]
                for task in await asyncio.gather(*fetch_tasks):
                    qid, res = task
                    path_results[f"wd:{qid}"] = res

            candidate_cache["db_pathfinding"] = {
                "path_results": path_results,
                "nodes_to_connect": nodes_to_connect,
            }
            await phase("db_pathfinding", "complete")

        # --- PHASE 3: Assembly ---
        if "candidate" in candidate_cache:
            candidate = candidate_cache["candidate"]
            await phase("phase_3", "complete")
        else:
            await phase("phase_3", "started")
            graph = build_graph(f"wd:{target_qid}", target_name, ego_result,
                                spatial_result, path_results, nodes_to_connect)
            try:
                lat, lng = await asyncio.to_thread(get_coords_by_qid, target_qid)
            except Exception:
                lat, lng = None, None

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
            candidate_cache["candidate"] = candidate
            await phase("phase_3", "complete")

        _emit(progress, "candidate_done", {"idx": idx, "candidate": candidate})
        logger.info(f"Successfully built graph for {target_name} in {time.time() - run_started:.2f}s")
        return candidate

    except Exception as e:
        logger.error(f"Failed to process location {search_name}: {e}")
        _emit(progress, "candidate_failed", {"idx": idx, "name": search_name, "reason": str(e)})
        return None


def _format_sse(event: str, payload: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(payload)}\n\n"


async def _run_pipeline(user_msg: str, progress: asyncio.Queue, stage_cache: dict) -> None:
    run_started = time.time()
    try:
        # --- PHASE 0: Intent Parsing ---
        if "phase_0" in stage_cache:
            p0_out = stage_cache["phase_0"]
            await _emit_phase(progress, "phase_0", "complete", run_started, "global")
        else:
            await _emit_phase(progress, "phase_0", "started", run_started, "global")
            raw_p0 = await asyncio.to_thread(call_gemini, Phase_0_Template(user_msg))
            p0_out = json.loads(raw_p0)
            stage_cache["phase_0"] = p0_out
            await _emit_phase(progress, "phase_0", "complete", run_started, "global")

        inferred = [
            {"idx": i, "name": loc.get("search_name", f"Candidate {i + 1}")}
            for i, loc in enumerate(p0_out["inferred_locations"])
        ]
        _emit(progress, "inferred_candidates", {"candidates": inferred})

        candidates_cache: dict[int, dict] = stage_cache.setdefault("candidates", {})

        tasks = [
            _process_location(loc, p0_out["extracted_themes"], i, progress, run_started,
                              candidates_cache.setdefault(i, {}))
            for i, loc in enumerate(p0_out["inferred_locations"])
        ]
        results = await asyncio.gather(*tasks)
        candidates = [r for r in results if r is not None]

        _emit(progress, "complete", {"candidates": candidates})
    except Exception as e:
        logger.exception("NLP Pipeline Crash")
        _emit(progress, "error", {"reason": str(e)})
    finally:
        progress.put_nowait(None)


@router.post("/prompt")
async def receive_prompt(user_msg: UserMessage):
    sse_headers = {
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
    }

    key = _cache_key(user_msg.message)

    # Fast path: full pipeline already completed for this prompt.
    if key in _prompt_cache:
        logger.info("Cache hit (full) for prompt: %s", user_msg.message[:80])

        async def cached_stream():
            yield _format_sse("complete", {"candidates": _prompt_cache[key], "cached": True})

        return StreamingResponse(cached_stream(), media_type="text/event-stream", headers=sse_headers)

    # Pass existing stage cache in (may be empty on first request, partial on reconnect).
    stage_cache = _stage_cache.setdefault(key, {})
    progress: asyncio.Queue = asyncio.Queue()
    runner = asyncio.create_task(_run_pipeline(user_msg.message, progress, stage_cache))

    async def event_stream():
        try:
            while True:
                item = await progress.get()
                if item is None:
                    break
                event, payload = item
                if event == "complete":
                    _prompt_cache[key] = payload["candidates"]
                    logger.info("Cached result (full) for prompt: %s", user_msg.message[:80])
                yield _format_sse(event, payload)
        finally:
            if not runner.done():
                runner.cancel()
            try:
                await runner
            except (asyncio.CancelledError, Exception):
                pass

    return StreamingResponse(event_stream(), media_type="text/event-stream", headers=sse_headers)
