import { useEffect, useRef } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import {
  EditorView, keymap, lineNumbers, highlightActiveLine,
  drawSelection, dropCursor, rectangularSelection,
  highlightActiveLineGutter, placeholder
} from '@codemirror/view';
import {
  defaultKeymap, history, historyKeymap, indentWithTab
} from '@codemirror/commands';
import {
  closeBrackets, closeBracketsKeymap, autocompletion, completionKeymap
} from '@codemirror/autocomplete';
import {
  indentOnInput, bracketMatching, foldGutter,
  syntaxHighlighting, defaultHighlightStyle
} from '@codemirror/language';
import { oneDark } from '@codemirror/theme-one-dark';

// Module-level cache so each language extension is only imported once
// across all editor instances, regardless of how many times the language
// selector changes.
const langCache = {};

async function getLangExtension(lang) {
  if (langCache[lang]) return langCache[lang];

  let ext = [];
  try {
    switch (lang) {
      case 'python':     { const m = await import('@codemirror/lang-python');     ext = m.python();     break; }
      case 'javascript': { const m = await import('@codemirror/lang-javascript'); ext = m.javascript(); break; }
      // TypeScript reuses the JavaScript extension with the typescript flag enabled
      case 'typescript': { const m = await import('@codemirror/lang-javascript'); ext = m.javascript({ typescript: true }); break; }
      case 'html':       { const m = await import('@codemirror/lang-html');       ext = m.html();       break; }
      case 'css':        { const m = await import('@codemirror/lang-css');        ext = m.css();        break; }
      case 'java':       { const m = await import('@codemirror/lang-java');       ext = m.java();       break; }
      case 'rust':       { const m = await import('@codemirror/lang-rust');       ext = m.rust();       break; }
      // C and C++ share the same extension
      case 'cpp':
      case 'c':          { const m = await import('@codemirror/lang-cpp');        ext = m.cpp();        break; }
      case 'sql':        { const m = await import('@codemirror/lang-sql');        ext = m.sql();        break; }
      case 'json':       { const m = await import('@codemirror/lang-json');       ext = m.json();       break; }
      case 'xml':        { const m = await import('@codemirror/lang-xml');        ext = m.xml();        break; }
      case 'markdown':   { const m = await import('@codemirror/lang-markdown');   ext = m.markdown();   break; }
      case 'php':        { const m = await import('@codemirror/lang-php');        ext = m.php();        break; }
      // The following languages use CodeMirror's legacy StreamLanguage adapter
      // because they don't have dedicated first-party @codemirror/lang-* packages.
      case 'go':     { const { StreamLanguage } = await import('@codemirror/language'); const { go }     = await import('@codemirror/legacy-modes/mode/go');    ext = StreamLanguage.define(go);     break; }
      case 'ruby':   { const { StreamLanguage } = await import('@codemirror/language'); const { ruby }   = await import('@codemirror/legacy-modes/mode/ruby');  ext = StreamLanguage.define(ruby);   break; }
      case 'bash':   { const { StreamLanguage } = await import('@codemirror/language'); const { shell }  = await import('@codemirror/legacy-modes/mode/shell'); ext = StreamLanguage.define(shell);  break; }
      case 'yaml':   { const { StreamLanguage } = await import('@codemirror/language'); const { yaml }   = await import('@codemirror/legacy-modes/mode/yaml');  ext = StreamLanguage.define(yaml);   break; }
      case 'csharp': { const { StreamLanguage } = await import('@codemirror/language'); const { csharp } = await import('@codemirror/legacy-modes/mode/clike'); ext = StreamLanguage.define(csharp); break; }
      case 'kotlin': { const { StreamLanguage } = await import('@codemirror/language'); const { kotlin } = await import('@codemirror/legacy-modes/mode/clike'); ext = StreamLanguage.define(kotlin); break; }
      case 'swift':  { const { StreamLanguage } = await import('@codemirror/language'); const { swift }  = await import('@codemirror/legacy-modes/mode/swift'); ext = StreamLanguage.define(swift);  break; }
      default: ext = []; break;
    }
  } catch (_) { ext = []; }

  langCache[lang] = ext;
  return ext;
}


/**
 * Lightweight language sniffer used for auto-detection in the editor.
 * Returns a CodeMirror language key, or null if the snippet is too
 * ambiguous to call. Intentionally simpler than the backend's
 * language_service — it only needs to pick a highlighting mode, not
 * produce a definitive language name for storage.
 */
export function sniffLang(code) {
  if (!code || !code.trim()) return null;
  const t = code;
  if (/<!DOCTYPE\s+html|<html[\s>]/i.test(t) || /<(div|body|head|script)[^>]*>/i.test(t)) return 'html';
  if (/\bfun\s+\w+\s*\(|\bval\s+\w+|\bprintln\s*\(|\bdata\s+class\b/.test(t))             return 'kotlin';
  if (/\bfunc\s+\w+\s*\(|\bvar\s+\w+\s*:|\blet\s+\w+\s*:|\bimport\s+Foundation\b|\bguard\b/.test(t)) return 'swift';
  if (/<\?php|\becho\s+|\$\w+\s*=/.test(t))                                                return 'php';
  if (/^\s*SELECT\b.*\bFROM\b|INSERT\s+INTO\b|CREATE\s+TABLE\b/im.test(t))                 return 'sql';
  if (/#include\s*[<"]|\bstd::\w+|\bcout\s*<<|\bint\s+main\s*\(/.test(t))                 return 'cpp';
  if (/\bSystem\.out\.print|\bpublic\s+(static\s+)?class\b|import\s+java\./.test(t))       return 'java';
  if (/\bConsole\.Write(Line)?\s*\(|\busing\s+System\b|\bnamespace\s+\w+/.test(t))         return 'csharp';
  if (/\bfmt\.(Print|Println)\s*\(|\bpackage\s+main\b|:=/.test(t))                        return 'go';
  if (/\bfn\s+main\s*\(\)|\blet\s+mut\b|println!\s*\(/.test(t))                           return 'rust';
  if (/\bputs\s+|\bend\b.*\n|\.each\s*\{/.test(t))                                        return 'ruby';
  if (/^#!/im.test(t) && /\becho\s+"|\$\(|[ \t]+-[a-z]/.test(t))                          return 'bash';
  if (/:\s*(string|number|boolean|any|void)\b|\binterface\s+\w+|\btype\s+\w+\s*=/.test(t)) return 'typescript';
  if (/\bconsole\.(log|warn|error)\s*\(|\bconst\b|\blet\b|=>|===|document\./.test(t))     return 'javascript';
  if (/\bprint\s*\(|\bdef\s+\w+\s*\(|\bimport\s+\w+|\belif\b|\bNone\b/.test(t))          return 'python';
  if (/^\s*[\w-]+\s*:\s*[\w#-]+.*;/m.test(t) || /@media\b|@keyframes\b/.test(t))          return 'css';
  return null;
}


/**
 * Controlled CodeMirror 6 hook.
 *
 * Syncs the editor content with the `value` prop (controlled input pattern),
 * fires `onChange` on user edits, and swaps the language extension when
 * the `language` prop changes. In 'auto' mode, language detection runs
 * 600ms after the user stops typing to avoid thrashing on every keystroke.
 */
export function useCodeMirror({ containerRef, value = '', onChange, readOnly = false, language = 'auto' }) {
  const viewRef          = useRef(null);
  const autoDetectTimer  = useRef(null);
  const lastAutoLang     = useRef(null);
  const currentLangRef   = useRef(language);

  // Keep onChange in a ref so the updateListener closure never goes stale.
  // Without this, onChange captured at mount would always be the initial
  // function reference even after the parent re-renders with a new one.
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  // Each hook instance gets its own Compartment so language changes on one
  // editor don't affect any other editor on the page.
  const langComp = useRef(new Compartment()).current;

  // Tracks the last value the editor emitted to avoid feeding our own
  // output back as an external update (round-trip echo suppression).
  // Storing the full string (not a boolean) means an external setCode()
  // with a *different* value always gets dispatched, even if it arrives
  // in the same render cycle as a user keystroke.
  const lastEmittedRef = useRef(value);

  // ── Initialise editor (runs once per mount) ───────────────────────────
  useEffect(() => {
    if (!containerRef.current) return;

    const view = new EditorView({
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(), highlightActiveLineGutter(), history(),
          drawSelection(), dropCursor(), rectangularSelection(),
          indentOnInput(), bracketMatching(), closeBrackets(),
          autocompletion(), foldGutter(),
          syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
          highlightActiveLine(),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...completionKeymap, indentWithTab]),
          langComp.of([]),
          oneDark,
          placeholder('Paste or type your code here…'),
          EditorView.theme({
            '&':                  { height: '100%', fontSize: '13px', fontFamily: 'var(--font-code)', background: 'var(--bg-base)' },
            '.cm-scroller':       { overflow: 'auto', lineHeight: '1.7' },
            '.cm-content':        { padding: '16px 4px' },
            '.cm-gutters':        { background: 'var(--bg-panel)', borderRight: '1px solid var(--border)', color: 'var(--text-muted)' },
            '.cm-activeLineGutter': { background: 'var(--bg-elevated)' },
            '.cm-placeholder':    { color: 'var(--text-muted)', fontStyle: 'italic' },
          }),
          EditorView.editable.of(!readOnly),
          EditorState.readOnly.of(readOnly),
          // Disable Grammarly and spellcheck inside the editor to avoid
          // spurious decorations on code tokens.
          EditorView.contentAttributes.of({ 'data-gramm': 'false', spellcheck: 'false' }),
          EditorView.updateListener.of(update => {
            if (!update.docChanged) return;
            const code = update.state.doc.toString();
            lastEmittedRef.current = code;
            if (onChangeRef.current) onChangeRef.current(code);
            // Debounce auto-detection so it only fires after the user pauses
            if (currentLangRef.current === 'auto') {
              clearTimeout(autoDetectTimer.current);
              autoDetectTimer.current = setTimeout(() => applyAutoDetect(view), 600);
            }
          }),
        ],
      }),
      parent: containerRef.current,
    });

    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef]);

  // ── Sync external value changes into the editor ───────────────────────
  // Skip the update only when this exact string was just emitted by the
  // editor itself — that's the round-trip echo. Any other external value
  // (e.g. loading a different review) should always be applied.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (value === lastEmittedRef.current) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    }
  }, [value]);

  // ── Sync language prop changes ────────────────────────────────────────
  useEffect(() => {
    currentLangRef.current = language;
    const view = viewRef.current;
    if (!view) return;
    if (language === 'auto') {
      lastAutoLang.current = null;
      applyAutoDetect(view);
      return;
    }
    getLangExtension(language).then(ext => {
      view.dispatch({ effects: langComp.reconfigure(ext) });
    });
  }, [language]);

  async function applyAutoDetect(view) {
    if (currentLangRef.current !== 'auto' || !view) return;
    const code = view.state.doc.toString();
    const lang = sniffLang(code);
    // Skip if detection is inconclusive or the language hasn't changed
    if (!lang || lang === lastAutoLang.current) return;
    lastAutoLang.current = lang;
    const ext = await getLangExtension(lang);
    view.dispatch({ effects: langComp.reconfigure(ext) });
  }
}
