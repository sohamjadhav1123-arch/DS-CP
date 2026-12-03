import React from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../context/AppContext';
import { WelcomeBanner } from '../components/layout/WelcomeBanner';
import { SummaryCards } from '../components/dashboard/SummaryCards';
import { EmergencyQueueTable } from '../components/dashboard/EmergencyQueueTable';
import { RecentPatientsTable } from '../components/dashboard/RecentPatientsTable';
import { HospitalOverviewCard } from '../components/dashboard/HospitalOverviewCard';
import { PatientDistributionChart } from '../components/dashboard/PatientDistributionChart';
import { QuickActionsCard } from '../components/dashboard/QuickActionsCard';
import { AlertCircle, RefreshCw, Server, Plus } from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const {
    isConnected,
    isInitialLoading,
    hospitals,
    refreshAll,
    isRefreshing,
    lastErrorMessage,
  } = useApp();
  const navigate = useNavigate();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', width: '100%' }}>
      {/* Backend Disconnected Notice Banner if server is unreachable */}
      {!isConnected && !isInitialLoading && (
        <div className="offline-banner" role="alert">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              className="card-icon-wrapper icon-danger"
              style={{ width: '36px', height: '36px', border: 'none' }}
            >
              <AlertCircle size={18} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--danger)' }}>
                Backend REST API Server Offline
              </div>
              <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {lastErrorMessage || 'Cannot reach http://127.0.0.1:8080/api/v1. Launch smarter_server.exe to resume live clinical syncing.'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refreshAll()}
            disabled={isRefreshing}
            className="btn-secondary"
            style={{ fontSize: '0.8125rem', padding: '7px 14px' }}
          >
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
            <span>Retry Connection</span>
          </button>
        </div>
      )}

      {/* Zero Hospitals State if database is empty */}
      {isConnected && hospitals.length === 0 && !isInitialLoading && (
        <div className="notice-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Server size={20} style={{ color: 'var(--info)' }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--info)' }}>
                No Medical Centers Registered
              </div>
              <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Create your first hospital facility to initialize its Emergency Min-Heap and Patient Registry.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/hospitals')}
            className="btn-primary"
            style={{ fontSize: '0.8125rem', padding: '7px 14px' }}
          >
            <Plus size={14} />
            <span>Add Medical Center</span>
          </button>
        </div>
      )}

      {/* 1. Editorial Welcome Banner */}
      <WelcomeBanner />

      {/* 2. Top Summary Metric Cards (with skeleton loader on initial fetch) */}
      {isInitialLoading ? (
        <div className="grid-summary-cards" aria-busy="true" aria-label="Loading clinical metrics">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="content-card" style={{ padding: '20px' }}>
              <div className="skeleton" style={{ height: '14px', width: '48%', marginBottom: '12px' }} />
              <div className="skeleton" style={{ height: '30px', width: '36%', marginBottom: '10px' }} />
              <div className="skeleton" style={{ height: '12px', width: '65%' }} />
            </div>
          ))}
        </div>
      ) : (
        <SummaryCards />
      )}

      {/* 3. Main Dashboard Split Grid */}
      <div className="grid-dashboard-main">
        {/* Left Column (Clinical Tables) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', minWidth: 0 }}>
          <EmergencyQueueTable limit={5} showViewAll={true} />
          <RecentPatientsTable limit={4} showViewAll={true} />
        </div>

        {/* Right Column (Facility, Distribution, Concierge Actions) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', minWidth: 0 }}>
          <HospitalOverviewCard />
          <PatientDistributionChart />
          <QuickActionsCard />
        </div>
      </div>
    </div>
  );
};
