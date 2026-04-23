import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';

export default function LoginPage() {
  const navigate = useNavigate();
  const [form, setForm]     = useState({ email: '', password: '' });
  const [error, setError]   = useState(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(typeof data.detail === 'string' ? data.detail : 'Login failed.');
      } else {
        // Force a full reload so AppContext re-bootstraps with the new session cookie
        window.location.href = '/';
      }
    } catch {
      setError('Network error. Is the server running?');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.title}>Code Reviewer</h1>
        <p style={styles.sub}>Sign in to your account</p>

        <form onSubmit={handleSubmit} style={styles.form}>
          <label style={styles.label}>Email</label>
          <input
            style={styles.input}
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="you@example.com"
            required
            autoFocus
          />

          <label style={styles.label}>Password</label>
          <input
            style={styles.input}
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="••••••••"
            required
          />

          <div style={styles.forgotRow}>
            <Link to="/auth/forgot-password" style={styles.forgotLink}>Forgot password?</Link>
          </div>

          {error && <p style={styles.error}>{error}</p>}

          <button style={styles.btn} type="submit" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p style={styles.footer}>
          No account?{' '}
          <Link to="/auth/register">Register</Link>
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
  error: {
    color: 'var(--red)',
    fontSize: 'clamp(11px, 1vw, 13px)',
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
  footer: {
    marginTop: 'clamp(14px, 2vh, 24px)',
    textAlign: 'center',
    fontSize: 'clamp(11px, 1vw, 13px)',
    color: 'var(--text2)',
  },
  forgotRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: '2px',
  },
  forgotLink: {
    fontSize: 'clamp(11px, 1vw, 13px)',
    color: 'var(--accent)',
    textDecoration: 'none',
  },
};