from typing import Any, List, Literal, Optional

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
    status: str


PhaseKey = Literal[
    "phase_0", "phase_1", "phase_1_5", "phase_2",
    "db_ego_spatial", "phase_2_5", "db_pathfinding", "phase_3",
]


class PhaseEvent(BaseModel):
    scope: Literal["global", "candidate"]
    phase: PhaseKey
    status: Literal["started", "complete"]
    elapsed_ms: int
    candidate_idx: Optional[int] = None


class InferredCandidate(BaseModel):
    idx: int
    name: str


class InferredCandidatesEvent(BaseModel):
    candidates: List[InferredCandidate]


class CandidateDoneEvent(BaseModel):
    idx: int
    candidate: dict


class CandidateFailedEvent(BaseModel):
    idx: int
    name: str
    reason: str


class CompleteEvent(BaseModel):
    candidates: List[Any]
