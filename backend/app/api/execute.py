"""
Execute API — sandboxed code runner endpoint.
"""
from fastapi import APIRouter, Depends, HTTPException
from app.models.user import User
from app.schemas.review.execution_schema import ExecuteRequest
from app.services.auth.auth_service import require_user
from app.services.execution.execute_service import run_code

router = APIRouter(prefix="/execute", tags=["execute"])


@router.post("")
async def execute_code(
    body: ExecuteRequest,
    user: User = Depends(require_user),
):
    if not body.code.strip():
        raise HTTPException(status_code=400, detail="Code cannot be empty.")
    return await run_code(body.code, body.language)
