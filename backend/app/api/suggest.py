"""
Suggest API — chat / Q&A feature.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.user import User
from app.schemas.review.execution_schema import SuggestRequest
from app.services.auth.auth_service import require_user
from app.services.review import suggest_service

router = APIRouter(prefix="/suggest", tags=["suggest"])


@router.post("")
async def suggest(
    body: SuggestRequest,
    db:   Session = Depends(get_db),
    user: User    = Depends(require_user),
):
    try:
        answer = await suggest_service.ask(
            db, user.id, body.question, body.code, body.review_id,
            tutorial_slugs=body.tutorial_slugs,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"LLM error: {e}")
    return {"answer": answer}


@router.get("/history")
async def suggestion_history(
    db:   Session = Depends(get_db),
    user: User    = Depends(require_user),
):
    return suggest_service.get_history(db, user.id)


@router.delete("/history")
async def clear_suggestion_history(
    db:   Session = Depends(get_db),
    user: User    = Depends(require_user),
):
    suggest_service.clear_history(db, user.id)
    return {"message": "History cleared"}
