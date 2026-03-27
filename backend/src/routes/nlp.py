from fastapi import APIRouter
import logging

from models.schemas import TestData, UserMessage, MessageResponse

router = APIRouter(prefix="/nlp", tags=["NLP"])
logger = logging.getLogger(__name__)

@router.get("/test-data", response_model=TestData)
async def test_data():
    return TestData(some_text="Hello World!", random_number="42")


@router.post("/message", response_model=MessageResponse)
async def receive_message(user_msg: UserMessage):

    logger.info(f"Received message: {user_msg.message}")

    return MessageResponse(
        received_message=user_msg.message,
        status="success"
    )
