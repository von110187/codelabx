import { useState, useEffect, useRef, useCallback } from 'react';
import { useTutorials } from '../hooks/useTutorials';
import { useAiSuggestions } from '../hooks/useAiSuggestions';
import { fetchTutorial, fetchTutorialSlugs } from '../api/tutorialsApi';
import { renderMarkdown } from '../../../shared/utils';

// ── Styles ────────────────────────────────────────────────────────────────

const S = {
  overlay: {
    position: 'fixed', inset: 0, zIndex: 1000,
    background: 'rgba(0,0,0,0.55)',
    display: 'flex', alignItems: 'stretch',
    animation: 'fadeIn 0.15s ease',
  },
  drawer: {
    display: 'flex', flexDirection: 'column',
    width: '100%', maxWidth: 1100,
    margin: '0 auto',
    background: 'var(--bg)',
    boxShadow: '0 0 40px rgba(0,0,0,0.4)',
    overflow: 'hidden',
  },
  header: {
    height: 48, flexShrink: 0,
    display: 'flex', alignItems: 'center',
    padding: '0 20px', gap: 12,
    background: 'var(--surface)',
    borderBottom: '1px solid var(--border)',
  },
  headerTitle: {
    fontSize: 14, fontWeight: 700, color: 'var(--text)',
    flex: 1,
  },
  closeBtn: {
    background: 'none', border: 'none',
    color: 'var(--text3)', cursor: 'pointer',
    padding: 4, borderRadius: 4, lineHeight: 0,
  },
  body: {
    display: 'flex', flex: 1, overflow: 'hidden',
  },
  // Left sidebar
  sidebar: {
    width: 260, flexShrink: 0,
    borderRight: '1px solid var(--border)',
    display: 'flex', flexDirection: 'column',
    background: 'var(--surface)',
    overflowY: 'auto',
  },
  searchWrap: {
    padding: '12px 14px',
    borderBottom: '1px solid var(--border)',
    flexShrink: 0,
  },
  searchInput: {
    width: '100%', boxSizing: 'border-box',
    background: 'var(--bg)', border: '1px solid var(--border2)',
    borderRadius: 6, padding: '6px 10px',
    fontSize: 12, color: 'var(--text)',
    outline: 'none',
  },
  suggestedSection: {
    padding: '10px 14px 6px',
    borderBottom: '1px solid var(--border)',
  },
  sectionLabel: {
    fontSize: 10, fontWeight: 700, letterSpacing: '0.07em',
    textTransform: 'uppercase', color: 'var(--text3)',
    marginBottom: 6, display: 'block',
  },
  categorySection: {
    padding: '10px 14px 6px',
  },
  tutorialBtn: {
    display: 'block', width: '100%', textAlign: 'left',
    background: 'none', border: 'none', cursor: 'pointer',
    padding: '6px 8px', borderRadius: 5,
    fontSize: 13, color: 'var(--text2)',
    marginBottom: 2,
    transition: 'background 0.1s, color 0.1s',
  },
  tutorialBtnActive: {
    background: 'var(--accent)',
    color: '#fff',
  },
  tutorialSummary: {
    fontSize: 11, color: 'var(--text3)',
    marginTop: 1, display: 'block',
  },
  // Right content
  content: {
    flex: 1, overflowY: 'auto',
    padding: '32px 40px',
  },
  placeholder: {
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center',
    height: '100%', gap: 12,
    color: 'var(--text3)', fontSize: 14,
    textAlign: 'center',
  },
  loadingDot: {
    width: 8, height: 8, borderRadius: '50%',
    background: 'var(--accent)', display: 'inline-block',
    margin: '0 3px', animation: 'pulse 1.2s infinite',
  },
};

// ── Content renderer ──────────────────────────────────────────────────────

function TutorialContent({ slug }) {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);
  const contentRef = useRef(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setLoading(true);
    setData(null);
    setError(null);

    fetchTutorial(slug)
      .then(d => { if (!cancelled) setData(d); })
      .catch(e => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [slug]);

  useEffect(() => {
    if (data?.content && contentRef.current) {
      contentRef.current.innerHTML = renderMarkdown(data.content);
    }
  }, [data]);

  if (loading) return (
    <div style={S.placeholder}>
      <span>Loading<span style={S.loadingDot} />
      </span>
    </div>
  );
  if (error) return <div style={S.placeholder}>Failed to load tutorial.</div>;
  if (!data) return null;

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6, color: 'var(--text)' }}>
        {data.title}
      </h1>
      <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 28 }}>
        {data.language}{data.summary ? ` · ${data.summary}` : ''}
      </p>
      <div ref={contentRef} className="md-content" />
    </div>
  );
}

// ── Main modal ────────────────────────────────────────────────────────────

export default function TutorialModal({ onClose, getCode, initialSlug }) {
  const { tutorials, grouped, loading: listLoading } = useTutorials();
  const [search,       setSearch]       = useState('');
  const [selectedSlug, setSelectedSlug] = useState(initialSlug || null);

  // AI suggestions — non-blocking
  const [slugTitles, setSlugTitles] = useState([]);
  useEffect(() => {
    fetchTutorialSlugs().then(setSlugTitles).catch(() => {});
  }, []);

  const code = getCode?.() || '';
  const { suggestions, loading: aiLoading } = useAiSuggestions(code, slugTitles);

  // ESC to close
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  // If initialSlug provided, select it straight away
  useEffect(() => {
    if (initialSlug) setSelectedSlug(initialSlug);
  }, [initialSlug]);

  const filteredTutorials = search.trim()
    ? tutorials.filter(t =>
        t.title.toLowerCase().includes(search.toLowerCase()) ||
        t.language.toLowerCase().includes(search.toLowerCase()) ||
        t.summary.toLowerCase().includes(search.toLowerCase())
      )
    : null; // null = show grouped view

  const suggestedItems = suggestions
    .map(slug => tutorials.find(t => t.slug === slug))
    .filter(Boolean);

  return (
    <div style={S.overlay} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={S.drawer}>
        {/* Header */}
        <div style={S.header}>
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24"
            stroke="var(--accent)" strokeWidth="2" style={{ flexShrink: 0 }}>
            <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          <span style={S.headerTitle}>Tutorials</span>
          <button style={S.closeBtn} onClick={onClose} title="Close (Esc)">
            <svg width="18" height="18" fill="none" viewBox="0 0 24 24"
              stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div style={S.body}>
          {/* Left sidebar */}
          <div style={S.sidebar}>
            <div style={S.searchWrap}>
              <input
                style={S.searchInput}
                placeholder="Search tutorials…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            {listLoading && (
              <div style={{ padding: 20, fontSize: 12, color: 'var(--text3)' }}>
                Loading tutorials…
              </div>
            )}

            {/* AI Suggested section */}
            {!search && (aiLoading || code.trim()) && (
              <div style={S.suggestedSection}>
                <span style={S.sectionLabel}>
                  {aiLoading ? '✦ Analysing your code…' : '✦ Suggested for you'}
                </span>
                {!aiLoading && suggestedItems.length === 0 && (
                  <div style={{ fontSize: 12, color: 'var(--text3)', padding: '2px 8px' }}>
                    No matching tutorials found for your code.
                  </div>
                )}
                {suggestedItems.map(t => (
                  <TutorialItem
                    key={t.slug} tutorial={t}
                    active={selectedSlug === t.slug}
                    onClick={() => setSelectedSlug(t.slug)}
                  />
                ))}
              </div>
            )}

            {/* Filtered search results */}
            {search && filteredTutorials && (
              <div style={S.categorySection}>
                <span style={S.sectionLabel}>Results</span>
                {filteredTutorials.length === 0 && (
                  <div style={{ fontSize: 12, color: 'var(--text3)' }}>No tutorials found.</div>
                )}
                {filteredTutorials.map(t => (
                  <TutorialItem
                    key={t.slug} tutorial={t}
                    active={selectedSlug === t.slug}
                    onClick={() => setSelectedSlug(t.slug)}
                  />
                ))}
              </div>
            )}

            {/* Grouped by category */}
            {!search && Object.entries(grouped).map(([category, items]) => (
              <div key={category} style={S.categorySection}>
                <span style={S.sectionLabel}>{category}</span>
                {items.map(t => (
                  <TutorialItem
                    key={t.slug} tutorial={t}
                    active={selectedSlug === t.slug}
                    onClick={() => setSelectedSlug(t.slug)}
                  />
                ))}
              </div>
            ))}
          </div>

          {/* Right content */}
          <div style={S.content}>
            {!selectedSlug ? (
              <div style={S.placeholder}>
                <svg width="40" height="40" fill="none" viewBox="0 0 24 24"
                  stroke="var(--border2)" strokeWidth="1.5">
                  <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                <span>Select a tutorial to start reading</span>
              </div>
            ) : (
              <TutorialContent slug={selectedSlug} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function TutorialItem({ tutorial, active, onClick }) {
  return (
    <button
      style={{
        ...S.tutorialBtn,
        ...(active ? S.tutorialBtnActive : {}),
      }}
      onClick={onClick}
    >
      {tutorial.title}
    </button>
  );
}