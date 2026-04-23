import { useState, useMemo } from 'react';
import { useToast, ToastRenderer } from '../../../shared/hooks';
import { LANG_LABELS } from '../../../shared/utils';

const S = {
  wrap: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    overflow: 'hidden',
  },
  header: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '14px 20px',
    borderBottom: '1px solid var(--border)',
    gap: 12,
  },
  headerLeft: { display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  title: { fontSize: 13, fontWeight: 700, color: 'var(--text)', letterSpacing: '0.04em', textTransform: 'uppercase', whiteSpace: 'nowrap' },
  count: { fontSize: 12, color: 'var(--text3)', fontWeight: 400 },
  searchInput: {
    background: 'var(--surface2)',
    border: '1px solid var(--border2)',
    borderRadius: 6, color: 'var(--text)', fontFamily: 'inherit',
    fontSize: 12, padding: '5px 10px', outline: 'none',
    width: 200, transition: 'border-color 0.15s',
  },
  selectInput: {
    background: 'var(--surface2)',
    border: '1px solid var(--border2)',
    borderRadius: 6, color: 'var(--text)', fontFamily: 'inherit',
    fontSize: 12, padding: '5px 10px', outline: 'none',
    width: 130, cursor: 'pointer', transition: 'border-color 0.15s',
  },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: {
    padding: '10px 16px', textAlign: 'left', fontSize: 11,
    fontWeight: 700, color: 'var(--text3)', letterSpacing: '0.06em',
    textTransform: 'uppercase', background: 'var(--surface2)',
    borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap',
    userSelect: 'none',
  },
  td: {
    padding: '11px 16px', fontSize: 13, color: 'var(--text)',
    borderBottom: '1px solid var(--border)', verticalAlign: 'middle',
  },
  tdMuted: {
    padding: '11px 16px', fontSize: 13, color: 'var(--text2)',
    borderBottom: '1px solid var(--border)', verticalAlign: 'middle',
  },
  langBadge: {
    display: 'inline-flex', padding: '2px 8px', borderRadius: 4,
    fontSize: 11, fontWeight: 700, background: 'var(--surface3)',
    color: 'var(--text2)', border: '1px solid var(--border2)',
    fontFamily: 'var(--font-code)', letterSpacing: '0.03em',
  },
  actionBtn: {
    padding: '4px 10px', borderRadius: 5, fontSize: 12,
    fontWeight: 500, cursor: 'pointer', border: '1px solid var(--border2)',
    background: 'var(--surface2)', color: 'var(--text2)',
    whiteSpace: 'nowrap', flexShrink: 0, fontFamily: 'inherit',
  },
  deleteBtn: {
    padding: '4px 10px', borderRadius: 5, fontSize: 12,
    fontWeight: 500, cursor: 'pointer', border: '1px solid rgba(248,113,113,0.3)',
    background: 'rgba(248,113,113,0.08)', color: '#f87171',
    whiteSpace: 'nowrap', flexShrink: 0, fontFamily: 'inherit',
  },
  confirmBtn: {
    padding: '4px 10px', borderRadius: 5, fontSize: 12,
    fontWeight: 600, cursor: 'pointer', border: '1px solid rgba(248,113,113,0.6)',
    background: 'rgba(248,113,113,0.2)', color: '#f87171',
    whiteSpace: 'nowrap', flexShrink: 0, fontFamily: 'inherit',
  },
  expandBtn: {
    background: 'none', border: 'none', cursor: 'pointer',
    padding: '2px 4px', borderRadius: 4, lineHeight: 1,
    fontSize: 11, fontFamily: 'inherit',
    display: 'inline-flex', alignItems: 'center', gap: 4,
    transition: 'color 0.15s',
  },
  actionsCell: {
    padding: '11px 16px', fontSize: 13, color: 'var(--text)',
    borderBottom: '1px solid var(--border)', verticalAlign: 'middle',
    width: '190px', minWidth: '190px', whiteSpace: 'nowrap',
  },
  actionsRow: {
    display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap',
    justifyContent: 'flex-start',
  },
  expandCell: { padding: 0, borderBottom: '1px solid var(--border)' },
  expandInner: {
    padding: '16px 20px 20px 44px',
    background: 'var(--surface2)',
    borderTop: '1px solid var(--border)',
  },
  expandTitle: {
    fontSize: 11, fontWeight: 700, color: 'var(--text3)',
    letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 12,
  },
  suggestionList: { display: 'flex', flexDirection: 'column', gap: 8 },
  suggestionItem: {
    display: 'flex', gap: 10, background: 'var(--surface)',
    border: '1px solid var(--border)', borderRadius: 8, padding: '10px 14px',
  },
  roleTag: {
    flexShrink: 0, fontSize: 10, fontWeight: 700,
    letterSpacing: '0.06em', textTransform: 'uppercase',
    padding: '2px 7px', borderRadius: 4, alignSelf: 'flex-start', marginTop: 1,
  },
  suggestionMsg: { fontSize: 13, color: 'var(--text)', lineHeight: 1.6, flex: 1, wordBreak: 'break-word' },
  suggestionMeta: { fontSize: 11, color: 'var(--text3)', marginTop: 4 },
  rowError: {
    fontSize: 11, color: 'var(--red)', padding: '6px 16px',
    background: 'rgba(239,68,68,0.06)', borderBottom: '1px solid var(--border)',
  },
  loading: { padding: '12px 0', fontSize: 12, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 8 },
  errorMsg: { fontSize: 12, color: 'var(--red)', padding: '10px 0' },
  noSuggestions: { fontSize: 12, color: 'var(--text3)', fontStyle: 'italic' },
  empty: { padding: '32px 20px', textAlign: 'center', fontSize: 13, color: 'var(--text3)' },
};

function roleStyle(role) {
  if (role === 'user')      return { ...S.roleTag, background: 'rgba(59,130,246,0.1)',  color: 'var(--accent)', border: '1px solid rgba(59,130,246,0.2)' };
  if (role === 'assistant') return { ...S.roleTag, background: 'rgba(34,197,94,0.08)',  color: 'var(--green)',  border: '1px solid rgba(34,197,94,0.2)' };
  return { ...S.roleTag, background: 'var(--surface3)', color: 'var(--text3)', border: '1px solid var(--border2)' };
}

function formatDate(str) {
  if (!str) return '—';
  try { return new Date(str).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); }
  catch { return str; }
}

function SortIcon({ active, dir }) {
  return <span style={{ marginLeft: 4, opacity: active ? 1 : 0.3 }}>{active ? (dir === 'asc' ? '↑' : '↓') : '↕'}</span>;
}

function SortableTh({ label, col, sort, onSort, style }) {
  const active = sort.col === col;
  return (
    <th
      style={{ ...S.th, cursor: 'pointer', color: active ? 'var(--accent)' : 'var(--text3)', ...style }}
      onClick={() => onSort(col)}
    >
      {label}<SortIcon active={active} dir={sort.dir} />
    </th>
  );
}

function SuggestionPanel({ reviewId, reviewDetails, loading, error }) {
  const detail = reviewDetails[reviewId];
  if (!detail && loading) {
    return <div style={S.loading}><span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>⟳</span>Loading suggestions…</div>;
  }
  if (error) return <div style={S.errorMsg}>⚠ {error}</div>;
  if (!detail) return null;
  const { review, suggestions } = detail;
  return (
    <div>
      {review?.summary && (
        <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 14, lineHeight: 1.6 }}>{review.summary}</p>
      )}
      <div style={S.expandTitle}>Suggestions ({suggestions?.length ?? 0})</div>
      {!suggestions?.length ? (
        <span style={S.noSuggestions}>No suggestions recorded for this review.</span>
      ) : (
        <div style={S.suggestionList}>
          {suggestions.map(s => (
            <div key={s.id} style={S.suggestionItem}>
              <span style={roleStyle(s.role)}>{s.role}</span>
              <div style={{ flex: 1 }}>
                <div style={S.suggestionMsg}>{s.message}</div>
                <div style={S.suggestionMeta}>{formatDate(s.created_at)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ReviewTable({ reviews, reviewDetails, loading, errors, actions }) {
  const { toast, showToast } = useToast();
  const [expandedId,    setExpandedId]    = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deletingId,    setDeletingId]    = useState(null);
  const [rowErrors,     setRowErrors]     = useState({});
  const [search,        setSearch]        = useState('');
  const [langFilter,    setLangFilter]    = useState('all');
  const [sort,          setSort]          = useState({ col: 'id', dir: 'desc' });

  // Deduplicate by id in case state has accumulated duplicates
  const safeReviews = useMemo(() => {
    const seen = new Set();
    return (reviews ?? []).filter(r => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    });
  }, [reviews]);

  const languageOptions = useMemo(() => {
    const counts = {};
    safeReviews.forEach(r => { if (r.language) counts[r.language] = (counts[r.language] ?? 0) + 1; });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([lang]) => ({
        value: lang,
        label: `${LANG_LABELS[lang] ?? lang} (${counts[lang]})`,
      }));
  }, [safeReviews]);

  function handleSort(col) {
    setSort(prev => prev.col === col
      ? { col, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
      : { col, dir: 'asc' }
    );
  }

  function handleToggle(reviewId) {
    if (expandedId === reviewId) { setExpandedId(null); return; }
    setExpandedId(reviewId);
    actions.fetchReviewDetails(reviewId);
  }

  async function handleDelete(reviewId) {
    setDeletingId(reviewId);
    setRowErrors(prev => ({ ...prev, [reviewId]: null }));
    const result = await actions.deleteReview(reviewId);
    setDeletingId(null);
    setConfirmDelete(null);
    if (result?.error) {
      setRowErrors(prev => ({ ...prev, [reviewId]: result.error }));
      showToast(result.error, 'error');
    } else {
      showToast('Review deleted', 'success');
      if (expandedId === reviewId) setExpandedId(null);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = safeReviews.filter(r => {
      const matchesSearch = !q ||
        String(r.id).includes(q) ||
        r.title?.toLowerCase().includes(q) ||
        r.language?.toLowerCase().includes(q) ||
        String(r.user_id).includes(q);
      const matchesLang = langFilter === 'all' || r.language === langFilter;
      return matchesSearch && matchesLang;
    });
    return [...list].sort((a, b) => {
      let av = a[sort.col] ?? '';
      let bv = b[sort.col] ?? '';
      if (typeof av === 'string') av = av.toLowerCase();
      if (typeof bv === 'string') bv = bv.toLowerCase();
      if (av < bv) return sort.dir === 'asc' ? -1 : 1;
      if (av > bv) return sort.dir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [safeReviews, search, langFilter, sort]);

  return (
    <div style={S.wrap}>
      <div style={S.header}>
        <div style={S.headerLeft}>
          <span style={S.title}>
            Reviews <span style={S.count}>({filtered.length}{(search || langFilter !== 'all') ? ` of ${safeReviews.length}` : ''})</span>
          </span>
          <input
            style={S.searchInput}
            placeholder="Search ID, title, language, user…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select
            style={S.selectInput}
            value={langFilter}
            onChange={e => setLangFilter(e.target.value)}
          >
            <option value="all">All languages</option>
            {languageOptions.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
      </div>

      {safeReviews.length === 0 ? (
        <div style={S.empty}>No reviews found.</div>
      ) : (
        <table style={S.table}>
          <thead>
            <tr>
              <th style={{ ...S.th, width: 32 }} />
              <SortableTh label="ID"       col="id"         sort={sort} onSort={handleSort} />
              <SortableTh label="Title"    col="title"      sort={sort} onSort={handleSort} />
              <SortableTh label="Language" col="language"   sort={sort} onSort={handleSort} />
              <SortableTh label="User ID"  col="user_id"    sort={sort} onSort={handleSort} />
              <SortableTh label="Created"  col="created_at" sort={sort} onSort={handleSort} />
              <th style={S.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={7} style={S.empty}>
                {(search || langFilter !== 'all') ? 'No reviews match the current filters.' : 'No reviews found.'}
              </td></tr>
            )}
            {filtered.map(review => {
              const isExpanded = expandedId === review.id;
              return (
                <>
                  <tr
                    key={review.id}
                    style={{ background: isExpanded ? 'rgba(59,130,246,0.04)' : '', transition: 'background 0.1s' }}
                    onMouseEnter={e => { if (!isExpanded) e.currentTarget.style.background = 'var(--surface2)'; }}
                    onMouseLeave={e => { if (!isExpanded) e.currentTarget.style.background = ''; }}
                  >
                    <td style={{ ...S.tdMuted, paddingRight: 4, paddingLeft: 12 }}>
                      <button
                        style={{
                          ...S.expandBtn,
                          color: isExpanded ? 'var(--accent)' : 'var(--text3)',
                          transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                          transition: 'transform 0.2s, color 0.15s',
                        }}
                        onClick={() => handleToggle(review.id)}
                        title={isExpanded ? 'Collapse' : 'Expand suggestions'}
                      >▶</button>
                    </td>
                    <td style={S.tdMuted}>{review.id}</td>
                    <td style={S.td}>{review.title || <em style={{ color: 'var(--text3)' }}>Untitled</em>}</td>
                    <td style={S.td}>
                      {review.language
                        ? <span style={S.langBadge}>{review.language}</span>
                        : <span style={{ color: 'var(--text3)' }}>—</span>}
                    </td>
                    <td style={S.tdMuted}>{review.user_id}</td>
                    <td style={S.tdMuted}>{formatDate(review.created_at)}</td>
                    <td style={S.actionsCell}>
                      <div style={S.actionsRow}>
                        {confirmDelete === review.id ? (
                          <>
                            <button style={S.confirmBtn} onClick={() => handleDelete(review.id)} disabled={deletingId === review.id}>
                              {deletingId === review.id ? 'Deleting…' : 'Confirm'}
                            </button>
                            <button style={S.actionBtn} onClick={() => setConfirmDelete(null)}>Cancel</button>
                          </>
                        ) : (
                          <button style={S.deleteBtn} onClick={() => setConfirmDelete(review.id)}>Delete</button>
                        )}
                      </div>
                    </td>
                  </tr>

                  {rowErrors[review.id] && (
                    <tr key={`${review.id}-err`}>
                      <td colSpan={7} style={S.rowError}>{rowErrors[review.id]}</td>
                    </tr>
                  )}

                  {isExpanded && (
                    <tr key={`${review.id}-expand`}>
                      <td colSpan={7} style={S.expandCell}>
                        <div style={S.expandInner}>
                          <SuggestionPanel
                            reviewId={review.id}
                            reviewDetails={reviewDetails}
                            loading={loading.detail}
                            error={errors.detail}
                          />
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              );
            })}
          </tbody>
        </table>
      )}
      <ToastRenderer toast={toast} />
    </div>
  );
}