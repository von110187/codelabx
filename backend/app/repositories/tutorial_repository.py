"""
Tutorial repository — all database access for Tutorial rows.
No business logic lives here. All functions accept a db session so
callers control the transaction lifetime.
"""
from __future__ import annotations
from sqlalchemy.orm import Session
from app.models.tutorial import Tutorial


# ── Read ──────────────────────────────────────────────────────────────────

def get_all_published(db: Session) -> list[Tutorial]:
    """Return all published tutorials, ordered by language then display index."""
    return (
        db.query(Tutorial)
        .filter(Tutorial.is_published == True)  # noqa: E712
        .order_by(Tutorial.language, Tutorial.order_index, Tutorial.id)
        .all()
    )


def get_all(db: Session) -> list[Tutorial]:
    """Return all tutorials including unpublished drafts (admin only)."""
    return (
        db.query(Tutorial)
        .order_by(Tutorial.language, Tutorial.order_index, Tutorial.id)
        .all()
    )


def get_by_slug(db: Session, slug: str) -> Tutorial | None:
    return db.query(Tutorial).filter(Tutorial.slug == slug).first()


def get_by_id(db: Session, tutorial_id: int) -> Tutorial | None:
    return db.query(Tutorial).filter(Tutorial.id == tutorial_id).first()


def get_slug_title_list(db: Session) -> list[dict]:
    """Return slug + title only for all published tutorials.
    Used to build the AI assistant's tutorial context without loading
    full content into the prompt."""
    rows = (
        db.query(Tutorial.title, Tutorial.slug)
        .filter(Tutorial.is_published == True)  # noqa: E712
        .order_by(Tutorial.language, Tutorial.order_index)
        .all()
    )
    return [{"title": r.title, "slug": r.slug} for r in rows]


def slug_exists(db: Session, slug: str, exclude_id: int | None = None) -> bool:
    """Check whether a slug is already in use.
    Pass exclude_id when updating an existing tutorial so its own slug
    is not treated as a conflict."""
    query = db.query(Tutorial).filter(Tutorial.slug == slug)
    if exclude_id is not None:
        query = query.filter(Tutorial.id != exclude_id)
    return query.first() is not None


# ── Write ─────────────────────────────────────────────────────────────────

def create_tutorial(db: Session, **kwargs) -> Tutorial:
    tutorial = Tutorial(**kwargs)
    db.add(tutorial)
    db.commit()
    db.refresh(tutorial)
    return tutorial


def update_tutorial(db: Session, tutorial: Tutorial, **kwargs) -> Tutorial:
    """Apply field updates from kwargs, skipping None values so partial
    updates never accidentally clear existing data."""
    for key, value in kwargs.items():
        if value is not None:
            setattr(tutorial, key, value)
    db.commit()
    db.refresh(tutorial)
    return tutorial


def delete_tutorial(db: Session, tutorial: Tutorial) -> None:
    db.delete(tutorial)
    db.commit()
