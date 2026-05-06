from fastapi import APIRouter
# from fastapi.responses import StreamingResponse
import logging
import json
import asyncio

from models.schemas import TestData, UserMessage, PromptResponse
from routes.helper import (
    call_gemini, query_wikidata, resolve_wikidata_ids,
    parse_spatial_result, build_graph, get_coords_by_qid
)
from routes.prompts import Phase_0_Template, Phase_1_Template, Phase_2_Template, coordinates_prompt

router = APIRouter(prefix="/nlp", tags=["NLP"])
logger = logging.getLogger(__name__)

# def _sse(payload: dict) -> str:
#     return f"data: {json.dumps(payload)}\n\n"


async def _run_phase1(location: str) -> dict:
    phase_1_output = await asyncio.to_thread(call_gemini, Phase_1_Template(location))
    phase_1_output = json.loads(phase_1_output)
    target = phase_1_output["target_name_search"]
    locs = [target] + phase_1_output["hallmark_nodes_search"]
    logger.info(locs)
    loc_to_qid = await asyncio.to_thread(resolve_wikidata_ids, locs[:10])
    # TODO: What if the qid is not found? Do we skip this node?
    return {
        "phase_1_output": phase_1_output,
        "target": target,
        "locations": locs,
        "loc_to_qid": loc_to_qid,
    }


async def _run_phase2(state: dict) -> dict:
    target = state["target"]
    loc_to_qid = state["loc_to_qid"]
    locations = state["locations"]
    logger.info("?")
    neighboring_coordinates = await asyncio.to_thread(call_gemini, coordinates_prompt(loc_to_qid[target]))
    logger.info(neighboring_coordinates)
    raw = await asyncio.to_thread(call_gemini, Phase_2_Template(loc_to_qid[target], neighboring_coordinates))
    three_queries = json.loads(raw)
    logger.info(three_queries)
    # ego_queries: not useful (TODO: remove from Phase 2 prompt)
    ego_result = await asyncio.to_thread(query_wikidata, three_queries["ego_queries"])
    logger.info(ego_result)
    spatial_result = await asyncio.to_thread(query_wikidata, three_queries["spatial_query"])
    logger.info(spatial_result)
    loc_to_qid, locations = parse_spatial_result(spatial_result, loc_to_qid, locations)
    logger.info("!")
    path_template = three_queries["path_template"]
    path_results = {}
    for node in locations[1:10]:
        if loc_to_qid.get(node) is None:
            logger.warning(f"Skipping path query for '{node}' due to missing Q-ID")
            continue
        try:
            logger.info(f"{loc_to_qid[target]} - {loc_to_qid[node]}...")
            q = (path_template
                 .replace("{{TARGET_ID}}", loc_to_qid[target])
                 .replace("{{NODE_ID}}", loc_to_qid[node]))
            path_results[node] = await asyncio.to_thread(query_wikidata, q)
        except Exception as e:
            logger.warning(f"Error processing node '{node}': {e}")

    state.update({
        "neighboring_coordinates": neighboring_coordinates,
        "ego_result": ego_result,
        "spatial_result": spatial_result,
        "path_results": path_results,
        "loc_to_qid": loc_to_qid,
        "locations": locations,
    })
    return state


async def _run_phase3(state: dict, idx: int) -> dict:
    target = state["target"]
    loc_to_qid = state["loc_to_qid"]
    
    try:
        logger.info(loc_to_qid[target])
        target_lat, target_lng = await asyncio.to_thread(get_coords_by_qid, loc_to_qid[target])
    except Exception as e:
        logger.warning(f"Could not get coordinates for '{target}': {e}")
        target_lat, target_lng = None, None

    graph = build_graph(loc_to_qid[target], target, state["ego_result"], state["spatial_result"], state["path_results"])

    return {
        "id": idx,
        "name": target,
        "lat": target_lat,
        "lng": target_lng,
        "probability": 51,          # TODO: ask LLM
        "label": f"{target} (51%)",
        "description": state["phase_1_output"].get("target_persona", ""),
        "wikiUrl": f"http://www.wikidata.org/entity/{loc_to_qid[target]}",
        "imageUrl": "",             # TODO: fetch from Wikidata/Wikipedia
        "summary": "",              # TODO: ask LLM
        "graph": graph,
    }


# async def _full_pipeline(user_description: str):
    
#         # yield _sse({"phase": "error", "message": str(e)})


@router.post("/prompt", response_model=PromptResponse)
async def receive_prompt(user_msg: UserMessage):
    # logger.info(f"Received prompt: {user_msg.message}")
    # return StreamingResponse(_full_pipeline(user_msg.message), media_type="text/event-stream")
    # return _full_pipeline("user_msg.message")


    user_description = """
is a vibrant capital known for blending modern skyscrapers with historic temples and night markets.
The city is famous for its rich street food culture, efficient metro system, and lively neighborhoods such as Ximending.
Surrounded by mountains and hot springs, Taipei offers a mix of urban energy and natural beauty that attracts visitors from around the world."""
    try:
        # Phase 0: infer locations from free-text description
        raw = await asyncio.to_thread(call_gemini, Phase_0_Template(user_description))
        inferred = []
        try:
            inferred = json.loads(raw)[:]
        except json.JSONDecodeError:
            # yield _sse({"phase": "error", "message": "Invalid JSON from Phase 0"})
            return

        logger.info(inferred)
        total = len(inferred)
        # yield _sse({"phase": "phase0", "status": "complete", "locations": inferred})

        # Phase 1 for ALL locations
        states = {}
        for index, location in enumerate(inferred):
            try:
                states[location] = await _run_phase1(location)
                logger.info(location) 
                logger.info(states[location])
                # yield _sse({"phase": "phase1", "status": "complete", "location": location,
                #             "index": index, "total": total, "data": states[location]["phase_1_output"]})
            except Exception as e:
                logger.warning(f"Phase 1 failed for '{location}': {e}")
                # yield _sse({"phase": "error", "location": location, "message": str(e)})

        # Phase 2 for ALL locations
        for index, location in enumerate(inferred):
            state = states.get(location)
            if state is None:
                continue
            if state["loc_to_qid"].get(state["target"]) is None:
                # yield _sse({"phase": "error", "location": location,
                #             "message": f"Could not resolve '{state['target']}' to a Wikidata Q-ID"})
                states.pop(location)
                continue
            try:
                states[location] = await _run_phase2(state)
                logger.info(states[location])
                # yield _sse({"phase": "phase2", "status": "complete", "location": location,
                #             "index": index, "total": total})
            except Exception as e:
                logger.warning(f"Phase 2 failed for '{location}': {e}")
                # yield _sse({"phase": "error", "location": location, "message": str(e)})
                states.pop(location)

        candidates = []
        # Phase 3 for ALL locations
        for index, location in enumerate(inferred):
            state = states.get(location)
            if state is None:
                continue
            try:
                target_info = await _run_phase3(state, index)
                candidates.append(target_info)
                logger.info(target_info)
                # yield _sse({"phase": "phase3", "status": "complete", "location": location,
                #             "index": index, "total": total, "data": target_info})
            except Exception as e:
                logger.warning(f"Phase 3 failed for '{location}': {e}")
                # yield _sse({"phase": "error", "location": location, "message": str(e)})

        # yield _sse({"phase": "all_complete", "total": total})
        return PromptResponse(
                received_message="user_msg.message",
                sparql="sparql",
                candidates=json.dumps(candidates),
                status="test"
            )

    except Exception as e:
        logger.exception("Full pipeline error")
        return PromptResponse(
                received_message=user_msg.message,
                sparql="sparql",
                candidates="candidates",
                status="failed"
            )