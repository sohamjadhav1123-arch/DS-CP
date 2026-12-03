import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../auth/AuthContext';
import {
  LayoutDashboard,
  AlertTriangle,
  Users,
  History,
  PlusCircle,
  Building2,
  BarChart3,
  Settings,
  HeartPulse,
  ShieldCheck,
  UserCog,
  X,
} from 'lucide-react';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

interface NavRouteItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
  badge?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = false, onClose }) => {
  const { queue, isConnected } = useApp();
  const { user, canAccessRoute, can } = useAuth();
  const navigate = useNavigate();
  const canRecordVisit = can('visits:record');

  const clinicalNav: NavRouteItem[] = [
    { to: '/dashboard', label: 'Clinical Overview', icon: <LayoutDashboard size={17} />, end: true },
    {
      to: '/dashboard/queue',
      label: 'Emergency Queue',
      icon: <AlertTriangle size={17} />,
      badge: queue.length > 0 ? queue.length : undefined,
    },
    { to: '/patients', label: 'Patient Registry', icon: <Users size={17} /> },
    { to: '/visits', label: 'Visit History', icon: <History size={17} /> },
  ].filter((item) => canAccessRoute(item.to));

  const adminNav: NavRouteItem[] = [
    { to: '/hospitals', label: 'Medical Centers', icon: <Building2 size={17} /> },
    { to: '/reports', label: 'Audit & Analytics', icon: <BarChart3 size={17} /> },
    { to: '/staff', label: 'Staff & Access', icon: <UserCog size={17} /> },
    { to: '/settings', label: 'Preferences', icon: <Settings size={17} /> },
  ].filter((item) => canAccessRoute(item.to));

  return (
    <>
      {/* Mobile drawer backdrop */}
      <div
        className={`sidebar-backdrop ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className={`sidebar ${isOpen ? 'open' : ''}`} aria-label="Primary Navigation">
        {/* Brand Header */}
        <div className="sidebar-brand">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <Link
              to="/"
              onClick={onClose}
              style={{ display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}
              title="Return to SmartER Home"
            >
              <div className="sidebar-emblem">
                <HeartPulse size={20} strokeWidth={1.8} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span className="sidebar-wordmark">SmartER</span>
                <span className="sidebar-kicker">Private Clinical Suite</span>
              </div>
            </Link>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="mobile-menu-btn action-icon-btn"
                style={{
                  width: '30px',
                  height: '30px',
                  backgroundColor: 'rgba(255,255,255,0.06)',
                  borderColor: 'rgba(255,255,255,0.1)',
                  color: '#CBD5E1',
                }}
                aria-label="Close navigation menu"
              >
                <X size={15} />
              </button>
            )}
          </div>
          <p className="sidebar-sub">
            Emergency Triage &amp; Concierge Patient Records
          </p>
          {user && (
            <div
              style={{
                marginTop: '10px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '3px 9px',
                borderRadius: '999px',
                fontSize: '0.68rem',
                fontWeight: 600,
                letterSpacing: '0.04em',
                backgroundColor: 'rgba(200, 168, 112, 0.14)',
                border: '1px solid rgba(200, 168, 112, 0.28)',
                color: '#E6D2AE',
              }}
            >
              <span>Role: {user.role}</span>
            </div>
          )}
        </div>

        {/* Clinical Navigation */}
        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Clinical Care</div>
          {clinicalNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) => `nav-pill ${isActive ? 'active' : ''}`}
              style={{ textDecoration: 'none' }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                <span style={{ display: 'inline-flex', opacity: 0.88 }}>{item.icon}</span>
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
            </NavLink>
          ))}

          {canRecordVisit && (
            <button
              type="button"
              onClick={() => {
                navigate('/visits?new=1');
                onClose?.();
              }}
              className="nav-pill"
              style={{ width: '100%', textAlign: 'left', border: 'none', background: 'transparent' }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                <span style={{ display: 'inline-flex', opacity: 0.88 }}>
                  <PlusCircle size={17} />
                </span>
                <span>Add Clinical Visit</span>
              </span>
            </button>
          )}

          {adminNav.length > 0 && (
            <>
              <div className="sidebar-section-label" style={{ marginTop: '18px' }}>
                Administration
              </div>
              {adminNav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className={({ isActive }) => `nav-pill ${isActive ? 'active' : ''}`}
                  style={{ textDecoration: 'none' }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                    <span style={{ display: 'inline-flex', opacity: 0.88 }}>{item.icon}</span>
                    <span>{item.label}</span>
                  </span>
                </NavLink>
              ))}
            </>
          )}
        </nav>

        {/* Quiet Editorial Footer Card */}
        <div className="sidebar-footer">
          <div className="sidebar-card">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
              <div
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(200, 168, 112, 0.14)',
                  border: '1px solid rgba(200, 168, 112, 0.22)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  color: '#D7BA84',
                }}
              >
                <ShieldCheck size={15} />
              </div>
              <div>
                <div style={{ fontWeight: 600, color: '#F2EFE9', fontSize: '0.8rem' }}>
                  Measured Care
                </div>
                <div style={{ color: '#8F99A5', fontSize: '0.72rem', marginTop: '1px', lineHeight: 1.35 }}>
                  Precision triage &amp; continuous medical history
                </div>
              </div>
            </div>

            <div
              style={{
                marginTop: '4px',
                paddingTop: '8px',
                borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '0.7rem',
                color: '#8F99A5',
              }}
            >
              <span>Engine Status</span>
              <span
                style={{
                  color: isConnected ? '#70C1A5' : '#E08080',
                  fontWeight: 600,
                }}
              >
                {isConnected ? 'Operational' : 'Standby'}
              </span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
