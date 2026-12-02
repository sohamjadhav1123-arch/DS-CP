import React from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { ShieldOff, ArrowLeft } from 'lucide-react';

export const NotAllowedPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div
      className="content-card"
      style={{
        maxWidth: '560px',
        margin: '48px auto',
        padding: '36px',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '14px',
      }}
    >
      <div
        className="card-icon-wrapper icon-danger"
        style={{ width: '54px', height: '54px', borderRadius: '14px' }}
      >
        <ShieldOff size={26} />
      </div>

      <div className="card-label">Access Restricted</div>
      <h1 className="page-title">Not allowed</h1>
      <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
        Your signed-in role (<strong style={{ color: 'var(--text-main)' }}>{user?.role || 'Guest'}</strong>) does not have permission to open{' '}
        <span className="id-chip">{location.pathname}</span>.
      </p>

      <button
        type="button"
        className="btn-primary"
        style={{ marginTop: '8px' }}
        onClick={() => navigate('/dashboard')}
      >
        <ArrowLeft size={15} />
        <span>Return to Clinical Overview</span>
      </button>
    </div>
  );
};
