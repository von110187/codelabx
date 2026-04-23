import React, { useRef, useState } from 'react';
import { updateUsername } from '../../../../shared/api';

function UserMenu({ user }) {
  const [userPanelOpen, setUserPanelOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [username, setUsername] = useState(user?.username || '');
  // savedUsername tracks the last persisted value — only updated on successful save
  const [savedUsername, setSavedUsername] = useState(user?.username || '');

  // Sync both states when user prop loads (it arrives async from context)
  React.useEffect(() => {
    if (user?.username) {
      setUsername(user.username);
      setSavedUsername(user.username);
    }
  }, [user?.username]);
  const [usernameFeedback, setUsernameFeedback] = useState('');
  const [savingUsername, setSavingUsername] = useState(false);

  const userPanelRef = useRef(null);
  const profilePanelRef = useRef(null);
  const userBtnRef = useRef(null);

  React.useEffect(() => {
    function handler(e) {
      if (
        !userPanelRef.current?.contains(e.target) &&
        !profilePanelRef.current?.contains(e.target) &&
        !userBtnRef.current?.contains(e.target)
      ) {
        setUserPanelOpen(false);
        setProfileOpen(false);
      }
    }
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  async function saveUsername() {
    if (!username.trim()) return;
    setSavingUsername(true);
    try {
      await updateUsername(username);
      setSavedUsername(username); // commit to footer only on success
      setUsernameFeedback('✓ Saved');
      setTimeout(() => {
        setUsernameFeedback('');
        setProfileOpen(false);
        setUserPanelOpen(false);
        setSavingUsername(false);
      }, 1000);
    } catch (err) {
      setUsernameFeedback(err.message || 'Error saving username.');
      setSavingUsername(false);
    }
  }

  async function handleLogout() {
    try {
      await fetch('/auth/logout', { method: 'POST', credentials: 'include' });
    } finally {
      window.location.href = '/auth/login';
    }
  }

  return (
    <>
      <div className="sidebar-footer" id="sidebarFooter">
        <button
          ref={userBtnRef}
          className={`user-menu-btn${userPanelOpen || profileOpen ? ' active' : ''}`}
          onClick={() => { setUserPanelOpen(p => !p); setProfileOpen(false); }}
        >
          <span className="user-avatar">{(savedUsername || '?')[0].toUpperCase()}</span>
          <span className="user-name">{savedUsername}</span>
          <span className="user-menu-chevron">⌃</span>
        </button>
      </div>

      {userPanelOpen && !profileOpen && (
        <div ref={userPanelRef} className="user-panel" style={{ position: 'fixed', bottom: '56px', left: '8px' }}>
          <div className="user-panel-header">
            <div className="user-panel-name">{savedUsername}</div>
            <div className="user-panel-email">{user?.email}</div>
          </div>
          {user?.is_admin && (
            <>
              <a href="/admin" className="user-panel-item user-panel-admin">
                <span className="user-panel-item-icon">⚙</span> Admin Dashboard
              </a>
              <div className="user-panel-divider" />
            </>
          )}
          <button className="user-panel-item" onClick={(e) => { e.stopPropagation(); setProfileOpen(true); setUserPanelOpen(false); }}>
            <span className="user-panel-item-icon">👤</span> Profile
          </button>
          <button className="user-panel-item user-panel-logout" onClick={handleLogout}>
            <span className="user-panel-item-icon">⏻</span> Log out
          </button>
        </div>
      )}

      {profileOpen && (
        <div ref={profilePanelRef} className="profile-panel" style={{ position: 'fixed', bottom: '56px', left: '8px' }}>
          <div className="profile-panel-header">
            <button className="profile-panel-back" onClick={(e) => { e.stopPropagation(); setUsername(savedUsername); setProfileOpen(false); setUserPanelOpen(true); }} title="Back">‹</button>
            <span className="profile-panel-title">Profile</span>
          </div>
          <div className="profile-panel-body">
            <label className="profile-panel-label" htmlFor="usernameInput">Username</label>
            <input
              id="usernameInput"
              type="text"
              className="username-input"
              value={username}
              maxLength={30}
              onChange={e => setUsername(e.target.value)}
            />
            {usernameFeedback && (
              <span className="username-feedback" style={{ color: usernameFeedback.startsWith('✓') ? '#22c55e' : '#f87171' }}>
                {usernameFeedback}
              </span>
            )}
            <div className="profile-panel-actions">
              <button className="btn-cancel-username" onClick={() => { setUsername(savedUsername); setProfileOpen(false); }}>← Back</button>
              <button className="btn-save-username" onClick={saveUsername} disabled={savingUsername}>Save</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default React.memo(UserMenu);
