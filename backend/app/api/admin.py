"""
Admin API — dashboard, user management, review/suggestion oversight.
All responses are JSON. No HTML rendering.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.user import User
from app.models.review import Review, Suggestion
from app.repositories import user_repository
from app.schemas.auth.user_schema import UsernameUpdate
from app.services.auth.auth_service import require_admin

router = APIRouter(prefix="/api/admin", tags=["admin"])


# ── Dashboard ─────────────────────────────────────────────────────────────

@router.get("")
async def admin_dashboard(
    db:    Session = Depends(get_db),
    admin: User    = Depends(require_admin),
):
    stats = {
        "total_users":       user_repository.count_users(db),
        "total_reviews":     db.query(Review).count(),
        "total_suggestions": db.query(Suggestion).count(),
        "admin_count":       user_repository.count_admins(db),
    }
    recent_users = [
        {"id": u.id, "username": u.username, "email": u.email, "is_admin": u.is_admin}
        for u in user_repository.get_all_users(db)[:5]
    ]
    recent_reviews = [
        {"id": r.id, "title": r.title, "language": r.language, "created_at": str(r.created_at)}
        for r in db.query(Review).order_by(Review.created_at.desc()).limit(5).all()
    ]
    return {
        "stats":          stats,
        "recent_users":   recent_users,
        "recent_reviews": recent_reviews,
    }


# ── Users ─────────────────────────────────────────────────────────────────

@router.get("/users")
async def admin_users(
    db:    Session = Depends(get_db),
    admin: User    = Depends(require_admin),
):
    users = user_repository.get_all_users(db)
    return [
        {
            "id":               u.id,
            "username":         u.username,
            "email":            u.email,
            "is_admin":         u.is_admin,
            "created_at":       str(u.created_at),
            "review_count":     user_repository.review_count_for_user(db, u.id),
            "suggestion_count": user_repository.suggestion_count_for_user(db, u.id),
        }
        for u in users
    ]


@router.patch("/users/{user_id}")
async def admin_edit_user(
    user_id:  int,
    body:     UsernameUpdate,
    is_admin: bool = False,
    db:       Session = Depends(get_db),
    admin:    User    = Depends(require_admin),
):
    target = user_repository.get_user_by_id(db, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    username = body.username.strip()
    if user_repository.username_taken(db, username, exclude_user_id=user_id):
        raise HTTPException(status_code=400, detail="Username already taken by another user.")

    if target.id == admin.id and not is_admin:
        raise HTTPException(status_code=400, detail="You cannot remove your own admin status.")

    user_repository.update_user_admin(db, target, username, is_admin)
    return {"id": target.id, "username": target.username, "is_admin": target.is_admin}


@router.delete("/users/{user_id}")
async def admin_delete_user(
    user_id: int,
    db:      Session = Depends(get_db),
    admin:   User    = Depends(require_admin),
):
    target = user_repository.get_user_by_id(db, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    user_repository.delete_user(db, target)
    return {"deleted": True}


# ── Reviews ───────────────────────────────────────────────────────────────

@router.get("/reviews")
async def admin_reviews(
    db:    Session = Depends(get_db),
    admin: User    = Depends(require_admin),
):
    reviews = db.query(Review).order_by(Review.created_at.desc()).all()
    return [
        {
            "id":         r.id,
            "title":      r.title,
            "language":   r.language,
            "user_id":    r.user_id,
            "created_at": str(r.created_at),
        }
        for r in reviews
    ]


@router.get("/reviews/{review_id}")
async def admin_review_detail(
    review_id: int,
    db:        Session = Depends(get_db),
    admin:     User    = Depends(require_admin),
):
    review = db.query(Review).filter(Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    suggestions = (
        db.query(Suggestion)
        .filter(Suggestion.review_id == review_id)
        .order_by(Suggestion.created_at.asc())
        .all()
    )
    return {
        "review": {
            "id":               review.id,
            "title":            review.title,
            "language":         review.language,
            "summary":          review.summary,
            "original_code":    review.original_code,
            "refactored_code":  review.refactored_code,
            "diff":             review.diff,
            "user_id":          review.user_id,
            "created_at":       str(review.created_at),
        },
        "suggestions": [
            {
                "id":         s.id,
                "role":       s.role,
                "message":    s.message,
                "created_at": str(s.created_at),
            }
            for s in suggestions
        ],
    }


@router.delete("/reviews/{review_id}")
async def admin_delete_review(
    review_id: int,
    db:        Session = Depends(get_db),
    admin:     User    = Depends(require_admin),
):
    review = db.query(Review).filter(Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    db.delete(review)
    db.commit()
    return {"deleted": True}


# ── Suggestions ───────────────────────────────────────────────────────────

@router.get("/suggestions")
async def admin_suggestions(
    db:    Session = Depends(get_db),
    admin: User    = Depends(require_admin),
):
    suggestions = db.query(Suggestion).order_by(Suggestion.id.asc()).all()
    return [
        {
            "id":         s.id,
            "user_id":    s.user_id,
            "review_id":  s.review_id,
            "role":       s.role,
            "message":    s.message,
            "created_at": str(s.created_at),
        }
        for s in suggestions
    ]
