"""
Suggest Service — orchestrates the AI chat / Q&A feature.
"""
from __future__ import annotations
from sqlalchemy.orm import Session
from app.services.ai import ai_service
from app.repositories.review_repository import (
    get_suggestions_for_review,
    save_suggestion_pair,
    get_all_suggestions_for_user,
    clear_suggestions_for_user,
)


async def ask(
    db:             Session,
    user_id:        int,
    question:       str,
    code:           str | None,
    review_id:      int | None,
    tutorial_slugs: list[dict] | None = None,
) -> str:
    """Handle one AI chat turn.

    Flow:
      1. Validate the question is non-empty.
      2. If no review is active yet, answer without persisting — pre-review
         chat is session-only so it can't contaminate a future review's history.
      3. Load the last 20 messages from this review's chat thread for context.
      4. Call the AI.
      5. Persist both the question and answer in a single DB commit.
      6. Return the answer string.
    """
    if not question.strip():
        raise ValueError("Question cannot be empty.")

    # Pre-review chat (no review_id) is not persisted. This prevents
    # null-review messages from bleeding into a real review's AI context
    # once the user submits their code.
    if review_id is None:
        return await ai_service.suggest(question, code, [], tutorial_slugs=tutorial_slugs)

    # Build the conversation history for the AI — oldest first, capped at 20
    # messages to keep the prompt within a reasonable token budget.
    history_rows = get_suggestions_for_review(db, user_id, review_id, limit=20)
    history = [{"role": r.role, "content": r.message} for r in history_rows]

    answer = await ai_service.suggest(question, code, history, tutorial_slugs=tutorial_slugs)

    save_suggestion_pair(db, user_id, review_id, question, answer)

    return answer


def get_history(db: Session, user_id: int) -> list[dict]:
    rows = get_all_suggestions_for_user(db, user_id)
    return [
        {
            "id":         r.id,
            "review_id":  r.review_id,
            "role":       r.role,
            "message":    r.message,
            "created_at": r.created_at,
        }
        for r in rows
    ]


def clear_history(db: Session, user_id: int) -> None:
    clear_suggestions_for_user(db, user_id)
