from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text
from datetime import datetime, timezone
from app.db.database import Base

_now = lambda: datetime.now(timezone.utc)


class Tutorial(Base):
    __tablename__ = "tutorials"

    id           = Column(Integer, primary_key=True, index=True)
    title        = Column(String(255), nullable=False)
    # URL-safe slug used as a stable identifier in API routes and AI context.
    # Must be unique across all tutorials.
    slug         = Column(String(255), unique=True, nullable=False, index=True)
    language     = Column(String(100), nullable=False)
    summary      = Column(String(500), default="")
    # Full tutorial body in Markdown.
    content      = Column(Text, default="")
    # Controls display order within a language group. Lower numbers appear first.
    order_index  = Column(Integer, default=0)
    # Only published tutorials are visible to regular users and surfaced to the AI.
    is_published = Column(Boolean, default=False, nullable=False)
    created_at   = Column(DateTime, default=_now)
    updated_at   = Column(DateTime, default=_now, onupdate=_now)
