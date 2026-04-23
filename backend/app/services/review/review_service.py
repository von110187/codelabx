"""
Review Service — orchestrates the full "submit code for review" flow
and all other review-related operations.
"""
from __future__ import annotations
import json
import difflib
from sqlalchemy.orm import Session
from app.services.ai import ai_service
from app.services.execution import language_service
from app.repositories import review_repository
from app.models.review import Review


async def submit_review(db: Session, user_id: int, code: str, review_id: int | None = None) -> dict:
    """Run code through the AI reviewer and persist the result.

    When review_id is provided the existing review is updated in-place
    (regeneration). The title is preserved so the user doesn't lose it
    after a re-review. When review_id is None a new review is created.
    """
    if not code.strip():
        raise ValueError("Code cannot be empty.")

    existing_review = None
    if review_id is not None:
        existing_review = review_repository.get_review_by_id(db, review_id, user_id)
        if not existing_review:
            raise ValueError("Review not found.")

    # Skip generating a new title when the review already has one
    skip_title = bool(existing_review and existing_review.title)
    language   = language_service.detect_language(code)
    result     = await ai_service.review_code(code, skip_title=skip_title)

    refactored = result.get("refactored_code", code)
    changes    = result.get("changes", [])
    summary    = result.get("summary", "")

    # Prefer the LLM's detected language over the local heuristic when available
    llm_lang = result.get("language", "").strip().lower()
    language = llm_lang if llm_lang else language

    diff = "\n".join(difflib.unified_diff(
        code.splitlines(keepends=True),
        refactored.splitlines(keepends=True),
        fromfile=f"original/code.{language.lower()}",
        tofile=f"refactored/code.{language.lower()}",
        lineterm="",
    ))

    if existing_review:
        title  = existing_review.title
        review = review_repository.update_review(
            db,
            existing_review,
            original_code   = code,
            refactored_code = refactored,
            diff            = diff,
            changes_json    = json.dumps(changes),
            summary         = summary,
            language        = language,
        )
    else:
        title  = _build_title(result.get("title", ""), language)
        review = review_repository.create_review(
            db,
            user_id         = user_id,
            title           = title,
            original_code   = code,
            refactored_code = refactored,
            diff            = diff,
            changes_json    = json.dumps(changes),
            summary         = summary,
            language        = language,
        )

    return {
        "review_id":       review.id,
        "title":           title,
        "language":        language,
        "summary":         summary,
        "diff":            diff,
        "changes":         changes,
        "refactored_code": refactored,
    }


def get_review(db: Session, review_id: int, user_id: int) -> Review:
    review = review_repository.get_review_by_id(db, review_id, user_id)
    if not review:
        raise ValueError("Review not found.")
    return review


def update_title(db: Session, review_id: int, user_id: int, title: str) -> str:
    title = title.strip()
    if not title:
        raise ValueError("Title cannot be empty.")
    review = get_review(db, review_id, user_id)
    # Truncate to 250 chars to match the DB column limit
    review_repository.update_review_title(db, review, title[:250])
    return review.title


def delete_review(db: Session, review_id: int, user_id: int) -> None:
    review = get_review(db, review_id, user_id)
    review_repository.delete_review(db, review)


def list_reviews(db: Session, user_id: int, limit: int = 20, offset: int = 0) -> dict:
    reviews = review_repository.get_reviews_for_user(db, user_id, limit=limit, offset=offset)
    total   = review_repository.count_reviews_for_user(db, user_id)
    return {
        "reviews": [
            {
                "id":         r.id,
                "title":      r.title,
                "language":   r.language,
                "created_at": r.created_at,
            }
            for r in reviews
        ],
        "has_more": (offset + limit) < total,
    }


def search_reviews(db: Session, user_id: int, q: str = "", month: str = "") -> list[dict]:
    reviews = review_repository.search_reviews(db, user_id, q=q, month=month)
    return [
        {
            "id":         r.id,
            "title":      r.title,
            "language":   r.language,
            "created_at": r.created_at,
        }
        for r in reviews
    ]


def get_review_chat_context(db: Session, review_id: int, user_id: int) -> dict:
    """Fetch everything the frontend needs to render a review page:
    the review itself, its change annotations, its chat history,
    and the sidebar review list."""
    from app.repositories.review_repository import get_suggestions_for_review
    import json as _json

    review       = get_review(db, review_id, user_id)
    suggestions  = get_suggestions_for_review(db, user_id, review_id)
    chat_history = [{"role": s.role, "message": s.message} for s in suggestions]
    changes      = _json.loads(review.changes_json) if review.changes_json else []
    sidebar      = review_repository.get_reviews_for_user(db, user_id, limit=20)

    return {
        "review":       review,
        "changes":      changes,
        "chat_history": chat_history,
        "sidebar":      sidebar,
    }


def _build_title(llm_title: str, language: str) -> str:
    """Use the LLM-generated title if it's non-empty, otherwise fall back
    to a generic language label."""
    title = llm_title.strip()[:250]
    return title if title else f"{language} review"
