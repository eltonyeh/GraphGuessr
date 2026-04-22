from typing import Optional

from pydantic import BaseModel


class TestData(BaseModel):
    some_text: Optional[str] = None
    random_number: Optional[str] = None


class UserMessage(BaseModel):
    message: str


class PromptResponse(BaseModel):
    received_message: str
    sparql: str
    candidates: str
    answer: str
    status: str
