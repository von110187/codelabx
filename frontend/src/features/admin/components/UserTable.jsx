import { useState, useMemo } from 'react';
import { useToast, ToastRenderer } from '../../../shared/hooks';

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
    borderRadius: 6,
    color: 'var(--text)',
    fontFamily: 'inherit',
    fontSize: 12,
    padding: '5px 10px',
    outline: 'none',
    width: 200,
    transition: 'border-color 0.15s',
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
  badgeAdmin: {
    display: 'inline-flex', alignItems: 'center', gap: 4,
    padding: '2px 8px', borderRadius: 10, fontSize: 11, fontWeight: 600,
    background: 'rgba(167,139,250,0.12)', color: 'var(--purple)',
    border: '1px solid rgba(167,139,250,0.25)',
  },
  badgeUser: {
    display: 'inline-flex', alignItems: 'center', gap: 4,
    padding: '2px 8px', borderRadius: 10, fontSize: 11, fontWeight: 600,
    background: 'rgba(156,163,175,0.12)', color: '#9ca3af',
    border: '1px solid rgba(156,163,175,0.2)',
  },
  editWrap: { display: 'flex', alignItems: 'center', gap: 6 },
  input: {
    background: 'var(--surface2)', border: '1px solid var(--border2)',
    borderRadius: 6, color: 'var(--text)', fontFamily: 'inherit',
    fontSize: 13, padding: '5px 10px', outline: 'none', width: 160,
    transition: 'border-color 0.15s',
  },
  actionBtn: {
    padding: '4px 10px', borderRadius: 5, fontSize: 12,
    fontWeight: 500, cursor: 'pointer', border: '1px solid var(--border2)',
    background: 'var(--surface2)', color: 'var(--text2)',
    whiteSpace: 'nowrap', flexShrink: 0, fontFamily: 'inherit',
  },
  saveBtn: {
    padding: '4px 10px', borderRadius: 5, fontSize: 12,
    fontWeight: 600, cursor: 'pointer', border: 'none',
    background: 'var(--accent)', color: '#fff',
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
  toggleBtn: (active) => ({
    padding: '4px 10px', borderRadius: 5, fontSize: 11,
    fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
    whiteSpace: 'nowrap',
    background: active ? 'rgba(167,139,250,0.12)' : 'var(--surface2)',
    color: active ? 'var(--purple)' : 'var(--text2)',
    border: active ? '1px solid rgba(167,139,250,0.3)' : '1px solid var(--border2)',
  }),
  actionsCell: {
    padding: '11px 16px', fontSize: 13, color: 'var(--text)',
    borderBottom: '1px solid var(--border)', verticalAlign: 'middle',
    width: '190px', minWidth: '190px', whiteSpace: 'nowrap',
  },
  actionsRow: {
    display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap',
    justifyContent: 'flex-start',
  },
  errorRow: {
    fontSize: 11, color: 'var(--red)', padding: '6px 16px',
    background: 'rgba(239,68,68,0.06)', borderBottom: '1px solid var(--border)',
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

function EditRow({ user, onSave, onCancel, onToast }) {
  const [username, setUsername] = useState(user.username);
  const [isAdmin,  setIsAdmin]  = useState(user.is_admin);
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState(null);

  async function handleSave() {
    if (!username.trim()) return;
    setSaving(true); setError(null);
    const result = await onSave(user.id, { username: username.trim(), is_admin: isAdmin });
    setSaving(false);
    if (result?.error) { setError(result.error); onToast(result.error, 'error'); }
    else { onToast('User updated', 'success'); onCancel(); }
  }

  return (
    <>
      <tr style={{ background: 'rgba(59,130,246,0.04)' }}>
        <td style={S.tdMuted}>{user.id}</td>
        <td style={S.td}>
          <div style={S.editWrap}>
            <input
              style={S.input}
              value={username}
              onChange={e => setUsername(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') onCancel(); }}
              autoFocus
            />
          </div>
        </td>
        <td style={S.tdMuted}>{user.email}</td>
        <td style={S.td}>
          <button style={S.toggleBtn(isAdmin)} onClick={() => setIsAdmin(v => !v)}>
            {isAdmin ? '★ Admin' : '○ User'}
          </button>
        </td>
        <td style={S.tdMuted}>{user.review_count ?? '—'}</td>
        <td style={S.actionsCell}>
          <div style={S.actionsRow}>
            <button style={S.saveBtn} onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button style={S.actionBtn} onClick={onCancel}>Cancel</button>
          </div>
        </td>
      </tr>
      {error && (
        <tr><td colSpan={6} style={S.errorRow}>{error}</td></tr>
      )}
    </>
  );
}

export default function UserTable({ users, actions }) {
  const { toast, showToast } = useToast();
  const [editingId,     setEditingId]     = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deletingId,    setDeletingId]    = useState(null);
  const [rowError,      setRowError]      = useState({});
  const [search,        setSearch]        = useState('');
  const [roleFilter,    setRoleFilter]    = useState('all');
  const [sort,          setSort]          = useState({ col: 'id', dir: 'asc' });

  // Deduplicate by id in case state has accumulated duplicates
  const safeUsers = useMemo(() => {
    const seen = new Set();
    return (users ?? []).filter(u => {
      if (seen.has(u.id)) return false;
      seen.add(u.id);
      return true;
    });
  }, [users]);

  const roleOptions = useMemo(() => {
    const adminCount = safeUsers.filter(u => u.is_admin).length;
    const userCount  = safeUsers.filter(u => !u.is_admin).length;
    return [
      { value: 'admin', label: `Admin (${adminCount})` },
      { value: 'user',  label: `User (${userCount})` },
    ].sort((a, b) => {
      const ca = safeUsers.filter(u => (a.value === 'admin' ? u.is_admin : !u.is_admin)).length;
      const cb = safeUsers.filter(u => (b.value === 'admin' ? u.is_admin : !u.is_admin)).length;
      return cb - ca;
    });
  }, [safeUsers]);

  function handleSort(col) {
    setSort(prev => prev.col === col
      ? { col, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
      : { col, dir: 'asc' }
    );
  }

  async function handleDelete(userId) {
    setDeletingId(userId);
    setRowError(prev => ({ ...prev, [userId]: null }));
    const result = await actions.deleteUser(userId);
    setDeletingId(null);
    setConfirmDelete(null);
    if (result?.error) {
      setRowError(prev => ({ ...prev, [userId]: result.error }));
      showToast(result.error, 'error');
    } else {
      showToast('User deleted', 'success');
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = safeUsers.filter(u => {
      const matchesSearch = !q ||
        String(u.id).includes(q) ||
        u.username?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q);
      const matchesRole =
        roleFilter === 'all' ||
        (roleFilter === 'admin' && u.is_admin) ||
        (roleFilter === 'user' && !u.is_admin);
      return matchesSearch && matchesRole;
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
  }, [safeUsers, search, roleFilter, sort]);

  return (
    <div style={S.wrap}>
      <div style={S.header}>
        <div style={S.headerLeft}>
          <span style={S.title}>
            Users <span style={S.count}>({filtered.length}{(search || roleFilter !== 'all') ? ` of ${safeUsers.length}` : ''})</span>
          </span>
          <input
            style={S.searchInput}
            placeholder="Search ID, username, email…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select
            style={{ ...S.searchInput, width: 130, cursor: 'pointer' }}
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
          >
            <option value="all">All roles</option>
            {roleOptions.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
      </div>

      {safeUsers.length === 0 ? (
        <div style={S.empty}>No users found.</div>
      ) : (
        <table style={S.table}>
          <thead>
            <tr>
              <SortableTh label="ID"       col="id"           sort={sort} onSort={handleSort} />
              <SortableTh label="Username" col="username"     sort={sort} onSort={handleSort} />
              <SortableTh label="Email"    col="email"        sort={sort} onSort={handleSort} />
              <SortableTh label="Role"     col="is_admin"     sort={sort} onSort={handleSort} />
              <SortableTh label="Reviews"  col="review_count" sort={sort} onSort={handleSort} />
              <th style={S.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={6} style={S.empty}>
                {search ? `No users match "${search}".` : 'No users found.'}
              </td></tr>
            )}
            {filtered.map(user => {
              if (editingId === user.id) {
                return (
                  <EditRow
                    key={user.id}
                    user={user}
                    onSave={actions.updateUser}
                    onCancel={() => setEditingId(null)}
                    onToast={showToast}
                  />
                );
              }
              return (
                <>
                  <tr
                    key={user.id}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
                    onMouseLeave={e => e.currentTarget.style.background = ''}
                  >
                    <td style={S.tdMuted}>{user.id}</td>
                    <td style={S.td}>{user.username}</td>
                    <td style={S.tdMuted}>{user.email}</td>
                    <td style={S.td}>
                      <span style={user.is_admin ? S.badgeAdmin : S.badgeUser}>
                        {user.is_admin ? '★ Admin' : 'User'}
                      </span>
                    </td>
                    <td style={S.tdMuted}>{user.review_count ?? '—'}</td>
                    <td style={S.actionsCell}>
                      <div style={S.actionsRow}>
                        <button style={S.actionBtn} onClick={() => { setEditingId(user.id); setConfirmDelete(null); }}>Edit</button>
                        {confirmDelete === user.id ? (
                          <>
                            <button style={S.confirmBtn} onClick={() => handleDelete(user.id)} disabled={deletingId === user.id}>
                              {deletingId === user.id ? 'Deleting…' : 'Confirm'}
                            </button>
                            <button style={S.actionBtn} onClick={() => setConfirmDelete(null)}>Cancel</button>
                          </>
                        ) : (
                          <button style={S.deleteBtn} onClick={() => setConfirmDelete(user.id)}>Delete</button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {rowError[user.id] && (
                    <tr key={`${user.id}-err`}>
                      <td colSpan={6} style={S.errorRow}>{rowError[user.id]}</td>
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