from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.database import get_db, init_db
from app.services.auth.auth_service import get_current_user
from app.services.review import review_service
from app.api import auth, review, suggest, execute, admin, user, tutorials
import app.models.tutorial  # noqa: F401 — ensure table is created by init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title=settings.APP_NAME, lifespan=lifespan, redirect_slashes=False)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(review.router)
app.include_router(suggest.router)
app.include_router(execute.router)
app.include_router(admin.router)
app.include_router(user.router)
app.include_router(tutorials.router)


# ── Initial page data (React SPA bootstrap) ───────────────────────────────

_TOAST_MESSAGES = {
    "registered":     "Welcome! Your account was created successfully. 🎉",
    "password_reset": "Password reset successfully. Please sign in.",
}


@app.get("/api/page-data")
async def page_data_json(
    request: Request,
    db:      Session = Depends(get_db),
    toast:   str     = None,
):
    """JSON endpoint: initial page data for the React frontend."""
    user = get_current_user(request, db)
    if not user:
        return JSONResponse({"error": "unauthorized"}, status_code=401)

    data        = review_service.list_reviews(db, user.id)
    reviews_raw = data["reviews"]

    reviews = []
    for r in reviews_raw:
        item = dict(r)
        if isinstance(item.get("created_at"), datetime):
            item["created_at"] = item["created_at"].isoformat()
        reviews.append(item)

    return {
        "user": {
            "id":       user.id,
            "username": user.username,
            "email":    user.email,
            "is_admin": user.is_admin,
        },
        "reviews":      reviews,
        "review":       None,
        "changes":      [],
        "chat_history": [],
        "readonly":     False,
        "toast":        _TOAST_MESSAGES.get(toast) if toast else None,
    }

# ── Static file serving (production build) ───────────────────────────────
# Only mount the dist/ directory when it actually exists (i.e. after
# `npm run build`).  During development the Vite dev server handles this.

_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"

if _DIST.exists():
    # Serve /assets/* and other static files from the build output
    app.mount("/assets", StaticFiles(directory=_DIST / "assets"), name="assets")

    # SPA catch-all: any path not matched by an API route returns index.html
    # so that React Router handles client-side navigation correctly.
    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa_fallback(full_path: str):
        return FileResponse(_DIST / "index.html")