import { useState } from 'react';
import { Link } from 'react-router-dom';

export default function ForgotPasswordPage() {
  const [email,     setEmail]     = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/auth/forgot-password', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      if (res.status === 429) {
        const data = await res.json();
        setError(data.detail || 'Too many requests. Please wait before trying again.');
        return;
      }
      // Always show the generic confirmation — never reveal if email exists
      setSubmitted(true);
    } catch {
      setError('Network error. Is the server running?');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.title}>Reset password</h1>
        <p style={styles.sub}>Enter your email to receive a reset link</p>

        {submitted ? (
          <div style={styles.confirmation}>
            <p style={styles.confirmationText}>
              If that email is registered, you'll receive a reset link shortly.
              Check your inbox — the link expires in 30 minutes.
            </p>
            <p style={styles.confirmationHint}>
              Didn't receive it? Check your spam folder or{' '}
              <span
                style={styles.resendLink}
                onClick={() => { setSubmitted(false); setEmail(''); }}
              >
                try again
              </span>
              .
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={styles.form}>
            <label style={styles.label}>Email</label>
            <input
              style={styles.input}
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoFocus
            />

            {error && <p style={styles.error}>{error}</p>}

            <button style={styles.btn} type="submit" disabled={loading}>
              {loading ? 'Sending…' : 'Send reset link'}
            </button>
          </form>
        )}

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
  confirmation: {
    marginBottom: 'clamp(10px, 1.5vh, 20px)',
  },
  confirmationText: {
    fontSize: 'clamp(12px, 1.1vw, 14px)',
    color: 'var(--text)',
    lineHeight: 1.6,
    marginBottom: '12px',
  },
  confirmationHint: {
    fontSize: 'clamp(11px, 1vw, 13px)',
    color: 'var(--text2)',
    lineHeight: 1.6,
  },
  resendLink: {
    color: 'var(--accent)',
    cursor: 'pointer',
    textDecoration: 'underline',
  },
  footer: {
    marginTop: 'clamp(14px, 2vh, 24px)',
    textAlign: 'center',
    fontSize: 'clamp(11px, 1vw, 13px)',
    color: 'var(--text2)',
  },
};
