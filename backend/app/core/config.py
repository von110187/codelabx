import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    # ── Application ───────────────────────────────────────────────────────
    APP_NAME: str = os.getenv("APP_NAME", "CodeLabX")

    # ── Database ──────────────────────────────────────────────────────────
    # Defaults to SQLite for development. Swap for a PostgreSQL URL in
    # production — SQLAlchemy handles both without code changes.
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./codelabx.db")

    # ── Auth / JWT ────────────────────────────────────────────────────────
    ALGORITHM: str                   = os.getenv("ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 1440))

    # ── Cookie security ───────────────────────────────────────────────────
    # COOKIE_SECURE must be True in production (HTTPS only).
    # SameSite is set to "none" when secure is enabled (required for
    # cross-origin cookies), and "lax" in development.
    COOKIE_SECURE: bool  = os.getenv("COOKIE_SECURE", "false").lower() == "true"
    COOKIE_SAMESITE: str = "none" if os.getenv("COOKIE_SECURE", "false").lower() == "true" else "lax"

    # ── LLM (OpenAI-compatible endpoint) ──────────────────────────────────
    # Works with any OpenAI-compatible API: LM Studio, Ollama, hosted APIs.
    LLM_BASE_URL: str = os.getenv("LLM_BASE_URL", "http://localhost:8080/v1")
    LLM_MODEL: str    = os.getenv("LLM_MODEL", "qwen3.5")
    LLM_TIMEOUT: int  = int(os.getenv("LLM_TIMEOUT", 120))

    # ── Code execution (Piston) ───────────────────────────────────────────
    MAX_EXECUTION_TIMEOUT: int = int(os.getenv("MAX_EXECUTION_TIMEOUT", 5))
    PISTON_URL: str            = os.getenv("PISTON_URL", "http://localhost:2000/api/v2/execute")
    PISTON_TIMEOUT: int        = int(os.getenv("PISTON_TIMEOUT", 10))

    # ── Email / SMTP ──────────────────────────────────────────────────────
    # Used only for password reset emails. TLS vs STARTTLS is inferred
    # from the port: 465 → TLS, 587 → STARTTLS (see email_service.py).
    SMTP_HOST:     str = os.getenv("SMTP_HOST",     "localhost")
    SMTP_PORT:     int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER:     str = os.getenv("SMTP_USER",     "")
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM:     str = os.getenv("SMTP_FROM",     "noreply@codelabx.local")
    FRONTEND_URL:  str = os.getenv("FRONTEND_URL",  "http://localhost:5173")

    # ── CORS ──────────────────────────────────────────────────────────────
    # Comma-separated list parsed at startup. Update CORS_ORIGINS in .env
    # for production — never leave localhost origins enabled there.
    CORS_ORIGINS: list[str] = [
        o.strip()
        for o in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000",
        ).split(",")
        if o.strip()
    ]

    def __init__(self) -> None:
        # SECRET_KEY is required — fail fast at startup rather than silently
        # using an empty string, which would sign tokens with no real secret.
        secret = os.getenv("SECRET_KEY", "")
        if not secret:
            raise ValueError("SECRET_KEY must be set in .env")
        self.SECRET_KEY: str = secret


settings = Settings()
