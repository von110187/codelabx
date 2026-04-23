import { LANG_LABELS, BROWSER_LANGS } from '../../../shared/utils';

const LANGUAGES = [
  { group: 'Web',     options: ['html', 'css', 'javascript', 'typescript'] },
  { group: 'Backend', options: ['python', 'java', 'go', 'rust', 'cpp', 'c', 'csharp', 'php', 'ruby', 'kotlin', 'swift', 'bash'] },
];

export default function Topbar({ language, onLangChange, onRun, onReview, loading, runLoading }) {
  const isBrowser = BROWSER_LANGS.has(language);

  return (
    <div className="topbar">
      <a href="/" className="logo">
        <span className="logo-icon">{'{/}'}</span>
        CodeLabX
      </a>

      <div className="topbar-spacer" />

      <select
        className="lang-select"
        value={language}
        onChange={(e) => onLangChange(e.target.value)}
      >
        <option value="auto">Auto-detect</option>
        {LANGUAGES.map(({ group, options }) => (
          <optgroup key={group} label={group}>
            {options.map(val => (
              <option key={val} value={val}>{LANG_LABELS[val]}</option>
            ))}
          </optgroup>
        ))}
      </select>

      <button className="btn btn-ghost" onClick={onRun} disabled={runLoading}>
        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <polygon points="5 3 19 12 5 21 5 3" />
        </svg>
        {isBrowser ? 'Preview' : 'Run'}
      </button>

      <button className="btn btn-primary" onClick={onReview} disabled={loading}>
        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        Review
      </button>
    </div>
  );
}
