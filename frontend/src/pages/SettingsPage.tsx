import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';
import { Settings, Server, RefreshCw, Database, Sun, Moon, RotateCcw } from 'lucide-react';

const DEFAULT_API_URL = 'http://127.0.0.1:8080/api/v1';

export const SettingsPage: React.FC = () => {
  const { isConnected, health, refreshAll, addToast } = useApp();
  const { theme, setTheme } = useTheme();
  const [endpointUrl, setEndpointUrl] = useState(api.baseUrl);
  const [isTesting, setIsTesting] = useState(false);

  const handleSaveEndpoint = () => {
    const trimmed = endpointUrl.trim();
    if (!trimmed) return;
    api.baseUrl = trimmed;
    addToast('info', 'Endpoint Updated', `API base URL set to: ${api.baseUrl}`);
    void refreshAll();
  };

  const handleResetDefault = () => {
    setEndpointUrl(DEFAULT_API_URL);
    api.baseUrl = DEFAULT_API_URL;
    addToast('info', 'Endpoint Reset', `Restored default URL: ${DEFAULT_API_URL}`);
    void refreshAll();
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    try {
      const h = await api.getHealth();
      addToast('success', 'Connection Verified', `Backend v${h.version} responsive with ${h.hospitalCount} hospital(s).`);
      await refreshAll();
    } catch (err: any) {
      addToast('error', 'Connection Failed', err.message);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Editorial Header */}
      <div className="content-card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="card-icon-wrapper icon-purple" style={{ width: '40px', height: '40px' }}>
            <Settings size={20} strokeWidth={1.8} />
          </div>
          <div>
            <h1 className="page-title">Preferences &amp; System Diagnostics</h1>
            <p className="card-subtitle" style={{ marginTop: '4px' }}>
              Configure clinical interface appearance, REST API endpoint, and verify SQLite persistence status.
            </p>
          </div>
        </div>
      </div>

      {/* Appearance & Theme Card */}
      <div className="content-card" style={{ padding: '24px' }}>
        <h2 className="card-title" style={{ marginBottom: '6px' }}>Clinical Interface Theme</h2>
        <p className="card-subtitle" style={{ marginBottom: '16px' }}>
          Choose between warm alabaster daylight or serene obsidian sanctuary styling.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', maxWidth: '560px' }}>
          <button
            type="button"
            onClick={() => setTheme('light')}
            className="surface-inset"
            style={{
              textAlign: 'left',
              cursor: 'pointer',
              borderColor: theme === 'light' ? 'var(--gold)' : 'var(--border-light)',
              borderWidth: theme === 'light' ? '1.5px' : '1px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <div className="card-icon-wrapper icon-purple" style={{ width: '36px', height: '36px' }}>
              <Sun size={17} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-main)' }}>
                Light · Warm Alabaster
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                {theme === 'light' ? 'Active theme' : 'Click to enable'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className="surface-inset"
            style={{
              textAlign: 'left',
              cursor: 'pointer',
              borderColor: theme === 'dark' ? 'var(--gold)' : 'var(--border-light)',
              borderWidth: theme === 'dark' ? '1.5px' : '1px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <div className="card-icon-wrapper icon-blue" style={{ width: '36px', height: '36px' }}>
              <Moon size={17} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-main)' }}>
                Dark · Evening Sanctuary
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                {theme === 'dark' ? 'Active theme' : 'Click to enable'}
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Connection Card */}
      <div className="content-card" style={{ padding: '24px' }}>
        <h2 className="card-title" style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Server size={18} style={{ color: 'var(--gold)' }} />
          <span>C++ REST API Server Connection</span>
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '640px' }}>
          <div>
            <label className="form-label" htmlFor="settings-api-url">Base API URL</label>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <input
                id="settings-api-url"
                type="text"
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                className="form-input font-mono"
                style={{ flex: 1, minWidth: '240px', fontSize: '0.82rem' }}
              />
              <button type="button" onClick={handleSaveEndpoint} className="btn-secondary">
                Apply
              </button>
              <button
                type="button"
                onClick={handleResetDefault}
                className="btn-secondary"
                title="Reset to default C++ endpoint"
              >
                <RotateCcw size={14} />
                <span>Default</span>
              </button>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '6px' }}>
              Default: <span className="font-mono">http://127.0.0.1:8080/api/v1</span> (served by{' '}
              <span className="font-mono">smarter_server.exe</span>)
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={isTesting}
              className="btn-primary"
            >
              <RefreshCw size={14} className={isTesting ? 'animate-spin' : ''} />
              <span>{isTesting ? 'Testing...' : 'Test Connection'}</span>
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem' }}>
              <span className={`pulse-dot ${isConnected ? 'online' : 'offline'}`} />
              <span style={{ fontWeight: 600, color: isConnected ? 'var(--sage)' : 'var(--danger)' }}>
                {isConnected ? 'Backend Live & Responsive' : 'Backend Disconnected'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Server Diagnostic Info */}
      <div className="content-card" style={{ padding: '24px' }}>
        <h2 className="card-title" style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Database size={18} style={{ color: 'var(--gold)' }} />
          <span>Server Health Diagnostic</span>
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px', fontSize: '0.82rem' }}>
          <div className="surface-inset">
            <div style={{ color: 'var(--text-muted)', fontSize: '0.74rem' }}>Status</div>
            <div style={{ fontWeight: 700, color: 'var(--text-main)', marginTop: '3px', textTransform: 'capitalize' }}>
              {health?.status || (isConnected ? 'Healthy' : 'Unreachable')}
            </div>
          </div>
          <div className="surface-inset">
            <div style={{ color: 'var(--text-muted)', fontSize: '0.74rem' }}>API Version</div>
            <div className="font-mono" style={{ fontWeight: 700, color: 'var(--text-main)', marginTop: '3px' }}>
              {health?.version || '—'}
            </div>
          </div>
          <div className="surface-inset">
            <div style={{ color: 'var(--text-muted)', fontSize: '0.74rem' }}>SQLite Persistence</div>
            <div style={{ fontWeight: 700, color: health?.databaseConnected ? 'var(--sage)' : 'var(--text-secondary)', marginTop: '3px' }}>
              {health?.databaseConnected ? 'Connected (smarter.db)' : 'Memory / Offline'}
            </div>
          </div>
          <div className="surface-inset">
            <div style={{ color: 'var(--text-muted)', fontSize: '0.74rem' }}>Active Hospitals</div>
            <div className="font-mono" style={{ fontWeight: 700, color: 'var(--text-main)', marginTop: '3px' }}>
              {health?.hospitalCount ?? 0}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
