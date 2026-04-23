// ── HTML escaping ─────────────────────────────────────────────────────────

export function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Date formatting ───────────────────────────────────────────────────────

export function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

// ── Markdown rendering ────────────────────────────────────────────────────
// window.marked is loaded via a CDN script tag in index.html.
// Falls back to escaped plain text if marked hasn't loaded yet.

export function renderMarkdown(text) {
  if (typeof window.marked === 'undefined') return escHtml(text);
  try { return window.marked.parse(text); }
  catch (_) { return escHtml(text); }
}

// ── Language metadata ─────────────────────────────────────────────────────

// Human-readable display labels for the language selector.
export const LANG_LABELS = {
  python: 'Python', javascript: 'JavaScript', typescript: 'TypeScript',
  html: 'HTML', css: 'CSS', java: 'Java', go: 'Go', rust: 'Rust',
  cpp: 'C++', c: 'C', csharp: 'C#', php: 'PHP', ruby: 'Ruby',
  kotlin: 'Kotlin', swift: 'Swift', bash: 'Bash',
  auto: 'Auto-detect',
};

// Languages that are rendered as live browser previews instead of being
// sent to the Piston execution service.
export const BROWSER_LANGS = new Set(['html', 'javascript', 'css']);

// ── Browser preview wrapper ───────────────────────────────────────────────
// Wraps raw code in a minimal HTML document so it can be rendered in the
// output panel's sandboxed iframe.

export function wrapForBrowser(code, lang) {
  if (lang === 'html') return code;

  if (lang === 'css') {
    return `<!DOCTYPE html><html><head><style>${code}</style></head><body><p style="font:13px sans-serif;padding:10px;color:#555">CSS preview</p></body></html>`;
  }

  // For JavaScript, patch console.log to write into a visible <pre> element
  // so output is visible in the iframe rather than going to the browser console.
  const consoleShim = '(function(){var out=document.getElementById("_out");var _l=console.log.bind(console);console.log=function(){var a=Array.from(arguments).map(function(x){return typeof x==="object"?JSON.stringify(x,null,2):String(x);});out.textContent+=a.join(" ")+"\\n";_l.apply(console,arguments);};})();';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><pre id="_out" style="font:13px/1.6 monospace;padding:10px;margin:0;white-space:pre-wrap"></pre><script>${consoleShim}<\/script><script>${code}<\/script></body></html>`;
}

// ── Review normalisation ──────────────────────────────────────────────────
// Converts a raw API review payload into the consistent shape the UI expects.
// Handles both submit responses (which include changes at the top level) and
// page-data responses (which nest changes inside the review object).

export function normalizeReview(r, changes) {
  if (!r) return null;
  return {
    id:             r.id,
    title:          r.title || 'Untitled',
    summary:        r.summary || '',
    diff:           r.diff || '',
    refactored_code: r.refactored_code || '',
    changes:        changes || r.changes || [],
    language:       r.language || '',
  };
}

// ── Language value map ────────────────────────────────────────────────────
// Maps LLM-returned language names (and common aliases) to the internal
// keys used by the language selector and CodeMirror extension loader.

export const LANG_VALUE_MAP = {
  'python':'python', 'javascript':'javascript', 'typescript':'typescript',
  'html':'html', 'css':'css', 'java':'java', 'go':'go', 'rust':'rust',
  'c++':'cpp', 'cpp':'cpp', 'c':'c', 'c#':'csharp', 'csharp':'csharp',
  'php':'php', 'ruby':'ruby', 'kotlin':'kotlin', 'swift':'swift',
  'bash':'bash', 'shell':'bash',
};
