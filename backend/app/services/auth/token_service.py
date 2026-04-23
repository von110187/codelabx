"""
Token Service — HMAC-based stateless password reset tokens.

Token format (URL-safe base64):  user_id:expires_at:signature
Signature = HMAC-SHA256(user_id:expires_at,  SECRET_KEY + user.password_hash)

Binding the signature to the user's current password hash means the token
automatically invalidates the moment the password changes — no extra DB
column, no cleanup job, and no token revocation table needed.
"""
from __future__ import annotations
import base64
import hashlib
import hmac
import time
from collections import defaultdict
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.user import User
from app.repositories import user_repository


# ── Rate limiting (in-memory) ─────────────────────────────────────────────
# Tracks reset-email requests per email address to prevent abuse.
# Stored in a module-level dict, so it resets on process restart.
# For a multi-worker or multi-server deployment, replace with Redis.

_RESET_REQUESTS: dict[str, list[float]] = defaultdict(list)
_RATE_LIMIT_MAX    = 3        # maximum requests per window
_RATE_LIMIT_WINDOW = 15 * 60  # rolling window in seconds (15 minutes)


def check_rate_limit(email: str) -> None:
    """Raise ValueError('rate_limited') if the email has hit the request cap."""
    now          = time.time()
    window_start = now - _RATE_LIMIT_WINDOW
    # Prune timestamps outside the current window before counting
    timestamps = [t for t in _RESET_REQUESTS[email] if t > window_start]
    _RESET_REQUESTS[email] = timestamps
    if len(timestamps) >= _RATE_LIMIT_MAX:
        raise ValueError("rate_limited")
    _RESET_REQUESTS[email].append(now)


# ── Token helpers ─────────────────────────────────────────────────────────

_TOKEN_TTL = 30 * 60  # token lifetime in seconds (30 minutes)


def _sign(user_id: int, expires_at: int, password_hash: str) -> str:
    """Produce an HMAC-SHA256 hex digest that binds user identity, expiry,
    and the current password hash together. Changing any one of the three
    invalidates the signature."""
    message = f"{user_id}:{expires_at}".encode()
    secret  = (settings.SECRET_KEY + password_hash).encode()
    return hmac.new(secret, message, hashlib.sha256).hexdigest()


def generate_reset_token(user: User) -> str:
    """Build a signed, time-limited reset token for the given user.
    Returns a URL-safe base64 string with padding stripped (safe for query params).
    Padding is restored automatically in verify_reset_token."""
    expires_at = int(time.time()) + _TOKEN_TTL
    signature  = _sign(user.id, expires_at, user.password)
    raw        = f"{user.id}:{expires_at}:{signature}"
    return base64.urlsafe_b64encode(raw.encode()).decode().rstrip("=")


def verify_reset_token(db: Session, token: str) -> User:
    """Decode and verify a reset token.
    Returns the User on success.
    Raises ValueError with reason 'expired' or 'invalid'.
    """
    try:
        # Restore the padding that was stripped on generation before decoding
        padded  = token + "=" * (-len(token) % 4)
        raw     = base64.urlsafe_b64decode(padded.encode()).decode()
        parts   = raw.split(":")
        # The hex digest contains only [0-9a-f] — no colons — so splitting
        # by index is safe even though the separator is also used in the payload.
        user_id    = int(parts[0])
        expires_at = int(parts[1])
        signature  = parts[2]
    except Exception:
        raise ValueError("invalid")

    if int(time.time()) > expires_at:
        raise ValueError("expired")

    user = user_repository.get_user_by_id(db, user_id)
    if not user:
        raise ValueError("invalid")

    # Use compare_digest to prevent timing attacks when checking the signature
    expected = _sign(user.id, expires_at, user.password)
    if not hmac.compare_digest(expected, signature):
        raise ValueError("invalid")

    return user
