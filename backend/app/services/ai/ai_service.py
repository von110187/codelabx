"""
AI Service — all LLM communication lives here.

Public functions:
  review_code(code, skip_title)           → dict   structured review result
  suggest(question, code, history, ...)   → str    chat reply
"""
from __future__ import annotations
import httpx
import json
import re
from app.core.config import settings

from app.services.ai.prompts import REVIEW_SYSTEM as _REVIEW_SYSTEM
from app.services.ai.prompts import REVIEW_SYSTEM_NO_TITLE as _REVIEW_SYSTEM_NO_TITLE
from app.services.ai.prompts import SUGGEST_SYSTEM as _SUGGEST_SYSTEM


# ── JSON parsing helpers ──────────────────────────────────────────────────
# LLMs occasionally wrap their JSON in markdown fences, include control
# characters inside strings, or produce slightly malformed output. The
# three-stage pipeline below handles the most common failure modes without
# a full JSON repair library.

def _extract_json_block(text: str) -> str:
    """Find and return the first complete JSON object in text, stripping
    any surrounding markdown fences or prose."""
    text  = text.strip()
    start = text.find("{")
    if start == -1:
        return text

    depth, in_str, escaped = 0, False, False
    for i in range(start, len(text)):
        ch = text[i]
        if escaped:
            escaped = False; continue
        if ch == "\\" and in_str:
            escaped = True; continue
        if ch == '"':
            in_str = not in_str; continue
        if in_str:
            continue
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return text[start: i + 1]
    return text[start:]


def _repair_json_strings(text: str) -> str:
    """Escape unescaped control characters inside JSON string values.
    LLMs sometimes emit literal newlines/tabs inside strings, which makes
    the output invalid JSON even though the structure is otherwise correct.
    """
    result, in_str, escaped = [], False, False
    for ch in text:
        if escaped:
            result.append(ch); escaped = False; continue
        if ch == "\\" and in_str:
            result.append(ch); escaped = True; continue
        if ch == '"':
            in_str = not in_str; result.append(ch); continue
        if in_str:
            if   ch == "\n":      result.append("\\n")
            elif ch == "\r":      result.append("\\r")
            elif ch == "\t":      result.append("\\t")
            elif ord(ch) < 0x20: result.append(f"\\u{ord(ch):04x}")
            else:                 result.append(ch)
        else:
            result.append(ch)
    return "".join(result)


def _extract_string_field(text: str, key: str) -> str | None:
    """Extract the value of a single JSON string field by regex.
    Used as a last-resort fallback when the overall JSON can't be parsed."""
    m = re.search(rf'"{re.escape(key)}"\s*:\s*"', text)
    if not m:
        return None
    pos, result = m.end(), []
    while pos < len(text):
        ch = text[pos]
        if ch == "\\":
            if pos + 1 < len(text):
                nxt  = text[pos + 1]
                map_ = {'"': '"', "\\": "\\", "n": "\n", "r": "\r", "t": "\t"}
                result.append(map_.get(nxt, ch)); pos += 2; continue
            break
        elif ch == '"':
            return "".join(result)
        elif ch in ("\n", "\r"):
            result.append("\n"); pos += 1; continue
        else:
            result.append(ch)
        pos += 1
    return None


def _extract_fields_regex(text: str) -> dict:
    """Last-resort field extraction when even repaired JSON can't be parsed.
    Pulls individual string fields and change objects from the raw LLM text."""
    result = {}
    for key in ("language", "title", "summary", "refactored_code"):
        val = _extract_string_field(text, key)
        if val is not None:
            result[key] = val

    # Extract individual change objects by looking for the "severity" discriminator
    changes = []
    for cm in re.finditer(r'\{[^{}]*"severity"\s*:\s*"[^"]*"[^{}]*\}', text, re.DOTALL):
        try:
            changes.append(json.loads(_repair_json_strings(cm.group(0))))
        except Exception:
            pass

    result.setdefault("language", "Unknown")
    result.setdefault("title", "")
    result.setdefault("summary", "Review completed.")
    result.setdefault("refactored_code", "")
    result["changes"] = changes
    return result


def _safe_json_loads(text: str) -> dict:
    """Three-stage JSON parse: strict → repaired → field-level regex fallback."""
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    try:
        return json.loads(_repair_json_strings(text))
    except json.JSONDecodeError:
        pass
    return _extract_fields_regex(text)


# ── Public API ────────────────────────────────────────────────────────────

async def review_code(code: str, skip_title: bool = False) -> dict:
    """Send code to the LLM for review and return a structured dict.
    Uses a title-free prompt variant when regenerating an existing review
    to avoid replacing a user-edited title."""
    system = _REVIEW_SYSTEM_NO_TITLE if skip_title else _REVIEW_SYSTEM
    async with httpx.AsyncClient(timeout=settings.LLM_TIMEOUT) as client:
        response = await client.post(
            f"{settings.LLM_BASE_URL}/chat/completions",
            json={
                "model": settings.LLM_MODEL,
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user",   "content": f"Review this code:\n\n{code}"},
                ],
                "temperature": 0.3,   # low temperature for consistent structured output
                "max_tokens":  65536,
            }
        )
        response.raise_for_status()
        raw     = response.json()["choices"][0]["message"]["content"]
        content = _extract_json_block(raw)
        return _safe_json_loads(content)


async def suggest(
    question: str,
    code: str | None,
    history: list[dict],
    tutorial_slugs: list[dict] | None = None,
) -> str:
    """Send a chat question to the LLM and return the assistant's reply.

    The code in the editor is always included as context so the AI can
    reference specific lines even when the user doesn't quote them.
    Tutorial slugs are injected so the AI can link to relevant content
    using the [tutorial:slug] token format the frontend knows how to render.
    """
    code_context = (
        f"The student has shared this code:\n```\n{code}\n```\n"
        if code else
        "The student is asking a general coding question.\n"
    )

    if tutorial_slugs:
        tutorial_list    = "\n".join(f"- {t['title']} → slug: {t['slug']}" for t in tutorial_slugs)
        tutorial_context = (
            f"\nAVAILABLE TUTORIALS:\n{tutorial_list}\n\n"
            f"STRICT RULES for referencing tutorials:\n"
            f"1. Use ONLY this exact token format: [tutorial:slug] — replace 'slug' with the slug from the list above.\n"
            f"   CORRECT:   [tutorial:python-conditions-and-if-statements]\n"
            f"   INCORRECT: [python-conditions-and-if-statements], (python-conditions-and-if-statements), any markdown link\n"
            f"2. Do NOT create markdown hyperlinks like [text](url) for tutorials — use [tutorial:slug] only.\n"
            f"3. Only reference a tutorial when it genuinely helps answer the question.\n"
        )
    else:
        tutorial_context = ""

    system   = _SUGGEST_SYSTEM.format(code_context=code_context, tutorial_context=tutorial_context)
    messages = [{"role": "system", "content": system}]
    messages.extend(history)
    messages.append({"role": "user", "content": question})

    async with httpx.AsyncClient(timeout=settings.LLM_TIMEOUT) as client:
        response = await client.post(
            f"{settings.LLM_BASE_URL}/chat/completions",
            json={
                "model":       settings.LLM_MODEL,
                "messages":    messages,
                "temperature": 0.7,  # higher temperature for more conversational replies
                "max_tokens":  800,
            }
        )
        response.raise_for_status()
        return response.json()["choices"][0]["message"]["content"].strip()
