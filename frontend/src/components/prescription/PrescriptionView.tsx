import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { PrescriptionDisplayState, PrescriptionRecord } from '../../types/api';
import { UserRole } from '../../auth/authTypes';
import { StatusBadge } from '../common/StatusBadge';
import { X, FileText, Loader2, AlertCircle, RefreshCw } from 'lucide-react';

export function getPrescriptionStateLabel(
  displayState: PrescriptionDisplayState | undefined,
  role: UserRole | undefined
): string {
  switch (displayState) {
    case 'DRAFT':
      return role === 'Triage Nurse' ? 'Not Finalised' : 'Draft in Progress';
    case 'FINALIZED':
      return 'View Prescription';
    case 'REVISED':
      return 'View Latest Version';
    case 'CANCELLED':
      return 'Prescription Cancelled';
    case 'NOT_PRESCRIBED':
    default:
      return 'Not Prescribed';
  }
}

export const PrescriptionView: React.FC = () => {
  const {
    viewPrescriptionVisitId,
    closePrescriptionView,
    selectedHospitalId,
    visits,
  } = useApp();

  const isOpen = viewPrescriptionVisitId !== null;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [record, setRecord] = useState<PrescriptionRecord | null>(null);

  const visitMeta = useMemo(
    () => visits.find((v) => v.visitId === viewPrescriptionVisitId) || null,
    [visits, viewPrescriptionVisitId]
  );

  const loadPrescription = useCallback(async () => {
    if (!viewPrescriptionVisitId || !selectedHospitalId) return;
    setLoading(true);
    setError(null);
    try {
      const list = await api.getVisitPrescriptions(selectedHospitalId, viewPrescriptionVisitId);
      const finalized = list.find((r) => r.status === 'FINALIZED') || null;
      setRecord(finalized || list[list.length - 1] || null);
    } catch (err: any) {
      setError(err?.message || 'Failed to load prescription.');
      setRecord(null);
    } finally {
      setLoading(false);
    }
  }, [viewPrescriptionVisitId, selectedHospitalId]);

  useEffect(() => {
    if (viewPrescriptionVisitId) {
      void loadPrescription();
    } else {
      setRecord(null);
      setError(null);
    }
  }, [viewPrescriptionVisitId, loadPrescription]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        closePrescriptionView();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closePrescriptionView]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={closePrescriptionView}
      role="dialog"
      aria-modal="true"
      aria-label="Prescription Details"
    >
      <div
        className="modal-content"
        style={{
          maxWidth: '780px',
          width: '95vw',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '24px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header" style={{ alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="card-icon-wrapper icon-purple" style={{ width: '38px', height: '38px', flexShrink: 0 }}>
              <FileText size={18} />
            </div>
            <div>
              <h3 className="modal-title">Clinical Prescription (Read-Only)</h3>
              <p className="modal-subtitle">
                {record ? `${record.prescriptionId} · Version ${record.version}` : `Visit ${viewPrescriptionVisitId}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closePrescriptionView}
            className="action-icon-btn"
            style={{ borderRadius: '50%', width: '32px', height: '32px', flexShrink: 0 }}
            aria-label="Close prescription view"
          >
            <X size={16} />
          </button>
        </div>

        {loading ? (
          <div style={{ padding: '44px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
            <Loader2 size={24} className="spin" style={{ margin: '0 auto 10px' }} />
            <div>Loading prescription record...</div>
          </div>
        ) : error ? (
          <div className="surface-inset" style={{ marginTop: '16px', padding: '16px', color: 'var(--danger)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className="btn-secondary"
              style={{ marginTop: '10px' }}
              onClick={() => void loadPrescription()}
            >
              <RefreshCw size={13} />
              <span>Retry</span>
            </button>
          </div>
        ) : !record ? (
          <div className="surface-inset" style={{ marginTop: '16px', padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
            No finalised prescription is available for this visit yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '16px' }}>
            {/* Metadata Header */}
            <div
              className="surface-inset"
              style={{
                padding: '14px 16px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: '12px',
                fontSize: '0.8rem',
              }}
            >
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Patient Details</div>
                <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                  {record.patientName} (<span className="font-mono">{record.patientId}</span>)
                </div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Hospital / Visit ID</div>
                <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                  {record.hospitalId} · <span className="font-mono">{record.visitId}</span>
                </div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Prescribing Doctor</div>
                <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                  {record.doctorName} (<span className="font-mono">{record.doctorId}</span>)
                </div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Date &amp; Time</div>
                <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                  {record.finalizedAt || record.updatedAt || visitMeta?.arrivalTime || 'Recorded'}
                </div>
              </div>
            </div>

            {/* Separate Visit Status & Prescription Status */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem' }}>
                <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Visit Status:</span>
                <StatusBadge status={visitMeta?.status || 'In Treatment'} />
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem' }}>
                <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Prescription Status:</span>
                <span
                  style={{
                    padding: '3px 10px',
                    borderRadius: '999px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    backgroundColor: 'rgba(22,163,74,0.12)',
                    color: '#16A34A',
                    border: '1px solid rgba(22,163,74,0.3)',
                  }}
                >
                  {record.previousPrescriptionId ? 'REVISED' : record.status}
                </span>
              </div>
            </div>

            {/* Diagnosis */}
            <div className="surface-inset" style={{ padding: '14px' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Diagnosis</div>
              <div style={{ marginTop: '4px', fontSize: '0.88rem', color: 'var(--text-main)', whiteSpace: 'pre-wrap' }}>
                {record.diagnosis}
              </div>
            </div>

            {/* Medicines Table */}
            <div className="smarter-table-wrapper">
              <table className="smarter-table">
                <thead>
                  <tr>
                    <th>Medicine</th>
                    <th>Dosage</th>
                    <th>Frequency</th>
                    <th>Duration</th>
                    <th>Instructions</th>
                  </tr>
                </thead>
                <tbody>
                  {record.medicines.map((m, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 600 }}>{m.medicineName}</td>
                      <td>{m.dosage}</td>
                      <td>{m.frequency}</td>
                      <td>{m.duration}</td>
                      <td>{m.instructions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Saved Signature */}
            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '6px' }}>
                Electronic signature / acknowledgement
              </div>
              <div className="surface-inset" style={{ padding: '12px', backgroundColor: '#FFFFFF', textAlign: 'center' }}>
                {record.signatureData ? (
                  <img
                    src={record.signatureData}
                    alt="Doctor electronic signature"
                    style={{ maxHeight: '100px', maxWidth: '100%', objectFit: 'contain' }}
                  />
                ) : (
                  <span style={{ fontSize: '0.8rem', color: '#64748B' }}>No signature attached</span>
                )}
              </div>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '18px' }}>
          <button type="button" className="btn-primary" onClick={closePrescriptionView}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
