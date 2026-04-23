"""
Auth Service — password hashing, JWT creation/verification, user lookup,
and FastAPI dependency guards for protected routes.
"""
from __future__ import annotations
import re
from datetime import datetime, timedelta, timezone
from fastapi import Depends, HTTPException, Request, status
from jose import JWTError, jwt
from sqlalchemy.orm import Session
import bcrypt
from app.core.config import settings
from app.db.database import get_db
from app.models.user import User
from app.repositories import user_repository


# ── Password helpers ──────────────────────────────────────────────────────

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


# ── JWT helpers ───────────────────────────────────────────────────────────

def create_token(data: dict) -> str:
    payload = data.copy()
    payload["exp"] = datetime.now(timezone.utc) + timedelta(
        minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> str | None:
    """Decode a JWT and return the subject (email), or None if invalid or expired."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload.get("sub")
    except JWTError:
        return None


# ── User resolution ───────────────────────────────────────────────────────

def get_current_user(request: Request, db: Session) -> User | None:
    """Read the access_token cookie and return the authenticated User, or None.

    The JWT subject stores the user's email rather than their username or ID.
    Email is immutable, so username changes never invalidate existing sessions,
    and user ID reassignment (e.g. after deletion) can't hijack a session.
    """
    token = request.cookies.get("access_token")
    if not token:
        return None
    email = decode_token(token)
    if not email:
        return None
    return user_repository.get_user_by_email(db, email)


# ── FastAPI dependencies ──────────────────────────────────────────────────

def require_user(request: Request, db: Session = Depends(get_db)) -> User:
    """Dependency for routes that require any authenticated user."""
    user = get_current_user(request, db)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    return user


def require_admin(request: Request, db: Session = Depends(get_db)) -> User:
    """Dependency for routes that require admin privileges."""
    user = get_current_user(request, db)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if not user.is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")
    return user


# ── Registration validation ───────────────────────────────────────────────

def validate_registration(
    db: Session,
    username: str,
    email: str,
    password: str,
    confirm_password: str,
) -> dict[str, str]:
    """Validate all registration fields and return a dict of field → error message.
    An empty dict means all fields are valid.

    Keeping this logic in the service (not the route handler) means it can
    be unit-tested without importing FastAPI or spinning up a test client.
    """
    errors: dict[str, str] = {}

    username = username.strip()
    if len(username) < 3:
        errors["username"] = "Must be at least 3 characters."
    elif len(username) > 30:
        errors["username"] = "Must be 30 characters or fewer."
    elif not re.match(r"^[a-zA-Z0-9_]+$", username):
        errors["username"] = "Letters, numbers, and underscores only."
    elif user_repository.username_taken(db, username):
        errors["username"] = "Username is already taken."

    email = email.strip().lower()
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        errors["email"] = "Please enter a valid email address."
    elif user_repository.email_taken(db, email):
        errors["email"] = "An account with this email already exists."

    if len(password) < 8:
        errors["password"] = "Must be at least 8 characters."
    elif not re.search(r"[0-9]", password):
        errors["password"] = "Must contain at least one number."

    # Only validate confirmation if the password itself passed — no point
    # reporting a mismatch when the base password is already invalid.
    if "password" not in errors and password != confirm_password:
        errors["confirm_password"] = "Passwords do not match."

    return errors


def validate_username_update(db: Session, username: str, current_user_id: int) -> str:
    """Validate a username change request.
    Returns the cleaned username on success, raises ValueError on failure."""
    username = username.strip()
    if len(username) < 3:
        raise ValueError("Must be at least 3 characters.")
    if len(username) > 30:
        raise ValueError("Must be 30 characters or fewer.")
    if not re.match(r"^[a-zA-Z0-9_]+$", username):
        raise ValueError("Letters, numbers, and underscores only.")
    if user_repository.username_taken(db, username, exclude_user_id=current_user_id):
        raise ValueError("Username is already taken.")
    return username


def validate_new_password(password: str, confirm_password: str) -> dict[str, str]:
    """Validate a new password and its confirmation.
    Returns a dict of field → error message. Empty dict means valid.
    Uses the same rules as registration for consistency."""
    errors: dict[str, str] = {}
    if len(password) < 8:
        errors["password"] = "Must be at least 8 characters."
    elif not re.search(r"[0-9]", password):
        errors["password"] = "Must contain at least one number."
    if "password" not in errors and password != confirm_password:
        errors["confirm_password"] = "Passwords do not match."
    return errors
