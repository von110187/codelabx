"""
Review API — request parsing and response shaping only.
All business logic is in app.services.review.review_service.
All responses are JSON.
"""
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.user import User
from app.schemas.review.review_schema import ReviewRequest, TitleUpdate
from app.services.auth.auth_service import require_user
from app.services.review import review_service

router = APIRouter(prefix="/review", tags=["review"])


# ── Submit code for AI review ─────────────────────────────────────────────

@router.post("/submit")
async def submit_review(
    body: ReviewRequest,
    db:   Session = Depends(get_db),
    user: User    = Depends(require_user),
):
    try:
        result = await review_service.submit_review(db, user.id, body.code, review_id=body.review_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"LLM error: {e}")
    return result


# ── Update review title ───────────────────────────────────────────────────

@router.patch("/{review_id}/title")
async def update_title(
    review_id: int,
    body:      TitleUpdate,
    db:        Session = Depends(get_db),
    user:      User    = Depends(require_user),
):
    try:
        title = review_service.update_title(db, review_id, user.id, body.title)
    except ValueError as e:
        raise HTTPException(status_code=400 if "empty" in str(e) else 404, detail=str(e))
    return {"title": title}


# ── Delete a review ───────────────────────────────────────────────────────

@router.delete("/{review_id}")
async def delete_review(
    review_id: int,
    db:        Session = Depends(get_db),
    user:      User    = Depends(require_user),
):
    try:
        review_service.delete_review(db, review_id, user.id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    return {"message": "Review deleted"}


# ── Search reviews ────────────────────────────────────────────────────────

@router.get("/search")
async def search_reviews(
    q:     str = "",
    month: str = "",
    db:    Session = Depends(get_db),
    user:  User    = Depends(require_user),
):
    return review_service.search_reviews(db, user.id, q=q, month=month)


# ── Sidebar (paginated) ───────────────────────────────────────────────────

@router.get("/sidebar")
async def sidebar_reviews(
    offset: int = 0,
    limit:  int = 20,
    db:     Session = Depends(get_db),
    user:   User    = Depends(require_user),
):
    return review_service.list_reviews(db, user.id, limit=limit, offset=offset)


# ── Get a single review (data only) ──────────────────────────────────────

@router.get("/{review_id}/data")
async def review_data(
    review_id: int,
    db:        Session = Depends(get_db),
    user:      User    = Depends(require_user),
):
    try:
        ctx = review_service.get_review_chat_context(db, review_id, user.id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

    review      = ctx["review"]
    sidebar_raw = ctx["sidebar"]

    sidebar = [
        {
            "id":         r.id,
            "title":      r.title,
            "language":   r.language,
            "created_at": r.created_at.isoformat() if isinstance(r.created_at, datetime) else str(r.created_at),
        }
        for r in sidebar_raw
    ]

    return {
        "user": {
            "id":       user.id,
            "username": user.username,
            "email":    user.email,
            "is_admin": user.is_admin,
        },
        "reviews": sidebar,
        "review": {
            "id":               review.id,
            "title":            review.title,
            "language":         review.language,
            "summary":          review.summary,
            "diff":             review.diff,
            "original_code":    review.original_code,
            "refactored_code":  review.refactored_code,
            "created_at":       review.created_at.isoformat() if isinstance(review.created_at, datetime) else str(review.created_at),
        },
        "changes":      ctx["changes"],
        "chat_history": ctx["chat_history"],
        "readonly":     False,
        "toast":        None,
    }