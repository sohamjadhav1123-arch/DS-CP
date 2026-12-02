import React from 'react';
import { useApp } from '../../context/AppContext';
import { Users, AlertTriangle, BedDouble, CheckCircle2 } from 'lucide-react';

export const SummaryCards: React.FC = () => {
  const { stats, queue, patients, visits, isInitialLoading } = useApp();

  const totalPatients = stats?.registeredPatientCount ?? patients.length;
  const waitingER = stats?.activeQueueSize ?? queue.length;
  const inTreatment =
    stats?.inTreatmentVisits ??
    visits.filter((v) => v.status === 'In Treatment' || (v.status as string) === 'InTreatment').length;
  const dischargedCount =
    stats?.completedVisits ??
    visits.filter((v) => v.status === 'Completed' || v.status === 'Discharged').length;
  const totalVisits = stats?.totalVisitsRecorded ?? visits.length;

  const formatVal = (n: number) => (isInitialLoading && !stats ? '—' : n);

  return (
    <section className="grid-summary-cards" aria-label="Key Clinical Metrics">
      {/* Total Patients */}
      <div className="summary-card">
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <div className="card-label">Registered Patients</div>
            <div className="card-value">{formatVal(totalPatients)}</div>
            <div className="card-trend">
              <span>Hash Table &amp; BST index</span>
            </div>
          </div>
          <div className="card-icon-wrapper icon-blue">
            <Users size={19} strokeWidth={1.8} />
          </div>
        </div>
      </div>

      {/* Waiting in ER */}
      <div className={`summary-card ${waitingER > 0 ? 'alert-tint' : ''}`}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <div className="card-label">Waiting in ER</div>
            <div className="card-value" style={{ color: waitingER > 0 ? 'var(--danger)' : 'var(--text-main)' }}>
              {formatVal(waitingER)}
            </div>
            <div className={`card-trend ${waitingER > 0 ? 'trend-down' : ''}`}>
              <span>{waitingER > 0 ? 'Prioritized in Min-Heap' : 'Emergency queue clear'}</span>
            </div>
          </div>
          <div className="card-icon-wrapper icon-danger">
            <AlertTriangle size={19} strokeWidth={1.8} />
          </div>
        </div>
      </div>

      {/* In Treatment */}
      <div className={`summary-card ${inTreatment > 0 ? 'sage-tint' : ''}`}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <div className="card-label">In Treatment</div>
            <div className="card-value" style={{ color: inTreatment > 0 ? 'var(--sage)' : 'var(--text-main)' }}>
              {formatVal(inTreatment)}
            </div>
            <div className={`card-trend ${inTreatment > 0 ? 'trend-up' : ''}`}>
              <span>Active clinical care</span>
            </div>
          </div>
          <div className="card-icon-wrapper icon-sage">
            <BedDouble size={19} strokeWidth={1.8} />
          </div>
        </div>
      </div>

      {/* Discharged */}
      <div className="summary-card">
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <div className="card-label">Discharged</div>
            <div className="card-value">{formatVal(dischargedCount)}</div>
            <div className="card-trend">
              <span>Of {totalVisits} total visit(s)</span>
            </div>
          </div>
          <div className="card-icon-wrapper icon-purple">
            <CheckCircle2 size={19} strokeWidth={1.8} />
          </div>
        </div>
      </div>
    </section>
  );
};
