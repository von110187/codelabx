"""
Review repository — all database access for Review and Suggestion rows.
No business logic lives here. All functions accept a db session so
callers control the transaction lifetime.
"""
from __future__ import annotations
from sqlalchemy.orm import Session
from sqlalchemy import extract
from app.models.review import Review, Suggestion


# ── Review CRUD ───────────────────────────────────────────────────────────

def create_review(db: Session, **kwargs) -> Review:
    review = Review(**kwargs)
    db.add(review)
    # Clean up any pre-review (null review_id) suggestions for this user.
    # These are orphaned chat messages from before the user submitted code;
    # they must not bleed into the new review's AI conversation context.
    db.query(Suggestion).filter(
        Suggestion.user_id == kwargs["user_id"],
        Suggestion.review_id.is_(None),
    ).delete(synchronize_session=False)
    db.commit()
    db.refresh(review)
    return review


def get_review_by_id(db: Session, review_id: int, user_id: int) -> Review | None:
    return (
        db.query(Review)
        .filter(Review.id == review_id, Review.user_id == user_id)
        .first()
    )


def get_reviews_for_user(
    db: Session,
    user_id: int,
    limit: int = 20,
    offset: int = 0,
) -> list[Review]:
    return (
        db.query(Review)
        .filter(Review.user_id == user_id)
        .order_by(Review.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )


def count_reviews_for_user(db: Session, user_id: int) -> int:
    return db.query(Review).filter(Review.user_id == user_id).count()


def update_review_title(db: Session, review: Review, title: str) -> Review:
    review.title = title
    db.commit()
    return review


def update_review(db: Session, review: Review, **kwargs) -> Review:
    """Apply field updates from kwargs and commit. Used when regenerating
    a review to overwrite everything except the title."""
    for key, value in kwargs.items():
        setattr(review, key, value)
    db.commit()
    db.refresh(review)
    return review


def delete_review(db: Session, review: Review) -> None:
    db.delete(review)
    db.commit()


def search_reviews(
    db: Session,
    user_id: int,
    q: str = "",
    month: str = "",
    limit: int = 50,
) -> list[Review]:
    """Search reviews by title substring and/or month (YYYY-MM format).
    Malformed month strings are silently ignored."""
    query = db.query(Review).filter(Review.user_id == user_id)

    if q.strip():
        query = query.filter(Review.title.ilike(f"%{q.strip()}%"))

    if month.strip():
        try:
            year, mon = month.strip().split("-")
            query = query.filter(
                extract("year",  Review.created_at) == int(year),
                extract("month", Review.created_at) == int(mon),
            )
        except (ValueError, AttributeError):
            pass

    return query.order_by(Review.created_at.desc()).limit(limit).all()


# ── Suggestion CRUD ───────────────────────────────────────────────────────

def get_suggestions_for_review(
    db: Session,
    user_id: int,
    review_id: int | None,
    limit: int = 20,
) -> list[Suggestion]:
    """Fetch chat history for a review, ordered oldest-first for LLM context.
    Pass review_id=None to fetch the pre-review (session-only) messages."""
    query = db.query(Suggestion).filter(Suggestion.user_id == user_id)
    if review_id:
        query = query.filter(Suggestion.review_id == review_id)
    else:
        query = query.filter(Suggestion.review_id.is_(None))
    return query.order_by(Suggestion.created_at.asc()).limit(limit).all()


def create_suggestion(db: Session, **kwargs) -> Suggestion:
    suggestion = Suggestion(**kwargs)
    db.add(suggestion)
    return suggestion


def save_suggestion_pair(
    db: Session,
    user_id: int,
    review_id: int | None,
    question: str,
    answer: str,
) -> None:
    """Persist both sides of one AI exchange in a single commit."""
    db.add(Suggestion(user_id=user_id, review_id=review_id, role="user",      message=question))
    db.add(Suggestion(user_id=user_id, review_id=review_id, role="assistant", message=answer))
    db.commit()


def get_all_suggestions_for_user(db: Session, user_id: int) -> list[Suggestion]:
    return (
        db.query(Suggestion)
        .filter(Suggestion.user_id == user_id)
        .order_by(Suggestion.created_at.asc())
        .all()
    )


def clear_suggestions_for_user(db: Session, user_id: int) -> None:
    db.query(Suggestion).filter(Suggestion.user_id == user_id).delete()
    db.commit()
