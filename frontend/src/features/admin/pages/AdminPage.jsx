import { useEffect, useState } from 'react';
import { useAdmin } from '../hooks/useAdmin';
import UserTable from '../components/UserTable';
import ReviewTable from '../components/ReviewTable';
import TutorialTable from '../components/TutorialTable';

// ── Styles ────────────────────────────────────────────────────────────────

const S = {
  page: {
    minHeight: '100vh',
    background: 'var(--bg)',
    color: 'var(--text)',
    fontFamily: 'var(--font-ui)',
    overflowY: 'auto',
  },
  topbar: {
    height: 'clamp(40px, 5vh, 52px)',
    background: 'var(--surface)',
    borderBottom: '1px solid var(--border)',
    display: 'flex',
    alignItems: 'center',
    padding: '0 clamp(10px, 2vw, 20px)',
    gap: 'clamp(6px, 1vw, 14px)',
    position: 'sticky',
    top: 0,
    zIndex: 10,
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontWeight: 700,
    fontSize: 14,
    color: 'var(--text)',
    textDecoration: 'none',
  },
  logoIcon: {
    background: 'var(--accent)',
    color: '#fff',
    borderRadius: 6,
    padding: '2px 6px',
    fontSize: 12,
    fontFamily: 'var(--font-code)',
    fontWeight: 800,
  },
  topbarSep: {
    color: 'var(--border2)',
    fontSize: 16,
    userSelect: 'none',
  },
  topbarTitle: {
    fontSize: 'clamp(11px, 1.1vw, 14px)',
    fontWeight: 600,
    color: 'var(--text2)',
  },
  spacer: { flex: 1 },
  topbarUser: {
    fontSize: 'clamp(10px, 1vw, 13px)',
    color: 'var(--text3)',
  },
  backLink: {
    fontSize: 'clamp(10px, 1vw, 13px)',
    color: 'var(--text2)',
    textDecoration: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: 'clamp(3px, 0.5vh, 6px) clamp(8px, 0.8vw, 12px)',
    borderRadius: 6,
    border: '1px solid var(--border2)',
    transition: 'all 0.15s',
  },
  // Body
  body: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: 'clamp(16px, 3vh, 40px) clamp(12px, 3vw, 32px)',
    display: 'flex',
    flexDirection: 'column',
    gap: 'clamp(20px, 3vh, 48px)',
  },
  // Section
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  tabBar: {
    display: 'flex',
    gap: 4,
    borderBottom: '1px solid var(--border)',
    marginBottom: 8,
  },
  tab: (active) => ({
    padding: 'clamp(5px, 0.8vh, 10px) clamp(10px, 1.5vw, 22px)',
    fontSize: 'clamp(11px, 1.1vw, 14px)',
    fontWeight: 600,
    cursor: 'pointer',
    background: 'none',
    border: 'none',
    borderBottom: active ? '2px solid var(--accent)' : '2px solid transparent',
    color: active ? 'var(--accent)' : 'var(--text3)',
    marginBottom: -1,
    transition: 'color 0.15s',
    fontFamily: 'inherit',
  }),
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionTitle: {
    fontSize: 'clamp(10px, 0.9vw, 12px)',
    fontWeight: 700,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: 'var(--text3)',
  },
  refreshBtn: {
    background: 'none',
    border: '1px solid var(--border2)',
    borderRadius: 6,
    color: 'var(--text3)',
    fontSize: 'clamp(10px, 1vw, 13px)',
    fontWeight: 600,
    padding: 'clamp(3px, 0.4vh, 6px) clamp(7px, 0.8vw, 12px)',
    cursor: 'pointer',
    transition: 'all 0.15s',
    fontFamily: 'inherit',
    display: 'flex',
    alignItems: 'center',
    gap: 5,
  },
  // Stats bar
  statsBar: {
    display: 'flex',
    gap: 'clamp(8px, 1vw, 16px)',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  statCard: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    padding: 'clamp(10px, 1.5vh, 18px) clamp(12px, 1.8vw, 24px)',
    minWidth: 'clamp(100px, 10vw, 160px)',
    flex: '1 1 auto',
  },
  statLabel: {
    fontSize: 'clamp(9px, 0.8vw, 12px)',
    fontWeight: 700,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    color: 'var(--text3)',
    marginBottom: 6,
  },
  statValue: {
    fontSize: 'clamp(18px, 2.5vw, 28px)',
    fontWeight: 700,
    color: 'var(--text)',
    lineHeight: 1,
  },
  // States
  loadingWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '16px 0',
    color: 'var(--text3)',
    fontSize: 13,
  },
  spinner: {
    width: 14,
    height: 14,
    border: '2px solid var(--border2)',
    borderTopColor: 'var(--accent)',
    borderRadius: '50%',
    animation: 'spin 0.7s linear infinite',
    flexShrink: 0,
  },
  errorBanner: {
    background: 'rgba(239,68,68,0.08)',
    border: '1px solid rgba(239,68,68,0.25)',
    borderRadius: 8,
    padding: '10px 16px',
    fontSize: 13,
    color: 'var(--red)',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  // Access denied
  denied: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    background: 'var(--bg)',
    color: 'var(--text)',
    fontFamily: 'var(--font-ui)',
    textAlign: 'center',
  },
  deniedCode: {
    fontSize: 64,
    fontWeight: 900,
    color: 'var(--border2)',
    lineHeight: 1,
    fontFamily: 'var(--font-code)',
  },
  deniedMsg: {
    fontSize: 16,
    fontWeight: 600,
    color: 'var(--text2)',
  },
  deniedSub: {
    fontSize: 13,
    color: 'var(--text3)',
  },
  deniedLink: {
    marginTop: 8,
    padding: '8px 20px',
    background: 'var(--surface)',
    border: '1px solid var(--border2)',
    borderRadius: 8,
    color: 'var(--text2)',
    fontSize: 13,
    fontWeight: 600,
    textDecoration: 'none',
    transition: 'all 0.15s',
  },
};

// ── Sub-components ─────────────────────────────────────────────────────────

function Spinner() {
  return <div style={S.spinner} />;
}

function SectionLoader() {
  return (
    <div style={S.loadingWrap}>
      <Spinner />
      Loading…
    </div>
  );
}

function ErrorBanner({ message }) {
  return (
    <div style={S.errorBanner}>
      <span>⚠</span>
      {message}
    </div>
  );
}

function AccessDenied() {
  return (
    <div style={S.denied}>
      <div style={S.deniedCode}>403</div>
      <div style={S.deniedMsg}>Access Denied</div>
      <div style={S.deniedSub}>You need admin privileges to view this page.</div>
      <a href="/" style={S.deniedLink}>← Back to app</a>
    </div>
  );
}

// ── AdminPage ──────────────────────────────────────────────────────────────

/**
 * AdminPage
 *
 * Props:
 *   user  – the current admin user object { id, username, email, is_admin }
 *           Guaranteed non-null and is_admin=true by the time this mounts
 *           (AdminRoute in App.jsx guards the render).
 */
export default function AdminPage({ user, setUser }) {
  const [activeTab, setActiveTab] = useState('users');

  const {
    users,
    reviews,
    reviewDetails,
    tutorials,
    loading,
    errors,
    actions,
  } = useAdmin({ currentUserId: user.id, onCurrentUserUpdated: setUser });

  // ── Initial data load ───────────────────────────────────────────────────
  // eslint-disable-next-line react-hooks/rules-of-hooks
  useEffect(() => {
    actions.fetchUsers();
    actions.fetchReviews();
    actions.fetchTutorials();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div style={S.page}>
      {/* ── Topbar ── */}
      <div style={S.topbar}>
        <a href="/" className="logo" onClick={() => sessionStorage.setItem('admin_use_app', 'true')}>
          <span className="logo-icon">{'{/}'}</span>
          CodeLabX
        </a>
        <span style={S.topbarSep}>/</span>
        <span style={S.topbarTitle}>Admin</span>
        <div style={S.spacer} />
        <span style={S.topbarUser}>{user.username}</span>
        <a
          href="/"
          style={S.backLink}
          onClick={() => sessionStorage.setItem('admin_use_app', 'true')}
          onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface2)'; e.currentTarget.style.color = 'var(--text)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--text2)'; }}
        >
          ← App
        </a>
      </div>

      <div style={S.body}>
        {/* ── Stats bar ── */}
        <div style={S.statsBar}>
          <div style={S.statCard}>
            <div style={S.statLabel}>Users</div>
            <div style={S.statValue}>
              {loading.users ? <Spinner /> : users.length}
            </div>
          </div>
          <div style={S.statCard}>
            <div style={S.statLabel}>Reviews</div>
            <div style={S.statValue}>
              {loading.reviews ? <Spinner /> : reviews.length}
            </div>
          </div>
          <div style={S.statCard}>
            <div style={S.statLabel}>Tutorials</div>
            <div style={S.statValue}>
              {loading.tutorials ? <Spinner /> : tutorials.length}
            </div>
          </div>
          <div style={S.statCard}>
            <div style={S.statLabel}>Admins</div>
            <div style={S.statValue}>
              {loading.users ? <Spinner /> : users.filter(u => u.is_admin).length}
            </div>
          </div>
        </div>

        {/* ── Tab bar ── */}
        <div style={S.tabBar}>
          <button style={S.tab(activeTab === 'users')}    onClick={() => setActiveTab('users')}>Users</button>
          <button style={S.tab(activeTab === 'reviews')}  onClick={() => setActiveTab('reviews')}>Reviews</button>
          <button style={S.tab(activeTab === 'tutorials')} onClick={() => setActiveTab('tutorials')}>Tutorials</button>
        </div>

        {/* ── Users tab ── */}
        {activeTab === 'users' && (
          <div style={S.section}>
            <div style={S.sectionHeader}>
              <span style={S.sectionTitle}>User Management</span>
              <button
                style={S.refreshBtn}
                onClick={actions.fetchUsers}
                disabled={loading.users}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface2)'; e.currentTarget.style.color = 'var(--text)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--text3)'; }}
              >
                {loading.users ? <Spinner /> : '↺'} Refresh
              </button>
            </div>

            {errors.users && <ErrorBanner message={errors.users} />}

            {loading.users && !users.length
              ? <SectionLoader />
              : <UserTable users={users} actions={actions} />
            }
          </div>
        )}

        {/* ── Reviews tab ── */}
        {activeTab === 'reviews' && (
          <div style={S.section}>
            <div style={S.sectionHeader}>
              <span style={S.sectionTitle}>Review Management</span>
              <button
                style={S.refreshBtn}
                onClick={actions.fetchReviews}
                disabled={loading.reviews}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface2)'; e.currentTarget.style.color = 'var(--text)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--text3)'; }}
              >
                {loading.reviews ? <Spinner /> : '↺'} Refresh
              </button>
            </div>

            {errors.reviews && <ErrorBanner message={errors.reviews} />}

            {loading.reviews && !reviews.length
              ? <SectionLoader />
              : (
                <ReviewTable
                  reviews={reviews}
                  reviewDetails={reviewDetails}
                  loading={loading}
                  errors={errors}
                  actions={actions}
                />
              )
            }
          </div>
        )}

        {/* ── Tutorials tab ── */}
        {activeTab === 'tutorials' && (
          <div style={S.section}>
            <div style={S.sectionHeader}>
              <span style={S.sectionTitle}>Tutorial Management</span>
              <button
                style={S.refreshBtn}
                onClick={actions.fetchTutorials}
                disabled={loading.tutorials}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface2)'; e.currentTarget.style.color = 'var(--text)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--text3)'; }}
              >
                {loading.tutorials ? <Spinner /> : '↺'} Refresh
              </button>
            </div>

            {errors.tutorials && <ErrorBanner message={errors.tutorials} />}

            {loading.tutorials && !tutorials.length
              ? <SectionLoader />
              : (
                <TutorialTable
                  tutorials={tutorials}
                  loading={loading.tutorials}
                  error={errors.tutorials}
                  onCreate={actions.createTutorial}
                  onUpdate={actions.updateTutorial}
                  onDelete={actions.deleteTutorial}
                />
              )
            }
          </div>
        )}
      </div>
    </div>
  );
}
