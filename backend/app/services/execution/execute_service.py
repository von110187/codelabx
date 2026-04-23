"""
Execute Service — multi-language sandboxed code execution via the Piston API.
"""
from __future__ import annotations
import httpx
from app.core.config import settings
from app.services.execution.language_service import detect_language

# These languages are rendered as live previews in the browser iframe.
# The backend should never receive them — this guard exists as a safety net.
_BROWSER_ONLY = {"html", "css"}

# These formats are valid but not executable. Return a clear message rather
# than silently failing or sending them to Piston.
_NOT_RUNNABLE = {
    "sql":      "SQL execution requires a connected database — not supported here.",
    "json":     "JSON is a data format and cannot be executed.",
    "yaml":     "YAML is a data format and cannot be executed.",
    "xml":      "XML is a data format and cannot be executed.",
    "markdown": "Markdown is a markup format and cannot be executed.",
}

# Maps normalised language names to the identifiers Piston expects.
# Install each runtime on your self-hosted Piston instance with:
#   node cli/index.js ppman install <name>
LANG_MAP: dict[str, str] = {
    "python":     "python",
    "javascript": "javascript",
    "js":         "javascript",
    "typescript": "deno",    # Piston runs TypeScript via the Deno runtime
    "ts":         "deno",
    "cpp":        "c++",
    "c++":        "c++",
    "c":          "c",
    "java":       "java",
    "go":         "go",
    "rust":       "rust",
    "php":        "php",
    "ruby":       "ruby",
    "bash":       "bash",
    "shell":      "bash",
    "csharp":     "mono",    # Piston runs C# via Mono (not .NET SDK)
    "c#":         "mono",
    "kotlin":     "kotlin",
    "swift":      "swift",
}

# Piston requires the correct file extension so each runtime's parser
# can recognise the dialect. Java is particularly strict: the filename
# must match the public class name declared in the source.
_EXTENSIONS: dict[str, str] = {
    "python":     "code.py",
    "javascript": "code.js",
    "deno":       "code.ts",
    "c++":        "code.cpp",
    "c":          "code.c",
    "java":       "Main.java",
    "go":         "code.go",
    "rust":       "code.rs",
    "php":        "code.php",
    "ruby":       "code.rb",
    "bash":       "code.sh",
    "mono":       "code.cs",
    "kotlin":     "code.kt",
    "swift":      "code.swift",
}


def _filename(piston_lang: str) -> str:
    return _EXTENSIONS.get(piston_lang, "code")


def _ok(stdout: str, stderr: str, returncode: int) -> dict:
    return {"stdout": stdout, "stderr": stderr, "returncode": returncode, "error": None}


def _err(message: str) -> dict:
    return {"stdout": "", "stderr": "", "returncode": -1, "error": message}


async def run_code(code: str, language: str) -> dict:
    lang = language.lower().strip()

    if lang == "auto":
        lang = detect_language(code).lower()

    if lang in _BROWSER_ONLY:
        return _err(f"{lang.upper()} preview runs in the browser, not on the server.")

    if lang in _NOT_RUNNABLE:
        return _err(_NOT_RUNNABLE[lang])

    piston_lang = LANG_MAP.get(lang)
    if not piston_lang:
        return _err(f"Language '{lang}' is not supported.")

    try:
        async with httpx.AsyncClient(timeout=settings.PISTON_TIMEOUT) as client:
            response = await client.post(
                settings.PISTON_URL,
                json={
                    "language": piston_lang,
                    "version":  "*",
                    "files":    [{"name": _filename(piston_lang), "content": code}],
                },
            )
            response.raise_for_status()
            result = response.json()

    except httpx.TimeoutException:
        return _err("Execution timed out.")
    except httpx.HTTPStatusError as exc:
        return _err(f"Execution service error: HTTP {exc.response.status_code}.")
    except httpx.RequestError:
        return _err("Execution failed: could not reach the execution service.")
    except Exception as exc:
        return _err(f"Unexpected error: {exc}")

    # Piston wraps stdout/stderr/exit code inside a "run" key
    run = result.get("run", {})
    return _ok(
        stdout=run.get("stdout", ""),
        stderr=run.get("stderr", ""),
        returncode=run.get("code", -1),
    )
