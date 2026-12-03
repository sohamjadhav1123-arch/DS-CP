import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../auth/AuthContext';
import { Patient } from '../../types/api';
import { StatusBadge } from '../common/StatusBadge';
import { TriageBadge } from '../common/TriageBadge';
import { Modal } from '../common/Modal';
import { getPrescriptionStateLabel } from '../prescription/PrescriptionView';
import { Users, ArrowRight, MoreVertical, Phone, Heart } from 'lucide-react';

interface RecentPatientsTableProps {
  limit?: number;
  showViewAll?: boolean;
}

const avatarPalette = ['#1E3A5F', '#2D5E4F', '#9A7B4F', '#5B4B8A', '#7B3F3F', '#3B5E7A'];

export const RecentPatientsTable: React.FC<RecentPatientsTableProps> = ({
  limit = 4,
  showViewAll = true,
}) => {
  const { patients, visits, prescriptionSummaries, openPrescriptionModal, openPrescriptionView } = useApp();
  const { user } = useAuth();
  const canViewPrescriptionSummary = user?.role === 'Doctor' || user?.role === 'Triage Nurse';
  const navigate = useNavigate();
  const [inspectPatient, setInspectPatient] = useState<Patient | null>(null);

  const displayedPatients = limit ? patients.slice(0, limit) : patients;

  const getLatestVisit = (patientId: string) => {
    const matching = visits.filter((v) => v.patientId === patientId);
    if (matching.length === 0) return null;
    return matching[matching.length - 1];
  };

  const inspectVisits = inspectPatient
    ? visits.filter((v) => v.patientId === inspectPatient.patientId)
    : [];

  return (
    <div className="content-card">
      {/* Header */}
      <div className="card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="card-icon-wrapper icon-blue" style={{ width: '36px', height: '36px' }}>
            <Users size={17} strokeWidth={1.8} />
          </div>
          <div>
            <h2 className="card-title">Recent Patients</h2>
            <p className="card-subtitle">Active profiles indexed in the custom Hash Table</p>
          </div>
        </div>

        {showViewAll && (
          <button
            type="button"
            onClick={() => navigate('/patients')}
            className="btn-ghost"
          >
            <span>View All</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>

      {/* Table */}
      <div className="smarter-table-wrapper">
        <table className="smarter-table">
          <thead>
            <tr>
              <th>Patient</th>
              <th>Patient ID</th>
              <th>Hospital</th>
              <th>Last Visit</th>
              <th>Status</th>
              <th style={{ width: '44px' }}></th>
            </tr>
          </thead>
          <tbody>
            {displayedPatients.map((p, index) => {
              const initial = p.name ? p.name.charAt(0).toUpperCase() : 'P';
              const colorBg = avatarPalette[index % avatarPalette.length];

              const latestVisit = getLatestVisit(p.patientId);
              const visitTime = latestVisit?.arrivalTime || 'No visits yet';

              return (
                <tr key={p.patientId}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div
                        className="avatar-circle"
                        style={{
                          backgroundColor: colorBg,
                          color: '#FFFFFF',
                          width: '32px',
                          height: '32px',
                          fontSize: '0.76rem',
                        }}
                      >
                        {initial}
                      </div>
                      <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{p.name}</span>
                    </div>
                  </td>
                  <td>
                    <span className="id-chip">{p.patientId}</span>
                  </td>
                  <td>
                    <span className="font-mono" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {p.hospitalId}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: '0.8rem', color: latestVisit ? 'var(--text-secondary)' : 'var(--text-subtle)' }}>
                      {visitTime}
                    </span>
                  </td>
                  <td>
                    {latestVisit ? (
                      <StatusBadge status={latestVisit.status} />
                    ) : (
                      <span
                        className="status-badge"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--text-muted)',
                          borderColor: 'var(--border-light)',
                        }}
                      >
                        Registered
                      </span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => setInspectPatient(p)}
                      className="action-icon-btn"
                      style={{ width: '30px', height: '30px' }}
                      aria-label={`Inspect ${p.name} clinical record`}
                      title="View clinical record"
                    >
                      <MoreVertical size={15} />
                    </button>
                  </td>
                </tr>
              );
            })}

            {displayedPatients.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)' }}>
                  No patients registered for this facility yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Patient Record Modal */}
      <Modal
        isOpen={inspectPatient !== null}
        onClose={() => setInspectPatient(null)}
        title={inspectPatient?.name || 'Patient Clinical Record'}
        subtitle={inspectPatient ? `Patient ID ${inspectPatient.patientId} · Facility ${inspectPatient.hospitalId}` : undefined}
      >
        {inspectPatient && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="surface-inset" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '0.84rem' }}>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Age &amp; Gender</div>
                <div style={{ fontWeight: 600, color: 'var(--text-main)', marginTop: '2px' }}>
                  {inspectPatient.age} yrs · {inspectPatient.gender}
                </div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Blood Group</div>
                <div style={{ fontWeight: 600, color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
                  <Heart size={13} />
                  <span>{inspectPatient.bloodGroup || 'Unknown'}</span>
                </div>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Contact Phone</div>
                <div style={{ fontWeight: 500, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                  <Phone size={13} style={{ color: 'var(--text-muted)' }} />
                  <span>{inspectPatient.contactPhone || 'Not provided'}</span>
                </div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: '8px' }}>
                Visit History ({inspectVisits.length})
              </div>
              {inspectVisits.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
                  {inspectVisits.map((v) => (
                    <div
                      key={v.visitId}
                      className="surface-inset"
                      style={{ padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.82rem', color: 'var(--text-main)' }}>
                          {v.chiefComplaint}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {v.arrivalTime || 'Recorded'} · <span className="font-mono">{v.visitId}</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, flexWrap: 'wrap' }}>
                        <TriageBadge level={v.triageLevel} size="sm" />
                        <StatusBadge status={v.status} />
                        {canViewPrescriptionSummary && (() => {
                          const sum = prescriptionSummaries[v.visitId];
                          const state = sum?.displayState;
                          const label = getPrescriptionStateLabel(state, user?.role);
                          if (sum?.canView && (state === 'FINALIZED' || state === 'REVISED')) {
                            return (
                              <button
                                type="button"
                                className="btn-secondary"
                                style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                                onClick={() => {
                                  setInspectPatient(null);
                                  if (user?.role === 'Doctor' && sum.canEdit) {
                                    openPrescriptionModal(v.visitId);
                                  } else {
                                    openPrescriptionView(v.visitId);
                                  }
                                }}
                              >
                                {label}
                              </button>
                            );
                          }
                          return (
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              {label}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="surface-inset" style={{ fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                  No clinical visits recorded yet in this patient&apos;s Linked List.
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setInspectPatient(null);
                  navigate('/visits');
                }}
              >
                Open Visit History
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setInspectPatient(null)}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
