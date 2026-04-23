import { useState, useMemo } from 'react';
import { useToast, ToastRenderer } from '../../../shared/hooks';
import TutorialEditor from './TutorialEditor';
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
  newBtn: {
    padding: '6px 14px', borderRadius: 6, fontSize: 12,
    fontWeight: 600, cursor: 'pointer', border: 'none',
    background: 'var(--accent)', color: '#fff', whiteSpace: 'nowrap',
    fontFamily: 'inherit',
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
  statusBadge: (published) => ({
    display: 'inline-block', padding: '2px 8px', borderRadius: 10,
    fontSize: 11, fontWeight: 600,
    background: published ? 'rgba(34,197,94,0.15)' : 'rgba(156,163,175,0.15)',
    color: published ? '#22c55e' : '#9ca3af',
  }),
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
  actionsCell: {
    padding: '11px 16px', fontSize: 13, color: 'var(--text)',
    borderBottom: '1px solid var(--border)', verticalAlign: 'middle',
    width: '190px', minWidth: '190px', whiteSpace: 'nowrap',
  },
  actionsRow: {
    display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap',
    justifyContent: 'flex-start',
  },
  empty: { padding: '32px 20px', textAlign: 'center', fontSize: 13, color: 'var(--text3)' },
};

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

export default function TutorialTable({ tutorials, loading, error, onCreate, onUpdate, onDelete }) {
  const [editorOpen,    setEditorOpen]    = useState(false);
  const [editingItem,   setEditingItem]   = useState(null);
  const [saving,        setSaving]        = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [search,        setSearch]        = useState('');
  const [langFilter,    setLangFilter]    = useState('all');
  const [sort,          setSort]          = useState({ col: 'order_index', dir: 'asc' });
  const { toast, showToast } = useToast();

  function openNew()   { setEditingItem(null); setEditorOpen(true); }
  function openEdit(t) { setEditingItem(t);    setEditorOpen(true); }
  function closeEditor() { setEditorOpen(false); setEditingItem(null); }

  function handleSort(col) {
    setSort(prev => prev.col === col
      ? { col, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
      : { col, dir: 'asc' }
    );
  }

  async function handleSave(formData) {
    setSaving(true);
    try {
      if (editingItem?.id) {
        const result = await onUpdate(editingItem.id, formData);
        if (result.success) { showToast('Tutorial updated.'); closeEditor(); }
        else showToast(result.error || 'Update failed.', 'error');
      } else {
        const result = await onCreate(formData);
        if (result.success) { showToast('Tutorial created.'); closeEditor(); }
        else showToast(result.error || 'Create failed.', 'error');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    const result = await onDelete(id);
    if (result.success) showToast('Tutorial deleted.');
    else showToast(result.error || 'Delete failed.', 'error');
    setConfirmDelete(null);
  }

  // Deduplicate by id in case state has accumulated duplicates
  const safeTutorials = useMemo(() => {
    const seen = new Set();
    return (tutorials ?? []).filter(t => {
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });
  }, [tutorials]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = safeTutorials.filter(t => {
      const matchesSearch = !q ||
        t.title?.toLowerCase().includes(q) ||
        t.language?.toLowerCase().includes(q) ||
        t.slug?.toLowerCase().includes(q);
      const matchesLang = langFilter === 'all' || t.language === langFilter;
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
  }, [safeTutorials, search, langFilter, sort]);

  const languageOptions = useMemo(() => {
    const counts = {};
    safeTutorials.forEach(t => { if (t.language) counts[t.language] = (counts[t.language] ?? 0) + 1; });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([lang]) => ({
        value: lang,
        label: `${LANG_LABELS[lang] ?? lang} (${counts[lang]})`,
      }));
  }, [safeTutorials]);

  const isFiltered = search || langFilter !== 'all';

  return (
    <div style={S.wrap}>
      <ToastRenderer toast={toast} />
      <div style={S.header}>
        <div style={S.headerLeft}>
          <span style={S.title}>
            Tutorials <span style={S.count}>({filtered.length}{isFiltered ? ` of ${tutorials.length}` : ''})</span>
          </span>
          <input
            style={S.searchInput}
            placeholder="Search title, language, slug…"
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
        <button style={S.newBtn} onClick={openNew}>+ New Tutorial</button>
      </div>

      {loading && <div style={S.empty}>Loading…</div>}
      {error   && <div style={{ ...S.empty, color: '#f87171' }}>{error}</div>}

      {!loading && !error && (
        <table style={S.table}>
          <thead>
            <tr>
              <SortableTh label="Title"    col="title"        sort={sort} onSort={handleSort} />
              <SortableTh label="Language" col="language"     sort={sort} onSort={handleSort} />
              <SortableTh label="Slug"     col="slug"         sort={sort} onSort={handleSort} />
              <SortableTh label="Order"    col="order_index"  sort={sort} onSort={handleSort} />
              <SortableTh label="Status"   col="is_published" sort={sort} onSort={handleSort} />
              <th style={S.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={6} style={S.empty}>
                {isFiltered ? 'No tutorials match the current filters.' : 'No tutorials yet. Create one to get started.'}
              </td></tr>
            )}
            {filtered.map(t => (
              <tr
                key={t.id}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
                onMouseLeave={e => e.currentTarget.style.background = ''}
              >
                <td style={S.td}>
                  <span style={{ fontWeight: 500 }}>{t.title}</span>
                  {t.summary && (
                    <span style={{ display: 'block', fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>
                      {t.summary}
                    </span>
                  )}
                </td>
                <td style={S.td}>
                  {t.language
                    ? <span style={S.langBadge}>{LANG_LABELS[t.language] ?? t.language}</span>
                    : <span style={{ color: 'var(--text3)' }}>—</span>}
                </td>
                <td style={{ ...S.tdMuted, fontFamily: 'var(--font-code)', fontSize: 12 }}>{t.slug}</td>
                <td style={S.tdMuted}>{t.order_index}</td>
                <td style={S.td}>
                  <span style={S.statusBadge(t.is_published)}>
                    {t.is_published ? 'Published' : 'Draft'}
                  </span>
                </td>
                <td style={S.actionsCell}>
                  <div style={S.actionsRow}>
                    <button style={S.actionBtn} onClick={() => openEdit(t)}>Edit</button>
                    {confirmDelete === t.id ? (
                      <>
                        <button style={S.confirmBtn} onClick={() => handleDelete(t.id)}>Confirm</button>
                        <button style={S.actionBtn} onClick={() => setConfirmDelete(null)}>Cancel</button>
                      </>
                    ) : (
                      <button style={S.deleteBtn} onClick={() => setConfirmDelete(t.id)}>Delete</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {editorOpen && (
        <TutorialEditor
          tutorial={editingItem}
          onSave={handleSave}
          onClose={closeEditor}
          saving={saving}
        />
      )}
    </div>
  );
}