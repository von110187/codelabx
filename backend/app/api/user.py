"""
User API — self-service account actions.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.user import User
from app.schemas.auth.user_schema import UsernameUpdate
from app.services.auth.auth_service import require_user, validate_username_update
from app.repositories import user_repository

router = APIRouter(prefix="/user", tags=["user"])


@router.patch("/username")
async def update_username(
    body: UsernameUpdate,
    db:   Session = Depends(get_db),
    user: User    = Depends(require_user),
):
    try:
        clean = validate_username_update(db, body.username, user.id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    updated = user_repository.update_username(db, user, clean)
    return {"username": updated.username}


@router.get("/me")
async def get_me(user: User = Depends(require_user)):
    """Return the current authenticated user's profile."""
    return {
        "id":       user.id,
        "username": user.username,
        "email":    user.email,
        "is_admin": user.is_admin,
    }
