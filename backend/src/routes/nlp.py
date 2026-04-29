from fastapi import APIRouter
import logging
from routes.example import example_data
import json

from models.schemas import TestData, UserMessage, PromptResponse
from routes.helper import call_gemini, prompt_template_SPARQL, query_wikidata

router = APIRouter(prefix="/nlp", tags=["NLP"])
logger = logging.getLogger(__name__)

@router.get("/test-data", response_model=TestData)
async def test_data():
    return TestData(some_text="Hello World!", random_number="42")


@router.post("/prompt", response_model=PromptResponse)
async def receive_prompt(user_msg: UserMessage):

    logger.info(f"Received prompt: {user_msg.message}")

    # 1. NL → SPARQL
    # Temporary disabled to avoid hitting the API during development
    sparql = "call_gemini(prompt_template_SPARQL(user_msg.message))"

    # 2. Query Wikidata
    results = "query_wikidata(sparql)"

    # 3. Build graph
    candidates = json.dumps(example_data)

    return PromptResponse(
        received_message=user_msg.message,
        sparql=sparql,
        candidates=candidates,
        status="test"
    )
