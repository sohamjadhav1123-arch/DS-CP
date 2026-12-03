import React from 'react';
import { useApp } from '../context/AppContext';
import { BarChart3, Database, Layers, GitCommit, ShieldCheck, Cpu } from 'lucide-react';

export const ReportsPage: React.FC = () => {
  const { stats, queue, patients, visits, selectedHospital, health, isConnected } = useApp();

  const totalBeds = selectedHospital?.totalEmergencyBeds ?? stats?.totalEmergencyBeds ?? 0;
  const activeQueue = stats?.activeQueueSize ?? queue.length;
  const inTreatment =
    stats?.inTreatmentVisits ??
    visits.filter((v) => v.status === 'In Treatment' || (v.status as string) === 'InTreatment').length;
  const discharged =
    stats?.completedVisits ??
    visits.filter((v) => v.status === 'Completed' || v.status === 'Discharged').length;

  const bedLoadPct = totalBeds > 0 ? Math.min(100, Math.round((inTreatment / totalBeds) * 100)) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Editorial Header */}
      <div className="content-card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="card-icon-wrapper icon-blue" style={{ width: '40px', height: '40px' }}>
            <BarChart3 size={20} strokeWidth={1.8} />
          </div>
          <div>
            <h1 className="page-title">Audit &amp; Clinical Analytics</h1>
            <p className="card-subtitle" style={{ marginTop: '4px' }}>
              Live runtime telemetry for {selectedHospital?.name || 'selected medical center'} across all four custom C++17 data structures.
            </p>
          </div>
        </div>
      </div>

      {/* Live Clinical Snapshot */}
      <div className="grid-summary-cards">
        <div className="summary-card">
          <div className="card-label">Registered Patients</div>
          <div className="card-value">{stats?.registeredPatientCount ?? patients.length}</div>
          <div className="card-trend">Hash Table records</div>
        </div>
        <div className="summary-card">
          <div className="card-label">Queue Waiting</div>
          <div className="card-value" style={{ color: activeQueue > 0 ? 'var(--danger)' : 'var(--text-main)' }}>
            {activeQueue}
          </div>
          <div className="card-trend">Min-Heap active nodes</div>
        </div>
        <div className="summary-card">
          <div className="card-label">Treatment Completed</div>
          <div className="card-value" style={{ color: 'var(--sage)' }}>{discharged}</div>
          <div className="card-trend">Of {stats?.totalVisitsRecorded ?? visits.length} recorded</div>
        </div>
        <div className="summary-card">
          <div className="card-label">ER Bed Utilization</div>
          <div className="card-value">{bedLoadPct}%</div>
          <div className="card-trend">
            {inTreatment} of {totalBeds} emergency beds
          </div>
        </div>
      </div>

      {/* DSA Complexity Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
        <div className="content-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', marginBottom: '6px' }}>
            <Layers size={18} style={{ color: 'var(--danger)' }} />
            <h3 className="card-title" style={{ fontSize: '1.1rem' }}>Min-Heap</h3>
          </div>
          <p className="card-subtitle">Emergency Priority Queue</p>
          <div style={{ marginTop: '14px', fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Active Nodes</span>
              <strong className="font-mono" style={{ color: 'var(--text-main)' }}>{queue.length}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Peek Top Priority</span>
              <strong className="font-mono" style={{ color: 'var(--text-main)' }}>O(1)</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Pop / Extract Min</span>
              <strong className="font-mono" style={{ color: 'var(--text-main)' }}>O(log n)</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Reheapify Triage</span>
              <strong className="font-mono" style={{ color: 'var(--text-main)' }}>O(log n)</strong>
            </div>
          </div>
        </div>

        <div className="content-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', marginBottom: '6px' }}>
            <Database size={18} style={{ color: 'var(--info)' }} />
            <h3 className="card-title" style={{ fontSize: '1.1rem' }}>Hash Table</h3>
          </div>
          <p className="card-subtitle">Patient Registry</p>
          <div style={{ marginTop: '14px', fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Registered Records</span>
              <strong className="font-mono" style={{ color: 'var(--text-main)' }}>{patients.length}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Average Lookup</span>
              <strong className="font-mono" style={{ color: 'var(--text-main)' }}>O(1)</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Collision Strategy</span>
              <strong style={{ color: 'var(--text-main)' }}>Separate Chaining</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Auto-Rehashing</span>
              <strong className="font-mono" style={{ color: 'var(--text-main)' }}>LF &gt; 0.75</strong>
            </div>
          </div>
        </div>

        <div className="content-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', marginBottom: '6px' }}>
            <GitCommit size={18} style={{ color: 'var(--sage)' }} />
            <h3 className="card-title" style={{ fontSize: '1.1rem' }}>Binary Search Tree</h3>
          </div>
          <p className="card-subtitle">Sorted Traversal Index</p>
          <div style={{ marginTop: '14px', fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Indexed Nodes</span>
              <strong className="font-mono" style={{ color: 'var(--text-main)' }}>{patients.length}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Search Complexity</span>
              <strong className="font-mono" style={{ color: 'var(--text-main)' }}>O(h)</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>In-Order Traversal</span>
              <strong className="font-mono" style={{ color: 'var(--text-main)' }}>O(n)</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Ordering Key</span>
              <strong style={{ color: 'var(--text-main)' }}>Patient ID</strong>
            </div>
          </div>
        </div>

        <div className="content-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', marginBottom: '6px' }}>
            <Cpu size={18} style={{ color: 'var(--gold)' }} />
            <h3 className="card-title" style={{ fontSize: '1.1rem' }}>Linked List</h3>
          </div>
          <p className="card-subtitle">Patient Visit History</p>
          <div style={{ marginTop: '14px', fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Visits Recorded</span>
              <strong className="font-mono" style={{ color: 'var(--text-main)' }}>{visits.length}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Append Complexity</span>
              <strong className="font-mono" style={{ color: 'var(--text-main)' }}>O(1) / O(n)</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Node Overhead</span>
              <strong style={{ color: 'var(--text-main)' }}>1 Next Ptr</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Ordering</span>
              <strong style={{ color: 'var(--text-main)' }}>Chronological</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Persistence and Live Telemetry */}
      <div className="content-card" style={{ padding: '22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
          <ShieldCheck size={19} style={{ color: 'var(--sage)' }} />
          <h2 className="card-title">Persistence &amp; Runtime Health</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', fontSize: '0.82rem' }}>
          <div className="surface-inset">
            <div style={{ fontWeight: 700, color: 'var(--text-main)', marginBottom: '4px' }}>
              SQLite Storage Engine
            </div>
            <div style={{ color: 'var(--text-muted)' }}>
              {health?.databaseConnected
                ? 'Connected to SQLite persistent store (smarter.db) with state preserved across restarts.'
                : isConnected
                ? 'Operating in in-memory mode.'
                : 'Backend API currently offline; persistence status unavailable.'}
            </div>
          </div>
          <div className="surface-inset">
            <div style={{ fontWeight: 700, color: 'var(--text-main)', marginBottom: '4px' }}>
              C++17 REST Microservice
            </div>
            <div style={{ color: 'var(--text-muted)' }}>
              Status: <strong style={{ color: isConnected ? 'var(--sage)' : 'var(--danger)' }}>{health?.status || (isConnected ? 'Healthy' : 'Offline')}</strong>{' '}
              · Version <span className="font-mono">{health?.version || '—'}</span> · Hospitals:{' '}
              <span className="font-mono">{health?.hospitalCount ?? 0}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
