import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { QUICK_DEMO_ACCOUNTS } from '../auth/authService';
import { useTheme } from '../context/ThemeContext';
import {
  HeartPulse,
  Lock,
  User,
  ArrowRight,
  AlertCircle,
  ShieldAlert,
  Sun,
  Moon,
  ArrowLeft,
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { isAuthenticated, login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const fromState = (location.state as { from?: string } | null)?.from;
  const redirectTarget = fromState && fromState !== '/login' ? fromState : '/dashboard';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login(username, password);
      navigate(redirectTarget, { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Sign in failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickLogin = async (demoUsername: string) => {
    setError(null);
    setIsSubmitting(true);
    try {
      await login(demoUsername, 'demo');
      navigate(redirectTarget, { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Sign in failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-main)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '32px 20px',
      }}
    >
      <div style={{ maxWidth: '920px', width: '100%', margin: '0 auto' }}>
        {/* Top bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '26px',
            gap: '12px',
          }}
        >
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              textDecoration: 'none',
              color: 'var(--text-main)',
            }}
          >
            <ArrowLeft size={16} style={{ color: 'var(--text-muted)' }} />
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '9px',
                backgroundColor: '#18202A',
                border: '1px solid rgba(200, 168, 112, 0.35)',
                color: '#C8A870',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <HeartPulse size={18} strokeWidth={1.8} />
            </div>
            <span className="font-serif" style={{ fontSize: '1.35rem', fontWeight: 600 }}>
              SmartER
            </span>
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            className="action-icon-btn"
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>

        {/* Demo Disclaimer Banner */}
        <div
          className="surface-inset"
          style={{
            marginBottom: '20px',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            borderColor: 'var(--gold)',
          }}
        >
          <ShieldAlert size={17} style={{ color: 'var(--gold)', flexShrink: 0 }} />
          <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            <strong style={{ color: 'var(--text-main)' }}>Demo accounts.</strong> Frontend-only login, not production security. Password for all seeded accounts is{' '}
            <code className="id-chip">demo</code>.
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: '22px',
            alignItems: 'stretch',
          }}
        >
          {/* Left: Username & Password Form */}
          <div className="content-card" style={{ padding: '28px' }}>
            <div className="card-label" style={{ marginBottom: '6px' }}>
              Clinical Access
            </div>
            <h1 className="page-title" style={{ marginBottom: '6px' }}>
              Sign in to SmartER
            </h1>
            <p className="card-subtitle" style={{ marginBottom: '20px' }}>
              Access your assigned emergency suite and patient records.
            </p>

            {error && (
              <div
                role="alert"
                style={{
                  marginBottom: '16px',
                  padding: '11px 13px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--danger-soft)',
                  border: '1px solid var(--danger-border)',
                  color: 'var(--danger)',
                  fontSize: '0.82rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label className="form-label" htmlFor="login-username">
                  Username
                </label>
                <div style={{ position: 'relative' }}>
                  <User
                    size={15}
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-subtle)',
                    }}
                  />
                  <input
                    id="login-username"
                    type="text"
                    required
                    autoComplete="username"
                    placeholder="e.g. admin, nurse, doctor, reception"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="form-input"
                    style={{ paddingLeft: '36px' }}
                  />
                </div>
              </div>

              <div>
                <label className="form-label" htmlFor="login-password">
                  Password
                </label>
                <div style={{ position: 'relative' }}>
                  <Lock
                    size={15}
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-subtle)',
                    }}
                  />
                  <input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="Enter demo"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="form-input"
                    style={{ paddingLeft: '36px' }}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary"
                style={{ width: '100%', padding: '11px 18px', marginTop: '4px' }}
              >
                <span>{isSubmitting ? 'Signing in...' : 'Sign in'}</span>
                <ArrowRight size={15} />
              </button>
            </form>
          </div>

          {/* Right: One-Click "Sign in as" Demo Accounts */}
          <div className="content-card" style={{ padding: '28px' }}>
            <div className="card-label" style={{ marginBottom: '6px' }}>
              Quick Role Switch
            </div>
            <h2 className="card-title" style={{ marginBottom: '4px' }}>
              Sign in as
            </h2>
            <p className="card-subtitle" style={{ marginBottom: '16px' }}>
              One-click demo sign-in for each clinical role and facility scope.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {QUICK_DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.id}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleQuickLogin(acct.username)}
                  className="surface-inset"
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-main)' }}>
                        {acct.name}
                      </span>
                      <span className="id-chip">{acct.username}</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {acct.role} ·{' '}
                      {acct.hospitalId ? `Hospital ${acct.hospitalId}` : 'All Hospitals'}
                    </div>
                  </div>
                  <ArrowRight size={15} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
