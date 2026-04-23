import { useState, useEffect, useRef } from 'react';
import { renderMarkdown, LANG_LABELS } from '../../../shared/utils';

const LANGUAGES = Object.entries(LANG_LABELS)
  .filter(([key]) => key !== 'auto')
  .map(([value, label]) => ({ value, label }));

function slugify(str) {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

const S = {
  overlay: {
    position: 'fixed', inset: 0, zIndex: 200,
    background: 'rgba(0,0,0,0.6)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: 24,
  },
  modal: {
    background: 'var(--bg)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    width: '100%', maxWidth: 1100,
    maxHeight: '90vh',
    display: 'flex', flexDirection: 'column',
    overflow: 'hidden',
  },
  header: {
    display: 'flex', alignItems: 'center', gap: 12,
    padding: '14px 20px',
    borderBottom: '1px solid var(--border)',
    background: 'var(--surface)', flexShrink: 0,
  },
  title: { flex: 1, fontSize: 14, fontWeight: 700, color: 'var(--text)' },
  closeBtn: {
    background: 'none', border: 'none', color: 'var(--text3)',
    cursor: 'pointer', padding: 4, lineHeight: 0, borderRadius: 4,
  },
  body: { display: 'flex', flex: 1, overflow: 'hidden' },
  formCol: {
    width: 380, flexShrink: 0,
    padding: '20px 20px',
    borderRight: '1px solid var(--border)',
    overflowY: 'auto',
    display: 'flex', flexDirection: 'column', gap: 14,
  },
  previewCol: { flex: 1, overflowY: 'auto', padding: '20px 28px' },
  label: { fontSize: 12, fontWeight: 600, color: 'var(--text2)', marginBottom: 4, display: 'block' },
  input: {
    width: '100%', boxSizing: 'border-box',
    background: 'var(--surface2)', border: '1px solid var(--border2)',
    borderRadius: 6, padding: '7px 10px',
    fontSize: 13, color: 'var(--text)', outline: 'none',
    fontFamily: 'inherit',
  },
  select: {
    width: '100%', boxSizing: 'border-box',
    background: 'var(--surface2)', border: '1px solid var(--border2)',
    borderRadius: 6, padding: '7px 10px',
    fontSize: 13, color: 'var(--text)', outline: 'none',
  },
  textarea: {
    width: '100%', boxSizing: 'border-box',
    background: 'var(--surface2)', border: '1px solid var(--border2)',
    borderRadius: 6, padding: '7px 10px',
    fontSize: 13, color: 'var(--text)', outline: 'none',
    fontFamily: 'var(--font-code)', resize: 'vertical',
    minHeight: 280,
  },
  summaryInput: {
    width: '100%', boxSizing: 'border-box',
    background: 'var(--surface2)', border: '1px solid var(--border2)',
    borderRadius: 6, padding: '7px 10px',
    fontSize: 13, color: 'var(--text)', outline: 'none',
    fontFamily: 'inherit', resize: 'vertical', minHeight: 54,
  },
  row: { display: 'flex', gap: 12 },
  toggleRow: { display: 'flex', alignItems: 'center', gap: 8 },
  toggle: { width: 16, height: 16, cursor: 'pointer', accentColor: 'var(--accent)' },
  toggleLabel: { fontSize: 13, color: 'var(--text2)' },
  footer: {
    display: 'flex', justifyContent: 'flex-end', gap: 10,
    padding: '12px 20px',
    borderTop: '1px solid var(--border)',
    background: 'var(--surface)', flexShrink: 0,
  },
  btn: {
    padding: '7px 18px', borderRadius: 6, fontSize: 13,
    fontWeight: 600, cursor: 'pointer', border: 'none',
  },
  previewHeader: {
    fontSize: 11, fontWeight: 700, letterSpacing: '0.07em',
    textTransform: 'uppercase', color: 'var(--text3)',
    marginBottom: 16,
  },
  error: { fontSize: 12, color: '#f87171', marginTop: 4 },
};

export default function TutorialEditor({ tutorial, onSave, onClose, saving }) {
  const isEdit = !!tutorial?.id;

  const [form, setForm] = useState({
    title:        tutorial?.title        || '',
    slug:         tutorial?.slug         || '',
    language:     tutorial?.language     || LANGUAGES[0].value,
    summary:      tutorial?.summary      || '',
    content:      tutorial?.content      || '',
    order_index:  tutorial?.order_index  ?? 0,
    is_published: tutorial?.is_published ?? true,
  });
  const [slugManual, setSlugManual] = useState(false);
  const [error,      setError]      = useState('');
  const previewRef = useRef(null);

  useEffect(() => {
    if (!slugManual && form.title) {
      setForm(f => ({ ...f, slug: slugify(f.title) }));
    }
  }, [form.title, slugManual]);

  useEffect(() => {
    if (previewRef.current) {
      previewRef.current.innerHTML = form.content
        ? renderMarkdown(form.content)
        : '<span style="color:var(--text3);font-size:13px">Preview will appear here…</span>';
    }
  }, [form.content]);

  function set(key, value) {
    setForm(f => ({ ...f, [key]: value }));
  }

  function handleSubmit() {
    if (!form.title.trim())  { setError('Title is required.'); return; }
    if (!form.slug.trim())   { setError('Slug is required.'); return; }
    if (!form.language)      { setError('Language is required.'); return; }
    setError('');
    onSave(form);
  }

  return (
    <div
      style={S.overlay}
      onMouseDown={e => { if (e.target === e.currentTarget) e.currentTarget._closeIntent = true; }}
      onMouseUp={e => {
        if (e.currentTarget._closeIntent && e.target === e.currentTarget) onClose();
        e.currentTarget._closeIntent = false;
      }}
    >
      <div style={S.modal}>
        <div style={S.header}>
          <span style={S.title}>{isEdit ? 'Edit Tutorial' : 'New Tutorial'}</span>
          <button style={S.closeBtn} onClick={onClose}>
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div style={S.body}>
          <div style={S.formCol}>
            <div>
              <label style={S.label}>Title</label>
              <input style={S.input} value={form.title}
                onChange={e => set('title', e.target.value)} placeholder="Python Exception Handling" />
            </div>

            <div>
              <label style={S.label}>Slug</label>
              <input style={S.input} value={form.slug}
                onChange={e => { setSlugManual(true); set('slug', e.target.value); }}
                placeholder="python-exception-handling" />
              <span style={{ fontSize: 11, color: 'var(--text3)' }}>
                Used in URL: /tutorials/{form.slug || '…'}
                {slugManual && (
                  <button
                    type="button"
                    onClick={() => { setSlugManual(false); set('slug', slugify(form.title)); }}
                    style={{ marginLeft: 8, background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', fontSize: 11, padding: 0, fontFamily: 'inherit' }}
                  >↺ auto</button>
                )}
              </span>
            </div>

            <div style={S.row}>
              <div style={{ flex: 1 }}>
                <label style={S.label}>Language</label>
                <select style={S.select} value={form.language}
                  onChange={e => set('language', e.target.value)}>
                  {LANGUAGES.map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div style={{ width: 80 }}>
                <label style={S.label}>Order</label>
                <input style={S.input} type="number" value={form.order_index}
                  onChange={e => set('order_index', parseInt(e.target.value) || 0)} />
              </div>
            </div>

            <div>
              <label style={S.label}>Summary <span style={{ color: 'var(--text3)', fontWeight: 400 }}>(short description)</span></label>
              <textarea style={S.summaryInput} value={form.summary}
                onChange={e => set('summary', e.target.value)}
                placeholder="A concise description shown in the tutorial list…" />
            </div>

            <div>
              <label style={S.label}>Content <span style={{ color: 'var(--text3)', fontWeight: 400 }}>(Markdown)</span></label>
              <textarea style={S.textarea} value={form.content}
                onChange={e => set('content', e.target.value)}
                placeholder="## Introduction&#10;&#10;Write your tutorial content here in Markdown…" />
            </div>

            <div style={S.toggleRow}>
              <input type="checkbox" id="is_published" style={S.toggle}
                checked={form.is_published}
                onChange={e => set('is_published', e.target.checked)} />
              <label htmlFor="is_published" style={S.toggleLabel}>Published (visible to users)</label>
            </div>

            {error && <div style={S.error}>{error}</div>}
          </div>

          <div style={S.previewCol}>
            <div style={S.previewHeader}>Live Preview</div>
            <div ref={previewRef} className="md-content" />
          </div>
        </div>

        <div style={S.footer}>
          <button style={{ ...S.btn, background: 'var(--surface2)', color: 'var(--text2)', border: '1px solid var(--border2)' }}
            onClick={onClose}>Cancel</button>
          <button style={{ ...S.btn, background: 'var(--accent)', color: '#fff', opacity: saving ? 0.7 : 1 }}
            onClick={handleSubmit} disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Tutorial'}
          </button>
        </div>
      </div>
    </div>
  );
}