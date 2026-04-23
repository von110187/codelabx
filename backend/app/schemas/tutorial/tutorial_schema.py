from __future__ import annotations
from pydantic import BaseModel, field_validator


class TutorialCreate(BaseModel):
    title:        str
    slug:         str
    language:     str

    @field_validator('language')
    @classmethod
    def normalise_language(cls, v: str) -> str:
        return v.strip().lower() if v else v
    summary:      str = ""
    content:      str = ""
    order_index:  int = 0
    is_published: bool = False


class TutorialUpdate(BaseModel):
    title:        str | None = None
    slug:         str | None = None
    language:     str | None = None

    @field_validator('language')
    @classmethod
    def normalise_language(cls, v: str | None) -> str | None:
        return v.strip().lower() if v else v
    summary:      str | None = None
    content:      str | None = None
    order_index:  int | None = None
    is_published: bool | None = None


class TutorialOut(BaseModel):
    id:           int
    title:        str
    slug:         str
    language:     str
    summary:      str
    content:      str
    order_index:  int
    is_published: bool
    created_at:   str
    updated_at:   str

    class Config:
        from_attributes = True


class TutorialListItem(BaseModel):
    """Lightweight item for list endpoints — no content field."""
    id:           int
    title:        str
    slug:         str
    language:     str
    summary:      str
    order_index:  int
    is_published: bool
    created_at:   str

    class Config:
        from_attributes = True


class TutorialSlugTitle(BaseModel):
    """Minimal item used to pass tutorial context to AI."""
    title: str
    slug:  str