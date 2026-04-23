"""
User repository — all database access for User rows lives here.
No business logic. All functions accept a db session from the caller
so the caller controls the transaction lifetime.
"""
from __future__ import annotations
from sqlalchemy.orm import Session
from app.models.user import User
from app.models.review import Review, Suggestion


# ── Lookups ───────────────────────────────────────────────────────────────

def get_user_by_email(db: Session, email: str) -> User | None:
    return db.query(User).filter(User.email == email).first()


def get_user_by_username(db: Session, username: str) -> User | None:
    return db.query(User).filter(User.username == username).first()


def get_user_by_id(db: Session, user_id: int) -> User | None:
    return db.query(User).filter(User.id == user_id).first()


# ── Uniqueness checks ─────────────────────────────────────────────────────

def username_taken(db: Session, username: str, exclude_user_id: int | None = None) -> bool:
    """Return True if the username is already in use by another account.
    Pass exclude_user_id when validating a rename so the current owner
    is not counted as a conflict against themselves.
    """
    query = db.query(User).filter(User.username == username)
    if exclude_user_id:
        query = query.filter(User.id != exclude_user_id)
    return query.first() is not None


def email_taken(db: Session, email: str) -> bool:
    return db.query(User).filter(User.email == email).first() is not None


# ── Writes ────────────────────────────────────────────────────────────────

def create_user(db: Session, username: str, email: str, hashed_password: str) -> User:
    user = User(username=username, email=email, password=hashed_password)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def update_username(db: Session, user: User, username: str) -> User:
    user.username = username
    db.commit()
    return user


def update_user_password(db: Session, user: User, hashed_password: str) -> User:
    user.password = hashed_password
    db.commit()
    return user


# ── Admin helpers ─────────────────────────────────────────────────────────

def get_all_users(db: Session) -> list[User]:
    return db.query(User).order_by(User.created_at.desc()).all()


def count_users(db: Session) -> int:
    return db.query(User).count()


def count_admins(db: Session) -> int:
    return db.query(User).filter(User.is_admin == True).count()


def review_count_for_user(db: Session, user_id: int) -> int:
    return db.query(Review).filter(Review.user_id == user_id).count()


def suggestion_count_for_user(db: Session, user_id: int) -> int:
    return db.query(Suggestion).filter(Suggestion.user_id == user_id).count()


def delete_user(db: Session, user: User) -> None:
    db.delete(user)
    db.commit()


def update_user_admin(db: Session, user: User, username: str, is_admin: bool) -> User:
    user.username = username
    user.is_admin = is_admin
    db.commit()
    return user
