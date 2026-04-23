"""
Auth API — login, register, logout, session-check, forgot/reset password.
All responses are JSON. No HTML rendering.
"""
import asyncio
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.database import get_db
from app.schemas.auth.user_schema import (
    LoginRequest, RegisterRequest,
    ForgotPasswordRequest, ResetPasswordValidateRequest, ResetPasswordRequest,
)
from app.repositories import user_repository
from app.services.auth import auth_service, token_service, email_service

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_auth_cookie(response: JSONResponse, token: str) -> None:
    response.set_cookie(
        "access_token", token,
        httponly=True,
        max_age=86400,
        samesite=settings.COOKIE_SAMESITE,
        secure=settings.COOKIE_SECURE,
        path="/",
    )



@router.post("/login")
async def login(body: LoginRequest, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    user  = user_repository.get_user_by_email(db, email)

    if not user or not auth_service.verify_password(body.password, user.password):
        raise HTTPException(status_code=400, detail="Invalid email or password.")

    token = auth_service.create_token({"sub": user.email})
    response = JSONResponse({
        "authenticated": True,
        "is_admin": user.is_admin,
        "username": user.username,
    })
    _set_auth_cookie(response, token)
    return response


@router.post("/register")
async def register(body: RegisterRequest, db: Session = Depends(get_db)):
    errors = auth_service.validate_registration(
        db,
        body.username.strip(),
        body.email.strip().lower(),
        body.password,
        body.confirm_password,
    )
    if errors:
        raise HTTPException(status_code=400, detail=errors)

    user  = user_repository.create_user(
        db,
        body.username.strip(),
        body.email.strip().lower(),
        auth_service.hash_password(body.password),
    )
    token = auth_service.create_token({"sub": user.email})
    response = JSONResponse({"registered": True, "username": user.username})
    _set_auth_cookie(response, token)
    return response


@router.post("/logout")
async def logout():
    response = JSONResponse({"logged_out": True})
    response.delete_cookie("access_token")
    return response


@router.get("/check")
async def check_session(request: Request, db: Session = Depends(get_db)):
    """Used by the React app on load to verify authentication state."""
    user = auth_service.get_current_user(request, db)
    if not user:
        return JSONResponse({"authenticated": False}, status_code=401)
    return JSONResponse({
        "authenticated": True,
        "is_admin": user.is_admin,
        "username": user.username,
        "email": user.email,
        "id": user.id,
    })


# ── Forgot password ───────────────────────────────────────────────────────

@router.post("/forgot-password")
async def forgot_password(body: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """
    Request a password reset email.
    Always returns the same generic response — never reveals whether
    the email is registered (prevents user enumeration).
    """
    email = body.email.strip().lower()
    _GENERIC = {"message": "If that email is registered, you'll receive a reset link shortly."}

    # Rate limit before touching the DB
    try:
        token_service.check_rate_limit(email)
    except ValueError:
        raise HTTPException(status_code=429, detail="Too many requests. Please wait before trying again.")

    user = user_repository.get_user_by_email(db, email)
    if not user:
        # Artificial delay to match the happy-path response time
        await asyncio.sleep(0.5)
        return JSONResponse(_GENERIC)

    reset_token = token_service.generate_reset_token(user)
    try:
        await email_service.send_reset_email(email, reset_token)
    except Exception:
        # Never surface SMTP errors to the client
        pass

    return JSONResponse(_GENERIC)


@router.post("/reset-password/validate")
async def validate_reset_token(body: ResetPasswordValidateRequest, db: Session = Depends(get_db)):
    """
    Check whether a reset token is still valid before showing the form.
    Returns { valid: true } or { valid: false, reason: "expired" | "invalid" }.
    """
    try:
        token_service.verify_reset_token(db, body.token)
        return {"valid": True}
    except ValueError as e:
        return {"valid": False, "reason": str(e)}


@router.post("/reset-password")
async def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)):
    """
    Set a new password using a valid reset token.
    The token is automatically invalidated once the password changes
    because the password hash is part of the token signature.
    """
    try:
        user = token_service.verify_reset_token(db, body.token)
    except ValueError as e:
        reason = str(e)
        detail = "This reset link has expired." if reason == "expired" else "Invalid reset link."
        raise HTTPException(status_code=400, detail=detail)

    # Validate new password
    errors = auth_service.validate_new_password(body.password, body.confirm_password)
    if errors:
        raise HTTPException(status_code=400, detail=errors)

    user_repository.update_user_password(db, user, auth_service.hash_password(body.password))
    return JSONResponse({"reset": True})