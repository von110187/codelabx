from __future__ import annotations
from pydantic import BaseModel


class ReviewRequest(BaseModel):
    code: str
    review_id: int | None = None


class TitleUpdate(BaseModel):
    title: str


class ChangeItem(BaseModel):
    line_original: int = 0
    line_refactored: int = 0
    severity: str = "style"
    short: str = ""
    explanation: str = ""
    concept: str = ""


class ReviewResponse(BaseModel):
    review_id: int
    title: str
    language: str
    summary: str
    diff: str
    changes: list[ChangeItem]
    refactored_code: str


class ReviewListItem(BaseModel):
    id: int
    title: str
    language: str | None
    created_at: str

    class Config:
        from_attributes = True


class SidebarResponse(BaseModel):
    reviews: list[ReviewListItem]
    has_more: bool