import React from 'react';
import { useApp } from '../../context/AppContext';
import { Building2, Users, AlertTriangle, BedDouble, History, CheckCircle2, AlertCircle } from 'lucide-react';

export const HospitalOverviewCard: React.FC = () => {
  const { selectedHospital, stats, patients, queue, visits, isConnected } = useApp();

  const registeredPatients = stats?.registeredPatientCount ?? patients.length;
  const activeQueue = stats?.activeQueueSize ?? queue.length;
  const inTreatment =
    stats?.inTreatmentVisits ??
    visits.filter((v) => v.status === 'In Treatment' || (v.status as string) === 'InTreatment').length;
  const totalVisits = stats?.totalVisitsRecorded ?? visits.length;

  return (
    <div className="content-card">
      {/* Header */}
      <div className="card-header" style={{ marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
          <Building2 size={18} style={{ color: 'var(--gold)' }} />
          <h2 className="card-title">Facility Overview</h2>
        </div>
        <span
          className="status-badge"
          style={{
            backgroundColor: isConnected ? 'var(--sage-soft)' : 'var(--danger-soft)',
            color: isConnected ? 'var(--sage)' : 'var(--danger)',
            borderColor: isConnected ? 'var(--sage-border)' : 'var(--danger-border)',
          }}
        >
          {isConnected ? 'Online' : 'Offline'}
        </span>
      </div>

      {/* Selected Hospital Crest */}
      {selectedHospital ? (
        <div style={{ display: 'flex', gap: '14px', alignItems: 'center', marginBottom: '18px' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '12px',
              background: 'linear-gradient(145deg, #0F1420 0%, #1A2340 100%)',
              border: '1px solid rgba(125, 147, 255, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#B4C0FF',
              flexShrink: 0,
            }}
          >
            <Building2 size={24} strokeWidth={1.6} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              className="font-serif"
              style={{ fontWeight: 600, fontSize: '1.2rem', color: 'var(--text-main)', lineHeight: 1.15 }}
            >
              {selectedHospital.name}
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '3px' }}>
              {selectedHospital.city} · <span className="font-mono">ID {selectedHospital.hospitalId}</span>
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--gold)', fontWeight: 600, marginTop: '2px' }}>
              {selectedHospital.totalEmergencyBeds} Emergency Beds
            </div>
          </div>
        </div>
      ) : (
        <div className="surface-inset" style={{ marginBottom: '18px', fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          No medical center currently selected.
        </div>
      )}

      {/* Metric List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.83rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)' }}>
            <Users size={15} style={{ color: 'var(--text-muted)' }} />
            <span>Registered Patients</span>
          </div>
          <span className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--text-main)' }}>
            {registeredPatients}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.83rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)' }}>
            <AlertTriangle size={15} style={{ color: 'var(--danger)' }} />
            <span>Active Queue</span>
          </div>
          <span className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--danger)' }}>
            {activeQueue}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.83rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)' }}>
            <BedDouble size={15} style={{ color: 'var(--sage)' }} />
            <span>In Treatment</span>
          </div>
          <span className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--sage)' }}>
            {inTreatment}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.83rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)' }}>
            <History size={15} style={{ color: 'var(--text-muted)' }} />
            <span>Total Visits</span>
          </div>
          <span className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--text-main)' }}>
            {totalVisits}
          </span>
        </div>
      </div>

      {/* System Status Banner */}
      <div
        style={{
          marginTop: '18px',
          padding: '12px 14px',
          backgroundColor: isConnected ? 'var(--sage-soft)' : 'var(--danger-soft)',
          borderRadius: '10px',
          border: `1px solid ${isConnected ? 'var(--sage-border)' : 'var(--danger-border)'}`,
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <div
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            backgroundColor: 'var(--bg-surface)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            color: isConnected ? 'var(--sage)' : 'var(--danger)',
          }}
        >
          {isConnected ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
        </div>
        <div>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: isConnected ? 'var(--sage)' : 'var(--danger)' }}>
            Engine Telemetry
          </div>
          <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: '1px' }}>
            {isConnected ? 'SQLite & C++17 data structures synchronized' : 'REST API offline · data shown from last sync'}
          </div>
        </div>
      </div>
    </div>
  );
};
