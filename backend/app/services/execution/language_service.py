"""
Language detection — regex heuristics first, Pygments as fallback.

The heuristic approach is intentionally lightweight: it scores each
language by how many of its characteristic patterns appear in the code,
then picks the highest scorer. Pygments fills in the gaps for less common
languages or ambiguous snippets.
"""
import re
from pygments.lexers import guess_lexer, TextLexer
from pygments.util import ClassNotFound

# Each entry is (language_name, [regex_patterns]).
# Patterns are checked with re.MULTILINE | re.IGNORECASE.
# The language with the most pattern matches wins.
_RULES = [
    ("python", [
        r'\bprint\s*\(', r'\bdef\s+\w+\s*\(', r'\bclass\s+\w+[\s:(]',
        r'\bimport\s+\w+', r'\bfrom\s+\w+\s+import\b', r"f[\"'].*\{",
        r'^\s*@\w+', r'\belif\b', r'\bNone\b|\bTrue\b|\bFalse\b',
    ]),
    ("typescript", [
        r':\s*(string|number|boolean|any|void|never|unknown|object)\b',
        r':\s*\w+\[\]',                     # type[] arrays, e.g. string[]
        r'\binterface\s+\w+',
        r'\btype\s+\w+\s*=',
        r'<[A-Z]\w*>',                      # generics, e.g. Array<T>
        r'\benum\s+\w+',
        r'\bas\s+(string|number|boolean|any|\w+)',  # type assertions
        r':\s*\([^)]*\)\s*=>',              # typed arrow params
        r'\bReadonly\b|\bPartial\b|\bRequired\b|\bRecord\b|\bPick\b|\bOmit\b',
    ]),
    ("javascript", [
        r'\bconsole\.(log|warn|error|info)\s*\(', r'\bconst\b|\blet\b|\bvar\b',
        r'=>\s*[\{\w]', r'\bfunction[\s*]+\w*\s*\(', r'\bdocument\.\w+',
        r'\bwindow\.\w+', r'===|!==', r'\brequire\s*\(', r'\bmodule\.exports\b',
        r'\balert\s*\(', r'\bfetch\s*\(', r'\bnew\s+Promise\s*\(',
        r'\.then\s*\(|\.catch\s*\(', r'\basync\s+function\b|\bawait\b',
    ]),
    ("php",  [r'<\?php', r'<\?php', r'<\?php', r'\$\w+\s*=', r'\becho\s+']),
    ("html", [
        r'<!DOCTYPE\s+html', r'<html[\s>]',
        r'<(div|span|p|a|body|head|script|style|link|meta)[\s>/]',
    ]),
    ("css",  [r'[\w\-]+\s*:\s*[\w\-#(]+.*;', r'^\s*\.[a-zA-Z][\w-]*\s*\{',
              r'@media\b|@keyframes\b|@import\b']),
    ("java", [r'\bSystem\.out\.print', r'\bpublic\s+(static\s+)?class\b',
              r'\bpublic\s+static\s+void\s+main\b', r'import\s+java\.']),
    ("cpp",  [r'#include\s*[<"]', r'\bstd::\w+', r'\bcout\s*<<',
              r'\bint\s+main\s*\(', r'\bprintf\s*\(']),
    ("csharp", [r'\bConsole\.Write(Line)?\s*\(', r'\busing\s+System\b',
                r'\bnamespace\s+\w+']),
    ("go",   [r'\bfmt\.(Print|Println|Sprintf)\s*\(', r'\bfunc\s+\w+\s*\(',
              r':=', r'\bpackage\s+main\b']),
    ("rust", [r'\bfn\s+main\s*\(\)', r'\blet\s+mut\b', r'println!\s*\(',
              r'\buse\s+std::']),
    ("kotlin", [
        r'\bfun\s+\w+\s*\(', r'\bval\s+\w+', r'\bvar\s+\w+\s*:',
        r'\bprintln\s*\(', r'\bdata\s+class\b', r':\s*\w+\s*\(',
    ]),
    ("swift", [
        r'\bfunc\s+\w+\s*\(', r'\bvar\s+\w+\s*:', r'\blet\s+\w+\s*:',
        r'\bprint\s*\(', r'\bimport\s+Foundation\b', r'\bguard\b.*\belse\b',
        r'String\(', r'\bstruct\s+\w+', r'\bprotocol\s+\w+',
    ]),
    ("ruby", [r'\bputs\s+', r'\bend\b', r'\.each\s*\{', r'^\s*def\s+\w+']),
    ("sql",  [r'\bSELECT\b.*\bFROM\b', r'\bINSERT\s+INTO\b',
              r'\bUPDATE\b.*\bSET\b', r'\bCREATE\s+TABLE\b']),
    ("bash", [r'^#!/bin/(bash|sh)', r'\becho\s+"', r'\$\(\s*\w+']),
]


def detect_language(code: str) -> str:
    """Return the most likely language for the given code snippet.

    Strategy:
      1. Score each language by counting how many of its regex patterns match.
      2. Return the highest-scoring language if any pattern matched.
      3. Fall back to Pygments' statistical lexer for less common languages.
      4. Return 'plaintext' if nothing matches.
    """
    if not code or not code.strip():
        return "plaintext"

    scores: dict[str, int] = {}
    for lang, patterns in _RULES:
        for pat in patterns:
            if re.search(pat, code, re.MULTILINE | re.IGNORECASE):
                scores[lang] = scores.get(lang, 0) + 1

    if scores:
        best = max(scores, key=lambda k: scores[k])
        if scores[best] >= 1:
            return best

    # Pygments fallback — handles languages not in _RULES
    try:
        lexer = guess_lexer(code)
        if not isinstance(lexer, TextLexer):
            return lexer.name.lower()
    except ClassNotFound:
        pass

    return "plaintext"
