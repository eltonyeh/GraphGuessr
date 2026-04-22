from fastapi import APIRouter
import logging
from routes.example import example_data
import json

from models.schemas import TestData, UserMessage, PromptResponse

router = APIRouter(prefix="/nlp", tags=["NLP"])
logger = logging.getLogger(__name__)

@router.get("/test-data", response_model=TestData)
async def test_data():
    return TestData(some_text="Hello World!", random_number="42")


@router.post("/prompt", response_model=PromptResponse)
async def receive_prompt(user_msg: UserMessage):

    logger.info(f"Received prompt: {user_msg.message}")
    
    # 1. NL → SPARQL
    sparql = "some sparql queries"

    # 2. Query Wikidata
    results = "knowledge graph results from Wikidata"

    # 3. Build graph
    candidates = json.dumps(example_data)

    # 4. LLM explanation
    answer = "Whatever. Let me guess... Zurich!"


    return PromptResponse(
        received_message=user_msg.message,
        sparql=sparql,
        candidates=candidates,
        answer=answer,
        status="test"
    )
