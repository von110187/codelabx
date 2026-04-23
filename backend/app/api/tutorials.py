"""
Tutorials API
  Public:  GET /api/tutorials          list published (no content)
           GET /api/tutorials/slugs    slug+title list for AI context
           GET /api/tutorials/:slug    full tutorial with content
  Admin:   GET /api/tutorials/all      all including unpublished
           POST /api/tutorials         create
           PUT  /api/tutorials/:id     update
           DELETE /api/tutorials/:id  delete
"""
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.user import User
from app.repositories import tutorial_repository
from app.schemas.tutorial.tutorial_schema import TutorialCreate, TutorialUpdate
from app.services.auth.auth_service import require_admin, require_user

router = APIRouter(prefix="/api/tutorials", tags=["tutorials"])


def _serialize(t):
    return {
        "id":           t.id,
        "title":        t.title,
        "slug":         t.slug,
        "language":     t.language,
        "summary":      t.summary or "",
        "content":      t.content or "",
        "order_index":  t.order_index,
        "is_published": t.is_published,
        "created_at":   str(t.created_at),
        "updated_at":   str(t.updated_at),
    }


def _serialize_list_item(t):
    """No content field — keeps list responses light."""
    return {
        "id":           t.id,
        "title":        t.title,
        "slug":         t.slug,
        "language":     t.language,
        "summary":      t.summary or "",
        "order_index":  t.order_index,
        "is_published": t.is_published,
        "created_at":   str(t.created_at),
    }


# ── Public routes ─────────────────────────────────────────────────────────

@router.get("/slugs")
async def list_slug_titles(
    db:   Session = Depends(get_db),
    user: User    = Depends(require_user),
):
    """Minimal list used to build AI tutorial suggestion context."""
    return tutorial_repository.get_slug_title_list(db)


@router.get("")
async def list_tutorials(
    db:   Session = Depends(get_db),
    user: User    = Depends(require_user),
):
    """List all published tutorials (no content field)."""
    tutorials = tutorial_repository.get_all_published(db)
    return [_serialize_list_item(t) for t in tutorials]


@router.get("/slug/{slug}")
async def get_tutorial_by_slug(
    slug: str,
    db:   Session = Depends(get_db),
    user: User    = Depends(require_user),
):
    """Get a single published tutorial with full content."""
    tutorial = tutorial_repository.get_by_slug(db, slug)
    if not tutorial or not tutorial.is_published:
        raise HTTPException(status_code=404, detail="Tutorial not found")
    return _serialize(tutorial)


# ── Tutorial suggestion ───────────────────────────────────────────────────

@router.post("/suggest")
async def suggest_tutorials(
    request:    Request,
    body:       dict,
    db:         Session = Depends(get_db),
    user:       User    = Depends(require_user),
):
    """Given the user's current code, return up to 3 relevant tutorial slugs.
    Aborts the LLM call immediately if the client disconnects (e.g. panel closed).
    """
    import asyncio, httpx, json
    from app.core.config import settings

    code         = (body.get("code") or "").strip()
    slug_titles  = body.get("slug_titles") or []

    if not code or not slug_titles:
        return []

    tutorial_list = "\n".join(f"- {t['title']} ({t['slug']})" for t in slug_titles)

    prompt = (
        "You are a coding tutorial recommender.\n\n"
        f"The user has the following code in their editor:\n<code>\n{code[:1500]}\n</code>\n\n"
        f"Here is the list of available tutorials (title → slug):\n{tutorial_list}\n\n"
        "Return a JSON array of up to 3 slug strings for tutorials whose CONCEPT is directly used or demonstrated in the code above.\n"
        "Rules:\n"
        "1. A tutorial is relevant ONLY if the specific programming concept it teaches (e.g. conditionals, loops, exception handling) is actually present in the code. Language match alone is NOT enough.\n"
        "2. If the same concept exists in multiple languages, only include the tutorial matching the code's language.\n"
        "3. If no tutorial concept matches what the code is doing, return an empty array [].\n"
        "Return ONLY the JSON array, nothing else."
    )

    async def call_llm() -> list:
        try:
            async with httpx.AsyncClient(timeout=30) as client:
                response = await client.post(
                    f"{settings.LLM_BASE_URL}/chat/completions",
                    json={
                        "model":    settings.LLM_MODEL,
                        "messages": [{"role": "user", "content": prompt}],
                        "temperature": 0.2,
                        "max_tokens":  1024,
                    },
                )
                response.raise_for_status()
                message = response.json()["choices"][0]["message"]
                # Some reasoning models put the final answer in `reasoning_content`
                # and return an empty string for `content`. Only fall back to
                # `reasoning_content` when `content` is absent entirely (None/missing),
                # NOT when it is an empty string — an empty string means the model
                # deliberately returned nothing (e.g. no match found → content="[]"
                # is fine, but content="" with the answer buried in reasoning_content
                # should use reasoning_content as fallback only if content is truly None).
                llm_content = message.get("content")
                reasoning   = message.get("reasoning_content") or ""
                text = reasoning if llm_content is None else llm_content
                text = text.strip().replace("```json", "").replace("```", "").strip()
                if not text:
                    return []
                parsed = json.loads(text)
                if not isinstance(parsed, list):
                    return []
                valid = {t["slug"] for t in slug_titles}
                return [s for s in parsed if s in valid][:3]
        except Exception:
            return []

    async def watch_disconnect() -> list:
        # Poll until the client actually disconnects — is_disconnected() is a
        # one-shot bool check, not a blocking wait, so we loop with a small delay.
        import asyncio as _asyncio
        while not await request.is_disconnected():
            await _asyncio.sleep(0.5)
        return []

    # Race the LLM call against client disconnect — whichever finishes first wins.
    # If the panel is closed the fetch is aborted, is_disconnected() resolves,
    # and the pending LLM task is cancelled immediately.
    llm_task        = asyncio.ensure_future(call_llm())
    disconnect_task = asyncio.ensure_future(watch_disconnect())

    done, pending = await asyncio.wait(
        [llm_task, disconnect_task],
        return_when=asyncio.FIRST_COMPLETED,
    )

    for task in pending:
        task.cancel()

    result = done.pop().result()
    return result if isinstance(result, list) else []


# ── Admin routes ──────────────────────────────────────────────────────────

@router.get("/all")
async def admin_list_all(
    db:    Session = Depends(get_db),
    admin: User    = Depends(require_admin),
):
    """Admin: list all tutorials including unpublished."""
    tutorials = tutorial_repository.get_all(db)
    return [_serialize(t) for t in tutorials]


@router.post("")
async def admin_create_tutorial(
    body:  TutorialCreate,
    db:    Session = Depends(get_db),
    admin: User    = Depends(require_admin),
):
    if tutorial_repository.slug_exists(db, body.slug):
        raise HTTPException(status_code=400, detail="Slug already exists")
    tutorial = tutorial_repository.create_tutorial(db, **body.model_dump())
    return _serialize(tutorial)


@router.put("/{tutorial_id}")
async def admin_update_tutorial(
    tutorial_id: int,
    body:        TutorialUpdate,
    db:          Session = Depends(get_db),
    admin:       User    = Depends(require_admin),
):
    tutorial = tutorial_repository.get_by_id(db, tutorial_id)
    if not tutorial:
        raise HTTPException(status_code=404, detail="Tutorial not found")

    if body.slug and tutorial_repository.slug_exists(db, body.slug, exclude_id=tutorial_id):
        raise HTTPException(status_code=400, detail="Slug already exists")

    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    tutorial = tutorial_repository.update_tutorial(db, tutorial, **updates)
    return _serialize(tutorial)


@router.delete("/{tutorial_id}")
async def admin_delete_tutorial(
    tutorial_id: int,
    db:          Session = Depends(get_db),
    admin:       User    = Depends(require_admin),
):
    tutorial = tutorial_repository.get_by_id(db, tutorial_id)
    if not tutorial:
        raise HTTPException(status_code=404, detail="Tutorial not found")
    tutorial_repository.delete_tutorial(db, tutorial)
    return {"deleted": True}