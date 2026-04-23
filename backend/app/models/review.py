from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.db.database import Base

_now = lambda: datetime.now(timezone.utc)


class Review(Base):
    __tablename__ = "reviews"

    id              = Column(Integer, primary_key=True, index=True)
    user_id         = Column(Integer, ForeignKey("users.id"), nullable=False)
    title           = Column(String(255), default="Untitled Review")
    original_code   = Column(Text, nullable=False)
    refactored_code = Column(Text)
    diff            = Column(Text)
    # Stores the list of per-line change objects as a JSON string.
    # Kept as Text rather than a JSON column for broad DB compatibility.
    changes_json    = Column(Text)
    summary         = Column(Text)
    language        = Column(String(50))
    created_at      = Column(DateTime, default=_now)

    user        = relationship("User",       back_populates="reviews")
    # Deleting a review cascades to its suggestions (chat history).
    suggestions = relationship("Suggestion", back_populates="review", cascade="all, delete")


class Suggestion(Base):
    """A single message in the AI chat thread attached to a review.

    review_id is nullable so pre-review chat (before the user submits code)
    can be stored temporarily without requiring a review to exist yet.
    These orphaned rows are cleaned up when a new review is created.
    """
    __tablename__ = "suggestions"

    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("users.id"),    nullable=False)
    review_id  = Column(Integer, ForeignKey("reviews.id"),  nullable=True)
    # "user" | "assistant" — matches the OpenAI message role convention.
    role       = Column(String(10), nullable=False)
    message    = Column(Text, nullable=False)
    created_at = Column(DateTime, default=_now)

    user   = relationship("User",   back_populates="suggestions")
    review = relationship("Review", back_populates="suggestions")
