import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

export default function ResetPasswordPage() {
  const [tokenState, setTokenState] = useState('validating'); // 'validating' | 'valid' | 'expired' | 'invalid'
  const [form,       setForm]       = useState({ password: '', confirm_password: '' });
  const [errors,     setErrors]     = useState(null);
  const [loading,    setLoading]    = useState(false);
  const [done,       setDone]       = useState(false);

  const token = new URLSearchParams(window.location.search).get('token') || '';

  // ── Validate token on mount ───────────────────────────────────────────
  useEffect(() => {
    if (!token) {
      setTokenState('invalid');
      return;
    }
    let cancelled = false;
    fetch('/auth/reset-password/validate', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ token }),
    })
      .then(r => r.json())
      .then(data => {
        if (cancelled) return;
        if (data.valid) {
          setTokenState('valid');
        } else {
          setTokenState(data.reason === 'expired' ? 'expired' : 'invalid');
        }
      })
      .catch(() => {
        if (!cancelled) setTokenState('invalid');
      });
    return () => { cancelled = true; };
  }, [token]);

  const handleChange = (e) =>
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors(null);
    setLoading(true);
    try {
      const res  = await fetch('/auth/reset-password', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ token, ...form }),
      });
      const data = await res.json();
      if (!res.ok) {
        const detail = data.detail;
        setErrors(Array.isArray(detail) ? Object.values(detail) : [String(detail)]);
      } else {
        setDone(true);
        // Small delay so the user sees the success state, then redirect
        setTimeout(() => {
          window.location.href = '/auth/login?toast=password_reset';
        }, 1500);
      }
    } catch {
      setErrors(['Network error. Is the server running?']);
    } finally {
      setLoading(false);
    }
  };

  // ── Render states ─────────────────────────────────────────────────────

  if (tokenState === 'validating') {
    return (
      <div style={styles.page}>
        <div style={styles.card}>
          <p style={styles.sub}>Verifying your reset link…</p>
        </div>
      </div>
    );
  }

  if (tokenState === 'expired') {
    return (
      <div style={styles.page}>
        <div style={styles.card}>
          <h1 style={styles.title}>Link expired</h1>
          <p style={{ ...styles.sub, marginBottom: 'clamp(16px, 3vh, 28px)' }}>
            This reset link has expired. Links are valid for 30 minutes.
          </p>
          <Link to="/auth/forgot-password" style={styles.btnLink}>
            Request a new link
          </Link>
          <p style={styles.footer}>
            <Link to="/auth/login">Back to sign in</Link>
          </p>
        </div>
      </div>
    );
  }

  if (tokenState === 'invalid') {
    return (
      <div style={styles.page}>
        <div style={styles.card}>
          <h1 style={styles.title}>Invalid link</h1>
          <p style={{ ...styles.sub, marginBottom: 'clamp(16px, 3vh, 28px)' }}>
            This reset link is invalid or has already been used.
          </p>
          <Link to="/auth/forgot-password" style={styles.btnLink}>
            Request a new link
          </Link>
          <p style={styles.footer}>
            <Link to="/auth/login">Back to sign in</Link>
          </p>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div style={styles.page}>
        <div style={styles.card}>
          <h1 style={styles.title}>Password reset!</h1>
          <p style={styles.sub}>Redirecting you to sign in…</p>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.title}>Set new password</h1>
        <p style={styles.sub}>Choose a strong password for your account</p>

        <form onSubmit={handleSubmit} style={styles.form}>
          <label style={styles.label}>New password</label>
          <input
            style={styles.input}
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="••••••••"
            required
            autoFocus
          />

          <label style={styles.label}>Confirm new password</label>
          <input
            style={styles.input}
            type="password"
            name="confirm_password"
            value={form.confirm_password}
            onChange={handleChange}
            placeholder="••••••••"
            required
          />

          {errors && (
            <ul style={styles.errors}>
              {errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          )}

          <button style={styles.btn} type="submit" disabled={loading}>
            {loading ? 'Saving…' : 'Set new password'}
          </button>
        </form>

        <p style={styles.footer}>
          <Link to="/auth/login">Back to sign in</Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--bg)',
    padding: 'clamp(12px, 3vw, 24px)',
  },
  card: {
    width: '100%',
    maxWidth: 'clamp(300px, 90vw, 420px)',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-lg)',
    padding: 'clamp(20px, 4vh, 44px) clamp(18px, 4vw, 42px)',
  },
  title: {
    fontSize: 'clamp(16px, 2.2vw, 24px)',
    fontWeight: 700,
    color: 'var(--text)',
    marginBottom: '4px',
  },
  sub: {
    color: 'var(--text2)',
    fontSize: 'clamp(11px, 1.1vw, 14px)',
    marginBottom: 'clamp(16px, 3vh, 30px)',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'clamp(6px, 0.8vh, 10px)',
  },
  label: {
    fontSize: 'clamp(11px, 1vw, 13px)',
    fontWeight: 500,
    color: 'var(--text2)',
    marginTop: 'clamp(4px, 0.6vh, 10px)',
  },
  input: {
    background: 'var(--surface2)',
    border: '1px solid var(--border2)',
    borderRadius: 'var(--radius-sm)',
    color: 'var(--text)',
    fontSize: 'clamp(12px, 1.2vw, 15px)',
    padding: 'clamp(7px, 1vh, 11px) clamp(10px, 1vw, 14px)',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
  },
  errors: {
    color: 'var(--red)',
    fontSize: 'clamp(11px, 1vw, 13px)',
    paddingLeft: '16px',
    marginTop: '4px',
  },
  btn: {
    marginTop: 'clamp(10px, 1.5vh, 20px)',
    background: 'var(--accent)',
    color: '#fff',
    border: 'none',
    borderRadius: 'var(--radius-sm)',
    padding: 'clamp(8px, 1.2vh, 13px)',
    fontSize: 'clamp(12px, 1.2vw, 15px)',
    fontWeight: 600,
    cursor: 'pointer',
    width: '100%',
  },
  btnLink: {
    display: 'block',
    textAlign: 'center',
    background: 'var(--accent)',
    color: '#fff',
    border: 'none',
    borderRadius: 'var(--radius-sm)',
    padding: 'clamp(8px, 1.2vh, 13px)',
    fontSize: 'clamp(12px, 1.2vw, 15px)',
    fontWeight: 600,
    textDecoration: 'none',
    width: '100%',
    boxSizing: 'border-box',
  },
  footer: {
    marginTop: 'clamp(14px, 2vh, 24px)',
    textAlign: 'center',
    fontSize: 'clamp(11px, 1vw, 13px)',
    color: 'var(--text2)',
  },
};
