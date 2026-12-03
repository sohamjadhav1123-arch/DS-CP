import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { useApp } from '../context/AppContext';
import { useAuth } from '../auth/AuthContext';
import { Visit } from '../types/api';
import { TriageBadge } from '../components/common/TriageBadge';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { getPrescriptionStateLabel } from '../components/prescription/PrescriptionView';
import {
  History,
  PlusCircle,
  Search,
  Clock,
  Activity,
  Filter,
  User,
  FileText,
} from 'lucide-react';

function getAllowedNextStatuses(visit: Visit): Array<{ value: string; label: string }> {
  const norm = (visit.status || '').toLowerCase();
  if (norm === 'waiting') {
    if (visit.inEmergencyQueue) {
      return [];
    }
    return [{ value: 'In Treatment', label: 'In Treatment' }];
  }
  if (norm.includes('treatment')) {
    return [
      { value: 'Admitted', label: 'Admitted' },
      { value: 'Discharged', label: 'Treatment Completed' },
    ];
  }
  if (norm.includes('admit')) {
    return [{ value: 'Discharged', label: 'Treatment Completed' }];
  }
  return [];
}

export const VisitsPage: React.FC = () => {
  const { visits, patients, selectedHospital, selectedHospitalId, addVisit, updateVisitStatus, addToast, prescriptionSummaries, openPrescriptionModal, openPrescriptionView } = useApp();
  const { user, can } = useAuth();
  const canRecordVisit = can('visits:record');
  const canUpdateVisit = can('visits:update');
  const canSeePrescriptionColumn = user?.role === 'Doctor' || user?.role === 'Triage Nurse';
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    if (searchParams.get('new') === '1' && canRecordVisit) {
      setShowAddModal(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, canRecordVisit]);

  // Add visit form states
  const [vPatientId, setVPatientId] = useState('');
  const [vTriage, setVTriage] = useState('2');
  const [vComplaint, setVComplaint] = useState('');
  const [vAdmitQueue, setVAdmitQueue] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Status update modal
  const [selectedVisit, setSelectedVisit] = useState<Visit | null>(null);
  const [newStatus, setNewStatus] = useState<string>('In Treatment');
  const [newDiagnosis, setNewDiagnosis] = useState<string>('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const filteredVisits = visits.filter((v) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      v.patientId.toLowerCase().includes(q) ||
      (v.patientName && v.patientName.toLowerCase().includes(q)) ||
      (v.chiefComplaint || '').toLowerCase().includes(q) ||
      (v.diagnosis || '').toLowerCase().includes(q);

    const normStatus = (v.status || '').toLowerCase();
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'waiting' && normStatus.includes('waiting')) ||
      (statusFilter === 'treatment' && normStatus.includes('treatment')) ||
      (statusFilter === 'admitted' && normStatus.includes('admit')) ||
      (statusFilter === 'discharged' && (normStatus.includes('discharge') || normStatus.includes('complete')));

    return matchesSearch && matchesStatus;
  });

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRecordVisit) {
      addToast('error', 'Access Denied', 'Your role cannot record new patient visits.');
      return;
    }
    if (!vPatientId || !vComplaint.trim()) return;
    setIsSubmitting(true);
    const res = await addVisit({
      patientId: vPatientId,
      triageLevel: parseInt(vTriage, 10) || 3,
      chiefComplaint: vComplaint.trim(),
      admitToEmergencyQueue: vAdmitQueue,
      arrivalTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    setIsSubmitting(false);
    if (res) {
      setVPatientId('');
      setVComplaint('');
      setShowAddModal(false);
    }
  };

  const handleUpdateStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUpdateVisit) {
      addToast('error', 'Access Denied', 'Your role cannot update visit status, diagnosis, or discharge.');
      return;
    }
    if (!selectedVisit) return;
    setIsUpdatingStatus(true);
    const ok = await updateVisitStatus(
      selectedVisit.patientId,
      selectedVisit.visitId,
      newStatus,
      newDiagnosis.trim() || undefined
    );
    setIsUpdatingStatus(false);
    if (ok) {
      setSelectedVisit(null);
      setNewDiagnosis('');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Page Header */}
      <div className="content-card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="card-icon-wrapper icon-purple" style={{ width: '40px', height: '40px' }}>
              <History size={20} strokeWidth={1.8} />
            </div>
            <div>
              <h1 className="page-title">Patient Visit History</h1>
              <p className="card-subtitle" style={{ marginTop: '4px' }}>
                {selectedHospital ? `${selectedHospital.name} · ` : ''}
                Dedicated Singly Linked List per patient preserving chronological clinical arrivals, triage levels, and outcomes.
              </p>
            </div>
          </div>

          {canRecordVisit && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              disabled={!selectedHospitalId}
              className="btn-primary"
              style={{ padding: '10px 18px', fontSize: '0.85rem' }}
            >
              <PlusCircle size={15} />
              <span>Record New Visit</span>
            </button>
          )}
        </div>
      </div>

      {/* Visits Table Card */}
      <div className="content-card" style={{ padding: 0 }}>
        {/* Search & Status Filter */}
        <div
          style={{
            padding: '16px 22px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', flex: 1 }}>
            <div style={{ position: 'relative', maxWidth: '320px', width: '100%' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: '11px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-subtle)',
                }}
              />
              <input
                type="text"
                placeholder="Search by patient, complaint, or diagnosis..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '34px', fontSize: '0.82rem' }}
              />
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Showing <strong style={{ color: 'var(--text-main)' }}>{filteredVisits.length}</strong> visit(s)
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <Filter size={14} style={{ color: 'var(--text-muted)', marginRight: '2px' }} />
            {[
              { id: 'all', label: 'All' },
              { id: 'waiting', label: 'Waiting' },
              { id: 'treatment', label: 'In Treatment' },
              { id: 'admitted', label: 'Admitted' },
              { id: 'discharged', label: 'Treatment Completed' },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`filter-pill ${statusFilter === st.id ? 'active' : ''}`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="smarter-table-wrapper" style={{ padding: '0 8px 8px 8px' }}>
          <table className="smarter-table">
            <thead>
              <tr>
                <th>Visit ID</th>
                <th>Patient</th>
                <th>Arrival</th>
                <th>Triage</th>
                <th>Chief Complaint</th>
                <th>Clinical Notes / Diagnosis</th>
                <th>Status</th>
                {canSeePrescriptionColumn && <th>Prescription</th>}
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredVisits.map((v) => (
                <tr key={v.visitId}>
                  <td>
                    <span className="id-chip">{v.visitId}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <User size={14} style={{ color: 'var(--text-subtle)', flexShrink: 0 }} />
                      <div>
                        <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.84rem' }}>
                          {v.patientName || `Patient ${v.patientId}`}
                        </div>
                        <div className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          ID: {v.patientId}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      <Clock size={13} />
                      <span>{v.arrivalTime || 'Recorded'}</span>
                    </div>
                  </td>
                  <td>
                    <TriageBadge level={v.triageLevel} showSeverity={false} />
                  </td>
                  <td>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', maxWidth: '220px', display: 'inline-block' }}>
                      {v.chiefComplaint}
                    </span>
                  </td>
                  <td>
                    <span
                      style={{
                        fontSize: '0.8rem',
                        color: v.diagnosis ? 'var(--text-secondary)' : 'var(--text-subtle)',
                        fontStyle: v.diagnosis ? 'normal' : 'italic',
                      }}
                    >
                      {v.diagnosis || 'Pending evaluation'}
                    </span>
                  </td>
                  <td>
                    <StatusBadge status={v.status} />
                  </td>
                  {canSeePrescriptionColumn && (
                    <td>
                      {(() => {
                        const sum = prescriptionSummaries[v.visitId];
                        const state = sum?.displayState;
                        const label = getPrescriptionStateLabel(state, user?.role);
                        const canView = Boolean(sum?.canView);

                        if (canView && (state === 'FINALIZED' || state === 'REVISED')) {
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                user?.role === 'Doctor' && sum?.canEdit
                                  ? openPrescriptionModal(v.visitId)
                                  : openPrescriptionView(v.visitId)
                              }
                              className="btn-secondary"
                              style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                            >
                              <FileText size={12} />
                              <span>{label}</span>
                            </button>
                          );
                        }

                        if (user?.role === 'Doctor' && sum?.canEdit) {
                          return (
                            <button
                              type="button"
                              onClick={() => openPrescriptionModal(v.visitId)}
                              className="btn-primary"
                              style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                            >
                              <FileText size={12} />
                              <span>{state === 'DRAFT' ? 'Continue Draft' : 'Prescribe'}</span>
                            </button>
                          );
                        }

                        return (
                          <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                            {label}
                          </span>
                        );
                      })()}
                    </td>
                  )}
                  <td>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                      {canUpdateVisit ? (
                        <button
                          type="button"
                          onClick={() => {
                            const allowed = getAllowedNextStatuses(v);
                            setSelectedVisit(v);
                            setNewStatus(allowed[0]?.value || '');
                            setNewDiagnosis(v.diagnosis || '');
                          }}
                          className="btn-secondary"
                          style={{ padding: '5px 11px', fontSize: '0.76rem' }}
                        >
                          <Activity size={12} />
                          <span>Update Status</span>
                        </button>
                      ) : (
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-subtle)' }}>View-only</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {filteredVisits.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-muted)' }}>
                    {visits.length === 0
                      ? 'No clinical visits recorded in patient linked lists yet.'
                      : 'No visit records match your search or filter.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Visit Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Record New Patient Visit"
        subtitle="Appends to the patient's custom singly linked list"
      >
        <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
          {patients.length === 0 && (
            <div className="surface-inset" style={{ fontSize: '0.8rem', color: 'var(--warning)' }}>
              No registered patients found. Register a patient before recording a visit.
            </div>
          )}

          <div>
            <label className="form-label" htmlFor="visit-add-patient">Patient *</label>
            <select
              id="visit-add-patient"
              value={vPatientId}
              onChange={(e) => setVPatientId(e.target.value)}
              className="form-input"
              required
            >
              <option value="">-- Select Patient --</option>
              {patients.map((p) => (
                <option key={p.patientId} value={p.patientId}>
                  {p.name} ({p.patientId})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label" htmlFor="visit-add-triage">Triage Level *</label>
            <select
              id="visit-add-triage"
              value={vTriage}
              onChange={(e) => setVTriage(e.target.value)}
              className="form-input"
            >
              <option value="1">Level 1 - Critical (Immediate resuscitation)</option>
              <option value="2">Level 2 - Emergency (Severe trauma/pain)</option>
              <option value="3">Level 3 - Urgent (Acute symptoms)</option>
              <option value="4">Level 4 - Less Urgent (Mild injury)</option>
              <option value="5">Level 5 - Non-Urgent (Routine clinic visit)</option>
            </select>
          </div>

          <div>
            <label className="form-label" htmlFor="visit-add-complaint">Chief Complaint *</label>
            <textarea
              id="visit-add-complaint"
              required
              rows={3}
              placeholder="e.g. High fever, shortness of breath..."
              value={vComplaint}
              onChange={(e) => setVComplaint(e.target.value)}
              className="form-input"
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
            <input
              type="checkbox"
              id="visitAdmitQueue"
              checked={vAdmitQueue}
              onChange={(e) => setVAdmitQueue(e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: 'var(--accent)', cursor: 'pointer' }}
            />
            <label htmlFor="visitAdmitQueue" style={{ fontSize: '0.82rem', color: 'var(--text-main)', cursor: 'pointer' }}>
              Enqueue into Min-Heap Emergency Queue
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || patients.length === 0}
              className="btn-primary"
            >
              {isSubmitting ? 'Recording...' : 'Record Visit'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Update Status Modal */}
      <Modal
        isOpen={selectedVisit !== null}
        onClose={() => setSelectedVisit(null)}
        title="Update Clinical Visit Status"
        subtitle={selectedVisit ? `Visit ${selectedVisit.visitId} · Patient ${selectedVisit.patientId}` : undefined}
      >
        {selectedVisit && (
          <form onSubmit={handleUpdateStatusSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="surface-inset" style={{ fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Chief Complaint: </span>
                <strong style={{ color: 'var(--text-main)' }}>{selectedVisit.chiefComplaint}</strong>
              </div>
              {selectedVisit.diagnosis && (
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Recorded Evaluation: </span>
                  <span style={{ color: 'var(--text-secondary)' }}>{selectedVisit.diagnosis}</span>
                </div>
              )}
            </div>

            {(() => {
              const allowedOptions = getAllowedNextStatuses(selectedVisit);
              if (allowedOptions.length === 0) {
                const isQueuedWaiting =
                  (selectedVisit.status || '').toLowerCase() === 'waiting' && selectedVisit.inEmergencyQueue;
                return (
                  <div className="surface-inset" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {isQueuedWaiting
                      ? 'This visit is waiting in the Emergency Queue. Use Serve Next Patient in the Emergency Queue to move it to In Treatment.'
                      : 'Treatment is already completed for this visit. No further status transitions are allowed.'}
                  </div>
                );
              }
              return (
                <div>
                  <label className="form-label" htmlFor="visit-status-select">Clinical Status Transition</label>
                  <select
                    id="visit-status-select"
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="form-input"
                  >
                    {allowedOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {newStatus === 'Discharged' && (() => {
                    const rxState = prescriptionSummaries[selectedVisit.visitId]?.displayState;
                    const hasFinalizedRx = rxState === 'FINALIZED' || rxState === 'REVISED';
                    if (hasFinalizedRx) return null;
                    return (
                      <div
                        className="surface-inset"
                        style={{
                          marginTop: '10px',
                          padding: '10px 12px',
                          border: '1px solid var(--gold)',
                          fontSize: '0.78rem',
                          color: 'var(--text-main)',
                        }}
                      >
                        <strong>Warning:</strong> This visit has no finalised prescription
                        {rxState === 'DRAFT' ? ' (only a draft exists)' : ''}. You may still complete treatment now and finalise a prescription afterwards.
                      </div>
                    );
                  })()}
                </div>
              );
            })()}

            <div>
              <label className="form-label" htmlFor="visit-diagnosis-input">Diagnosis &amp; Clinical Notes</label>
              <textarea
                id="visit-diagnosis-input"
                rows={3}
                placeholder="Enter diagnosis or clinical discharge notes..."
                value={newDiagnosis}
                onChange={(e) => setNewDiagnosis(e.target.value)}
                className="form-input"
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
              <button
                type="button"
                onClick={() => setSelectedVisit(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUpdatingStatus || getAllowedNextStatuses(selectedVisit).length === 0}
                className="btn-primary"
              >
                {isUpdatingStatus ? 'Saving...' : 'Update Status'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
