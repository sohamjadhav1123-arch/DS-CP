import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../auth/AuthContext';
import {
  Building2,
  ChevronDown,
  Bell,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Sun,
  Moon,
  Menu,
  LogOut,
  Lock,
} from 'lucide-react';

interface TopNavbarProps {
  onOpenMobileNav?: () => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({ onOpenMobileNav }) => {
  const {
    hospitals,
    selectedHospitalId,
    selectedHospital,
    setSelectedHospitalId,
    isConnected,
    isRefreshing,
    unreadAlertCount,
    queue,
    refreshAll,
    confirmDiscardPrescription,
    closePrescriptionModal,
  } = useApp();
  const navigate = useNavigate();

  const { theme, toggleTheme } = useTheme();
  const { user, logout, can, canAccessRoute } = useAuth();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const canSwitchHospital = can('hospitals:switch');
  const initials = (user?.name || 'ST')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
  const hospitalLabel = user?.hospitalId
    ? selectedHospital
      ? `${selectedHospital.name} (${selectedHospital.hospitalId})`
      : `Hospital ${user.hospitalId}`
    : selectedHospital
      ? `${selectedHospital.name} (${selectedHospital.hospitalId}) · All Access`
      : 'All Hospitals';

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowNotifications(false);
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const criticalPatients = queue.filter((q) => q.triageLevel <= 2).slice(0, 3);

  return (
    <header className="top-navbar">
      {/* Left: Mobile Menu + Hospital Selector + Refresh */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="mobile-menu-btn action-icon-btn"
            aria-label="Open navigation menu"
          >
            <Menu size={18} />
          </button>
        )}

        <div className="hospital-dropdown-container" title={canSwitchHospital ? 'Switch active medical center' : 'Facility locked to your assigned hospital'}>
          <Building2 size={16} style={{ color: 'var(--gold)', flexShrink: 0 }} />
          <select
            className="hospital-select"
            aria-label="Select hospital facility"
            value={selectedHospitalId}
            disabled={!canSwitchHospital}
            onChange={(e) => {
              if (canSwitchHospital) {
                setSelectedHospitalId(e.target.value);
              }
            }}
          >
            {hospitals.map((h) => (
              <option key={h.hospitalId} value={h.hospitalId}>
                {h.name} ({h.hospitalId})
              </option>
            ))}
            {hospitals.length === 0 && (
              <option value="">No Hospitals Configured</option>
            )}
          </select>
          {canSwitchHospital ? (
            <ChevronDown
              size={14}
              style={{ color: 'var(--text-muted)', pointerEvents: 'none', marginLeft: '-12px', flexShrink: 0 }}
            />
          ) : (
            <Lock
              size={13}
              style={{ color: 'var(--text-muted)', pointerEvents: 'none', marginLeft: '-10px', flexShrink: 0 }}
            />
          )}
        </div>

        <button
          type="button"
          onClick={() => void refreshAll()}
          disabled={isRefreshing}
          className="action-icon-btn"
          title="Refresh clinical data"
          aria-label="Refresh clinical data"
        >
          <RefreshCw size={15} className={isRefreshing ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Right Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {/* Live API Connection Indicator */}
        <div className="api-pill" title="C++17 REST API Status">
          <span className={`pulse-dot ${isConnected ? 'online' : 'offline'}`} />
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-main)' }}>
              {isConnected ? 'API Connected' : 'API Offline'}
            </span>
            <span
              className="api-pill-url font-mono"
              style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}
            >
              127.0.0.1:8080/api/v1
            </span>
          </div>
        </div>

        {/* Light / Dark Mode Switcher */}
        <button
          type="button"
          onClick={toggleTheme}
          className="action-icon-btn"
          title={theme === 'light' ? 'Switch to dark sanctuary mode' : 'Switch to light alabaster mode'}
          aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
        >
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>

        {/* Notifications */}
        <div ref={notifRef} style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => {
              setShowNotifications((v) => !v);
              setShowProfileMenu(false);
            }}
            className="action-icon-btn"
            style={{ position: 'relative' }}
            aria-label="Priority alerts"
            aria-expanded={showNotifications}
          >
            <Bell size={16} />
            {unreadAlertCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: '-4px',
                  right: '-4px',
                  backgroundColor: 'var(--danger)',
                  color: '#FFFFFF',
                  borderRadius: '50%',
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  minWidth: '17px',
                  height: '17px',
                  padding: '0 4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '2px solid var(--bg-surface)',
                }}
              >
                {unreadAlertCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="popover-panel">
              <div
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                  borderBottom: '1px solid var(--border-subtle)',
                  paddingBottom: '9px',
                  marginBottom: '10px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>Clinical Priority Alerts</span>
                <span style={{ color: unreadAlertCount > 0 ? 'var(--danger)' : 'var(--sage)', fontSize: '0.75rem' }}>
                  {unreadAlertCount} Urgent
                </span>
              </div>

              {unreadAlertCount > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.78rem' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <AlertCircle size={15} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: '2px' }} />
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {unreadAlertCount} patient(s) in queue with Critical or Emergency triage status.
                    </span>
                  </div>
                  {criticalPatients.map((p) => (
                    <div
                      key={p.patientId}
                      className="surface-inset"
                      style={{
                        padding: '8px 10px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span style={{ fontWeight: 600 }}>{p.patientName}</span>
                      <span className="id-chip">Triage {p.triageLevel}</span>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ width: '100%', padding: '6px 10px', fontSize: '0.76rem', marginTop: '4px' }}
                    onClick={() => {
                      navigate('/dashboard/queue');
                      setShowNotifications(false);
                    }}
                  >
                    Open Emergency Queue
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', color: 'var(--sage)', fontSize: '0.78rem' }}>
                  <CheckCircle2 size={16} />
                  <span>No critical triage alerts. Queue is calm.</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* User Profile Badge */}
        <div ref={profileRef} style={{ position: 'relative' }}>
          <button
            type="button"
            className="user-profile-badge"
            onClick={() => {
              setShowProfileMenu((v) => !v);
              setShowNotifications(false);
            }}
            aria-label="Staff profile menu"
            aria-expanded={showProfileMenu}
          >
            <div className="avatar-circle">{initials}</div>
            <div className="user-profile-meta" style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', lineHeight: 1.2 }}>
                {user?.name || 'Staff'}
              </span>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                {user?.role || 'Guest'}
              </span>
            </div>
            <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
          </button>

          {showProfileMenu && (
            <div className="popover-panel" style={{ width: '260px' }}>
              <div style={{ paddingBottom: '10px', borderBottom: '1px solid var(--border-subtle)', marginBottom: '10px' }}>
                <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-main)' }}>
                  {user?.name || 'Staff'}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--gold)', fontWeight: 600, marginTop: '2px' }}>
                  {user?.role || 'Guest'}
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {hospitalLabel}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '7px 12px', fontSize: '0.78rem' }}
                  onClick={() => {
                    toggleTheme();
                    setShowProfileMenu(false);
                  }}
                >
                  {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
                  <span>{theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}</span>
                </button>
                {canAccessRoute('/settings') && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ width: '100%', justifyContent: 'flex-start', padding: '7px 12px', fontSize: '0.78rem' }}
                    onClick={() => {
                      navigate('/settings');
                      setShowProfileMenu(false);
                    }}
                  >
                    <span>System Preferences</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn-danger"
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '7px 12px', fontSize: '0.78rem', marginTop: '4px' }}
                  onClick={async () => {
                    if (!confirmDiscardPrescription()) return;
                    closePrescriptionModal();
                    setShowProfileMenu(false);
                    await logout();
                    navigate('/login', { replace: true });
                  }}
                >
                  <LogOut size={14} />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
