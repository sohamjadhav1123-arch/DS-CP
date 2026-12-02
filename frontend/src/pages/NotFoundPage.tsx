import React from 'react';
import { Link } from 'react-router';
import { HeartPulse, ArrowLeft, LayoutDashboard } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--bg-app)',
        color: 'var(--text-main)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 20px',
      }}
    >
      <div
        className="content-card"
        style={{
          maxWidth: '520px',
          width: '100%',
          padding: '44px 36px',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: '52px',
            height: '52px',
            borderRadius: '14px',
            backgroundColor: 'var(--gold-soft)',
            border: '1px solid var(--gold)',
            color: 'var(--gold)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 18px auto',
          }}
        >
          <HeartPulse size={24} strokeWidth={1.7} />
        </div>

        <div
          className="font-mono"
          style={{
            fontSize: '0.75rem',
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: 'var(--gold)',
            marginBottom: '8px',
          }}
        >
          Error 404 · Route Not Found
        </div>

        <h1 className="page-title" style={{ fontSize: '2.1rem', marginBottom: '10px' }}>
          This wing is quiet.
        </h1>

        <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '26px', lineHeight: 1.6 }}>
          The clinical route you requested does not exist or has been moved. Return to the overview or open the live triage dashboard.
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <Link to="/" className="btn-secondary" style={{ textDecoration: 'none' }}>
            <ArrowLeft size={15} />
            <span>Back to Home</span>
          </Link>
          <Link to="/dashboard" className="btn-primary" style={{ textDecoration: 'none' }}>
            <LayoutDashboard size={15} />
            <span>Open Dashboard</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
