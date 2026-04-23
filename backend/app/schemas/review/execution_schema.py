from __future__ import annotations
from pydantic import BaseModel


class ExecuteRequest(BaseModel):
    code: str
    language: str = "python"


class ExecuteResponse(BaseModel):
    stdout: str
    stderr: str
    returncode: int
    error: str | None


class SuggestRequest(BaseModel):
    question: str
    code: str | None = None
    review_id: int | None = None
    tutorial_slugs: list[dict] | None = None  # [{title, slug}] for AI tutorial context


class SuggestResponse(BaseModel):
    answer: str
