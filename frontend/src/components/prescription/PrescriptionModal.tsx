import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../services/api';
import { MedicineCatalogueItem, PrescriptionMedicine, PrescriptionRecord } from '../../types/api';
import { StatusBadge } from '../common/StatusBadge';
import { SignaturePad } from './SignaturePad';
import { X, Plus, Trash2, CheckCircle2, Save, Loader2, FileText, AlertCircle, RotateCcw, Ban, History } from 'lucide-react';

const FREQUENCY_OPTIONS = ['Once daily', 'Twice daily', 'Thrice daily', 'Custom'];
const INSTRUCTION_OPTIONS = ['Before food', 'After food', 'As directed', 'Custom'];

interface MedicineRowState {
  id: string;
  medicineName: string;
  dosage: string;
  frequencyPreset: string;
  frequencyCustom: string;
  duration: string;
  instructionsPreset: string;
  instructionsCustom: string;
}

function emptyMedicineRow(): MedicineRowState {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    medicineName: '',
    dosage: '',
    frequencyPreset: 'Twice daily',
    frequencyCustom: '',
    duration: '',
    instructionsPreset: 'After food',
    instructionsCustom: '',
  };
}

function toRowState(m: PrescriptionMedicine): MedicineRowState {
  const isPresetFreq = FREQUENCY_OPTIONS.includes(m.frequency) && m.frequency !== 'Custom';
  const isPresetInst = INSTRUCTION_OPTIONS.includes(m.instructions) && m.instructions !== 'Custom';
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    medicineName: m.medicineName,
    dosage: m.dosage,
    frequencyPreset: isPresetFreq ? m.frequency : m.frequency ? 'Custom' : 'Twice daily',
    frequencyCustom: isPresetFreq ? '' : m.frequency,
    duration: m.duration,
    instructionsPreset: isPresetInst ? m.instructions : m.instructions ? 'Custom' : 'After food',
    instructionsCustom: isPresetInst ? '' : m.instructions,
  };
}

function toApiMedicine(r: MedicineRowState, idx: number): PrescriptionMedicine {
  return {
    position: idx,
    medicineName: r.medicineName.trim(),
    dosage: r.dosage.trim(),
    frequency: r.frequencyPreset === 'Custom' ? r.frequencyCustom.trim() : r.frequencyPreset,
    duration: r.duration.trim(),
    instructions: r.instructionsPreset === 'Custom' ? r.instructionsCustom.trim() : r.instructionsPreset,
  };
}

interface MedicineComboboxProps {
  value: string;
  catalogue: MedicineCatalogueItem[];
  onChange: (val: string) => void;
  disabled?: boolean;
  hasError?: boolean;
  inputId?: string;
}

const MedicineCombobox: React.FC<MedicineComboboxProps> = ({
  value,
  catalogue,
  onChange,
  disabled,
  hasError,
  inputId,
}) => {
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return catalogue.slice(0, 12);
    return catalogue.filter((c) => c.name.toLowerCase().includes(q) || c.form.toLowerCase().includes(q)).slice(0, 12);
  }, [value, catalogue]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [filtered.length, open]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[highlightIdx]) {
      e.preventDefault();
      onChange(filtered[highlightIdx].name);
      setOpen(false);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <input
        id={inputId}
        type="text"
        value={value}
        disabled={disabled}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder="Search medicine..."
        className="form-input"
        style={{
          borderColor: hasError ? 'var(--danger)' : undefined,
          fontSize: '0.82rem',
        }}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
      />
      {open && !disabled && filtered.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            minWidth: '220px',
            zIndex: 80,
            maxHeight: '220px',
            overflowY: 'auto',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '10px',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.28)',
          }}
        >
          {filtered.map((item, idx) => (
            <button
              key={item.name}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(item.name);
                setOpen(false);
              }}
              onMouseEnter={() => setHighlightIdx(idx)}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '8px 12px',
                border: 'none',
                backgroundColor: idx === highlightIdx ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                color: 'var(--text-main)',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '0.8rem',
              }}
            >
              <span style={{ fontWeight: 600 }}>{item.name}</span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{item.form}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const PrescriptionModal: React.FC = () => {
  const {
    activePrescriptionVisitId,
    closePrescriptionModal,
    selectedHospitalId,
    visits,
    patients,
    addToast,
    refreshAll,
    setHasUnsavedPrescriptionChanges,
    confirmDiscardPrescription,
  } = useApp();
  const { user } = useAuth();

  const isOpen = activePrescriptionVisitId !== null;

  const [catalogue, setCatalogue] = useState<MedicineCatalogueItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [records, setRecords] = useState<PrescriptionRecord[]>([]);
  const [activeRecord, setActiveRecord] = useState<PrescriptionRecord | null>(null);

  // Form state (never reset by 5-second polling)
  const [diagnosis, setDiagnosis] = useState('');
  const [rows, setRows] = useState<MedicineRowState[]>([emptyMedicineRow()]);
  const [signatureData, setSignatureData] = useState('');
  const [savedSnapshot, setSavedSnapshot] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [showFinalizeConfirm, setShowFinalizeConfirm] = useState(false);

  // Stage 6: Revise & Cancel states
  const [showReviseBox, setShowReviseBox] = useState(false);
  const [reviseReason, setReviseReason] = useState('');
  const [showCancelBox, setShowCancelBox] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const formContainerRef = useRef<HTMLDivElement | null>(null);

  const visitMeta = useMemo(
    () => visits.find((v) => v.visitId === activePrescriptionVisitId) || null,
    [visits, activePrescriptionVisitId]
  );
  const patientMeta = useMemo(
    () => (visitMeta ? patients.find((p) => p.patientId === visitMeta.patientId) || null : null),
    [patients, visitMeta]
  );

  const serializeState = useCallback(
    (d: string, r: MedicineRowState[], s: string) =>
      JSON.stringify({
        d,
        r: r.map((item) => toApiMedicine(item, 0)),
        s,
      }),
    []
  );

  const isReadOnly = activeRecord !== null && activeRecord.status !== 'DRAFT';

  const isDirty = useMemo(() => {
    if (!isOpen || isReadOnly || loading) return false;
    return serializeState(diagnosis, rows, signatureData) !== savedSnapshot;
  }, [isOpen, isReadOnly, loading, diagnosis, rows, signatureData, savedSnapshot, serializeState]);

  useEffect(() => {
    setHasUnsavedPrescriptionChanges(isDirty);
  }, [isDirty, setHasUnsavedPrescriptionChanges]);

  // Warn on browser tab close / reload when dirty
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const applyRecordToForm = useCallback(
    (chosen: PrescriptionRecord | null) => {
      setActiveRecord(chosen);
      setShowFinalizeConfirm(false);
      setShowReviseBox(false);
      setShowCancelBox(false);
      setReviseReason('');
      setCancelReason('');
      setErrors({});
      if (chosen) {
        const loadedRows = chosen.medicines.length > 0 ? chosen.medicines.map(toRowState) : [emptyMedicineRow()];
        setDiagnosis(chosen.diagnosis || '');
        setRows(loadedRows);
        setSignatureData(chosen.signatureData || '');
        setSavedSnapshot(serializeState(chosen.diagnosis || '', loadedRows, chosen.signatureData || ''));
      } else {
        const initRows = [emptyMedicineRow()];
        setDiagnosis('');
        setRows(initRows);
        setSignatureData('');
        setSavedSnapshot(serializeState('', initRows, ''));
      }
    },
    [serializeState]
  );

  // Load prescription data ONLY when activePrescriptionVisitId opens/changes
  const loadData = useCallback(async () => {
    if (!activePrescriptionVisitId || !selectedHospitalId) return;
    setLoading(true);
    setLoadError(null);
    setErrors({});
    try {
      const [meds, list] = await Promise.all([
        catalogue.length > 0 ? Promise.resolve(catalogue) : api.getMedicines(),
        api.getVisitPrescriptions(selectedHospitalId, activePrescriptionVisitId),
      ]);
      if (catalogue.length === 0) setCatalogue(meds);
      setRecords(list);

      const draft = list.find((r) => r.status === 'DRAFT') || null;
      const finalized = list.find((r) => r.status === 'FINALIZED') || null;
      const latest = list.length > 0 ? list[list.length - 1] : null;
      applyRecordToForm(draft || finalized || latest || null);
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load prescription data.');
    } finally {
      setLoading(false);
    }
  }, [activePrescriptionVisitId, selectedHospitalId, catalogue, applyRecordToForm]);

  useEffect(() => {
    if (activePrescriptionVisitId) {
      void loadData();
    }
  }, [activePrescriptionVisitId]); // eslint-disable-line react-hooks/exhaustive-deps

  const attemptClose = useCallback(() => {
    if (isSaving) return;
    if (!confirmDiscardPrescription()) return;
    setShowFinalizeConfirm(false);
    closePrescriptionModal();
  }, [isSaving, confirmDiscardPrescription, closePrescriptionModal]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        if (showFinalizeConfirm) {
          setShowFinalizeConfirm(false);
          return;
        }
        attemptClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, showFinalizeConfirm, attemptClose]);

  if (!isOpen) return null;

  const validateForFinalize = (): boolean => {
    const nextErr: Record<string, string> = {};
    if (!diagnosis.trim()) {
      nextErr.diagnosis = 'Diagnosis is required before finalising.';
    }
    if (rows.length === 0) {
      nextErr.medicines = 'At least one medicine is required.';
    }
    rows.forEach((r, idx) => {
      const m = toApiMedicine(r, idx);
      if (!m.medicineName) nextErr[`med-${idx}-name`] = 'Medicine name is required.';
      if (!m.dosage) nextErr[`med-${idx}-dosage`] = 'Dosage is required.';
      if (!m.frequency) nextErr[`med-${idx}-freq`] = 'Frequency is required.';
      if (!m.duration) nextErr[`med-${idx}-dur`] = 'Duration is required.';
      if (!m.instructions) nextErr[`med-${idx}-inst`] = 'Instructions are required.';
    });
    if (!signatureData || !signatureData.startsWith('data:image/png;base64,')) {
      nextErr.signature = 'Electronic signature / acknowledgement is required before finalising.';
    }
    setErrors(nextErr);

    const firstKey = Object.keys(nextErr)[0];
    if (firstKey) {
      setTimeout(() => {
        const el = formContainerRef.current?.querySelector(`[data-error-key="${firstKey}"]`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 20);
      return false;
    }
    return true;
  };

  const saveDraftInternal = async (): Promise<PrescriptionRecord | null> => {
    if (!selectedHospitalId || !activePrescriptionVisitId) return null;
    const payloadMeds = rows
      .filter(
        (r) =>
          r.medicineName.trim() ||
          r.dosage.trim() ||
          r.duration.trim() ||
          r.frequencyCustom.trim() ||
          r.instructionsCustom.trim()
      )
      .map((r, idx) => toApiMedicine(r, idx));

    if (activeRecord && activeRecord.status === 'DRAFT') {
      return api.updatePrescriptionDraft(selectedHospitalId, activeRecord.prescriptionId, {
        diagnosis: diagnosis.trim(),
        medicines: payloadMeds,
        signatureData,
      });
    }
    return api.createPrescriptionDraft(selectedHospitalId, activePrescriptionVisitId, {
      diagnosis: diagnosis.trim(),
      medicines: payloadMeds,
      signatureData,
    });
  };

  const handleSaveDraft = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setErrors({});
    try {
      const saved = await saveDraftInternal();
      if (saved) {
        await loadData();
        addToast('success', 'Draft Saved', `Prescription draft ${saved.prescriptionId} saved.`);
        await refreshAll();
      }
    } catch (err: any) {
      addToast('error', 'Save Draft Failed', err?.message || 'Could not save draft.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestFinalize = () => {
    if (isSaving) return;
    if (!validateForFinalize()) return;
    setShowFinalizeConfirm(true);
  };

  const handleConfirmFinalize = async () => {
    if (isSaving || !selectedHospitalId) return;
    setIsSaving(true);
    try {
      const saved = await saveDraftInternal();
      if (!saved) {
        setIsSaving(false);
        return;
      }
      const finalized = await api.finalizePrescription(selectedHospitalId, saved.prescriptionId);
      setShowFinalizeConfirm(false);
      await loadData();
      addToast('success', 'Prescription Finalised', `Prescription ${finalized.prescriptionId} has been finalised.`);
      await refreshAll();
    } catch (err: any) {
      setShowFinalizeConfirm(false);
      addToast('error', 'Finalisation Failed', err?.message || 'Could not finalise prescription.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReviseSubmit = async () => {
    if (isSaving || !selectedHospitalId || !activeRecord) return;
    if (!reviseReason.trim()) {
      addToast('error', 'Reason Required', 'Please enter a reason for revising this prescription.');
      return;
    }
    setIsSaving(true);
    try {
      const draft = await api.revisePrescription(selectedHospitalId, activeRecord.prescriptionId, reviseReason.trim());
      setShowReviseBox(false);
      setReviseReason('');
      await loadData();
      addToast('success', 'Revision Draft Created', `Version ${draft.version} draft opened (signature required).`);
      await refreshAll();
    } catch (err: any) {
      addToast('error', 'Revision Failed', err?.message || 'Could not start prescription revision.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelSubmit = async () => {
    if (isSaving || !selectedHospitalId || !activeRecord) return;
    if (!cancelReason.trim()) {
      addToast('error', 'Reason Required', 'Please enter a reason for cancelling this prescription.');
      return;
    }
    setIsSaving(true);
    try {
      await api.cancelPrescription(selectedHospitalId, activeRecord.prescriptionId, cancelReason.trim());
      setShowCancelBox(false);
      setCancelReason('');
      await loadData();
      addToast('info', 'Prescription Cancelled', `Prescription ${activeRecord.prescriptionId} was cancelled.`);
      await refreshAll();
    } catch (err: any) {
      addToast('error', 'Cancellation Failed', err?.message || 'Could not cancel prescription.');
    } finally {
      setIsSaving(false);
    }
  };

  const rxBadgeStatus = activeRecord ? activeRecord.status : 'NOT_PRESCRIBED';
  const rxBadgeColor =
    rxBadgeStatus === 'FINALIZED'
      ? { bg: 'rgba(22,163,74,0.12)', color: '#16A34A', border: 'rgba(22,163,74,0.3)' }
      : rxBadgeStatus === 'DRAFT'
      ? { bg: 'rgba(234,179,8,0.14)', color: '#CA8A04', border: 'rgba(234,179,8,0.35)' }
      : rxBadgeStatus === 'CANCELLED'
      ? { bg: 'var(--danger-soft)', color: 'var(--danger)', border: 'var(--danger-border)' }
      : { bg: 'var(--bg-inset)', color: 'var(--text-muted)', border: 'var(--border-subtle)' };

  return (
    <div
      className="modal-backdrop"
      onClick={attemptClose}
      role="dialog"
      aria-modal="true"
      aria-label="Clinical Prescription Workspace"
    >
      <div
        ref={formContainerRef}
        className="modal-content"
        style={{
          maxWidth: '880px',
          width: '96vw',
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: '24px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header" style={{ alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="card-icon-wrapper icon-purple" style={{ width: '38px', height: '38px', flexShrink: 0 }}>
              <FileText size={18} />
            </div>
            <div>
              <h3 className="modal-title">
                {isReadOnly ? 'Finalised Prescription' : 'Doctor Prescription Workspace'}
              </h3>
              <p className="modal-subtitle">
                {activeRecord ? `${activeRecord.prescriptionId} · Version ${activeRecord.version}` : 'New Clinical Prescription'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={attemptClose}
            disabled={isSaving}
            className="action-icon-btn"
            style={{ borderRadius: '50%', width: '32px', height: '32px', flexShrink: 0 }}
            aria-label="Close prescription workspace"
          >
            <X size={16} />
          </button>
        </div>

        {/* Read-only clinical context */}
        <div
          className="surface-inset"
          style={{
            marginTop: '14px',
            padding: '14px 16px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: '12px',
            fontSize: '0.8rem',
          }}
        >
          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Patient</div>
            <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>
              {activeRecord?.patientName || visitMeta?.patientName || patientMeta?.name || 'Patient'} (
              <span className="font-mono">{activeRecord?.patientId || visitMeta?.patientId || '—'}</span>)
            </div>
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Hospital / Visit ID</div>
            <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
              {activeRecord?.hospitalId || selectedHospitalId} ·{' '}
              <span className="font-mono">{activePrescriptionVisitId}</span>
            </div>
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Prescribing Doctor</div>
            <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
              {activeRecord?.doctorName || user?.name || '—'} (
              <span className="font-mono">{activeRecord?.doctorId || user?.id || '—'}</span>)
            </div>
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Date &amp; Time</div>
            <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
              {activeRecord?.finalizedAt || activeRecord?.updatedAt || visitMeta?.arrivalTime || 'Current Visit'}
            </div>
          </div>
        </div>

        {/* Separate Status Badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', marginTop: '12px' }}>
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
                backgroundColor: rxBadgeColor.bg,
                color: rxBadgeColor.color,
                border: `1px solid ${rxBadgeColor.border}`,
              }}
            >
              {rxBadgeStatus}
            </span>
          </div>
        </div>

        {records.length > 0 && !loading && !loadError && (
          <div style={{ marginTop: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
              <History size={12} />
              <span>Version History ({records.length})</span>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {records.map((rec) => {
                const isSelected = activeRecord?.prescriptionId === rec.prescriptionId;
                const reasonText = rec.revisionReason || rec.cancelReason;
                return (
                  <button
                    key={rec.prescriptionId}
                    type="button"
                    disabled={isSaving}
                    onClick={() => {
                      if (!isSelected && !confirmDiscardPrescription()) return;
                      applyRecordToForm(rec);
                    }}
                    className={isSelected ? 'btn-primary' : 'btn-secondary'}
                    style={{ padding: '5px 10px', fontSize: '0.74rem', textAlign: 'left' }}
                    title={reasonText ? `Reason: ${reasonText}` : undefined}
                  >
                    <span>
                      v{rec.version} · {rec.status}
                    </span>
                    <span style={{ opacity: 0.8, fontSize: '0.68rem' }}>
                      ({(rec.finalizedAt || rec.updatedAt || rec.createdAt || '').slice(0, 10)})
                    </span>
                  </button>
                );
              })}
            </div>
            {(activeRecord?.revisionReason || activeRecord?.cancelReason) && (
              <div style={{ marginTop: '6px', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                {activeRecord.revisionReason && (
                  <span>
                    <strong>Revision Reason:</strong> {activeRecord.revisionReason}
                  </span>
                )}
                {activeRecord.cancelReason && (
                  <span>
                    <strong>Cancellation Reason:</strong> {activeRecord.cancelReason}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {loading ? (
          <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
            <Loader2 size={24} className="spin" style={{ margin: '0 auto 10px' }} />
            <div>Loading prescription workspace...</div>
          </div>
        ) : loadError ? (
          <div className="surface-inset" style={{ marginTop: '16px', padding: '16px', color: 'var(--danger)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
              <AlertCircle size={16} />
              <span>{loadError}</span>
            </div>
            <button type="button" className="btn-secondary" style={{ marginTop: '10px' }} onClick={() => void loadData()}>
              Retry
            </button>
          </div>
        ) : isReadOnly && activeRecord ? (
          /* Read-Only View after Finalisation */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '18px' }}>
            <div className="surface-inset" style={{ padding: '14px' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Diagnosis</div>
              <div style={{ marginTop: '4px', fontSize: '0.88rem', color: 'var(--text-main)', whiteSpace: 'pre-wrap' }}>
                {activeRecord.diagnosis}
              </div>
            </div>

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
                  {activeRecord.medicines.map((m, i) => (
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

            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '6px' }}>
                Electronic signature / acknowledgement
              </div>
              <div className="surface-inset" style={{ padding: '12px', backgroundColor: '#FFFFFF', textAlign: 'center' }}>
                <img
                  src={activeRecord.signatureData}
                  alt="Doctor electronic signature"
                  style={{ maxHeight: '100px', maxWidth: '100%', objectFit: 'contain' }}
                />
              </div>
            </div>

            {showReviseBox && (
              <div className="surface-inset" style={{ padding: '14px', border: '1px solid var(--gold)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <label className="form-label" htmlFor="rx-revise-reason" style={{ margin: 0 }}>
                  Revision Reason *
                </label>
                <input
                  id="rx-revise-reason"
                  type="text"
                  disabled={isSaving}
                  placeholder="Why is this finalised prescription being revised?"
                  value={reviseReason}
                  onChange={(e) => setReviseReason(e.target.value)}
                  className="form-input"
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button type="button" disabled={isSaving} className="btn-secondary" onClick={() => setShowReviseBox(false)}>
                    Back
                  </button>
                  <button type="button" disabled={isSaving} className="btn-primary" onClick={() => void handleReviseSubmit()}>
                    {isSaving ? <Loader2 size={14} className="spin" /> : <RotateCcw size={14} />}
                    <span>{isSaving ? 'Creating Revision...' : 'Start Revision Draft'}</span>
                  </button>
                </div>
              </div>
            )}

            {showCancelBox && (
              <div className="surface-inset" style={{ padding: '14px', border: '1px solid var(--danger)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--danger)' }}>
                  Confirm Prescription Cancellation — any pending revision draft will also be cancelled.
                </div>
                <input
                  type="text"
                  disabled={isSaving}
                  placeholder="Enter cancellation reason (required)..."
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="form-input"
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button type="button" disabled={isSaving} className="btn-secondary" onClick={() => setShowCancelBox(false)}>
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    className="btn-primary"
                    style={{ backgroundColor: 'var(--danger)', borderColor: 'var(--danger)' }}
                    onClick={() => void handleCancelSubmit()}
                  >
                    <Ban size={14} />
                    <span>{isSaving ? 'Cancelling...' : 'Confirm Cancel'}</span>
                  </button>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
              {user?.id === activeRecord.doctorId && activeRecord.status === 'FINALIZED' && !records.some((r) => r.status === 'DRAFT') && (
                <button
                  type="button"
                  disabled={isSaving}
                  className="btn-secondary"
                  onClick={() => {
                    setShowCancelBox(false);
                    setShowReviseBox(true);
                  }}
                >
                  <RotateCcw size={14} />
                  <span>Revise</span>
                </button>
              )}
              {user?.id === activeRecord.doctorId && activeRecord.status === 'FINALIZED' && (
                <button
                  type="button"
                  disabled={isSaving}
                  className="btn-secondary"
                  style={{ color: 'var(--danger)', borderColor: 'var(--danger-border)' }}
                  onClick={() => {
                    setShowReviseBox(false);
                    setShowCancelBox(true);
                  }}
                >
                  <Ban size={14} />
                  <span>Cancel Prescription</span>
                </button>
              )}
              {user?.id === activeRecord.doctorId &&
                activeRecord.status === 'CANCELLED' &&
                !records.some((r) => r.status === 'DRAFT' || r.status === 'FINALIZED') && (
                  <button
                    type="button"
                    disabled={isSaving}
                    className="btn-primary"
                    onClick={() => applyRecordToForm(null)}
                  >
                    <Plus size={14} />
                    <span>Create New Prescription</span>
                  </button>
                )}
              <button type="button" className="btn-primary" onClick={attemptClose}>
                Close
              </button>
            </div>
          </div>
        ) : (
          /* Editable Draft Form */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', marginTop: '18px' }}>
            {/* Diagnosis */}
            <div data-error-key="diagnosis">
              <label className="form-label" htmlFor="rx-diagnosis-input">
                Diagnosis *
              </label>
              <textarea
                id="rx-diagnosis-input"
                rows={3}
                disabled={isSaving}
                placeholder="Enter clinical diagnosis..."
                value={diagnosis}
                onChange={(e) => {
                  setDiagnosis(e.target.value);
                  if (errors.diagnosis) setErrors((prev) => ({ ...prev, diagnosis: '' }));
                }}
                className="form-input"
                style={{ borderColor: errors.diagnosis ? 'var(--danger)' : undefined }}
              />
              {errors.diagnosis && (
                <div style={{ fontSize: '0.75rem', color: 'var(--danger)', marginTop: '4px' }}>{errors.diagnosis}</div>
              )}
            </div>

            {/* Medicines */}
            <div data-error-key="medicines">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <label className="form-label" style={{ margin: 0 }}>
                  Medications *
                </label>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setRows((prev) => [...prev, emptyMedicineRow()])}
                  className="btn-secondary"
                  style={{ padding: '5px 11px', fontSize: '0.76rem' }}
                >
                  <Plus size={13} />
                  <span>Add Medicine</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {rows.map((row, idx) => (
                  <div
                    key={row.id}
                    className="surface-inset"
                    style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                        Medicine #{idx + 1}
                      </span>
                      {rows.length > 1 && (
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                          className="btn-secondary"
                          style={{ padding: '3px 8px', fontSize: '0.72rem', color: 'var(--danger)' }}
                        >
                          <Trash2 size={12} />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
                      <div data-error-key={`med-${idx}-name`}>
                        <label className="form-label" style={{ fontSize: '0.72rem' }}>Medicine Name *</label>
                        <MedicineCombobox
                          inputId={`med-name-${idx}`}
                          value={row.medicineName}
                          catalogue={catalogue}
                          disabled={isSaving}
                          hasError={Boolean(errors[`med-${idx}-name`])}
                          onChange={(val) => {
                            setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, medicineName: val } : r)));
                            if (errors[`med-${idx}-name`]) setErrors((e) => ({ ...e, [`med-${idx}-name`]: '' }));
                          }}
                        />
                        {errors[`med-${idx}-name`] && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--danger)', marginTop: '3px' }}>
                            {errors[`med-${idx}-name`]}
                          </div>
                        )}
                      </div>

                      <div data-error-key={`med-${idx}-dosage`}>
                        <label className="form-label" style={{ fontSize: '0.72rem' }}>Dosage *</label>
                        <input
                          type="text"
                          disabled={isSaving}
                          placeholder="e.g. 500mg"
                          value={row.dosage}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, dosage: v } : r)));
                            if (errors[`med-${idx}-dosage`]) setErrors((err) => ({ ...err, [`med-${idx}-dosage`]: '' }));
                          }}
                          className="form-input"
                          style={{ fontSize: '0.82rem', borderColor: errors[`med-${idx}-dosage`] ? 'var(--danger)' : undefined }}
                        />
                        {errors[`med-${idx}-dosage`] && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--danger)', marginTop: '3px' }}>
                            {errors[`med-${idx}-dosage`]}
                          </div>
                        )}
                      </div>

                      <div data-error-key={`med-${idx}-freq`}>
                        <label className="form-label" style={{ fontSize: '0.72rem' }}>Frequency *</label>
                        <select
                          disabled={isSaving}
                          value={row.frequencyPreset}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, frequencyPreset: v } : r)));
                            if (errors[`med-${idx}-freq`]) setErrors((err) => ({ ...err, [`med-${idx}-freq`]: '' }));
                          }}
                          className="form-input"
                          style={{ fontSize: '0.82rem' }}
                        >
                          {FREQUENCY_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                        {row.frequencyPreset === 'Custom' && (
                          <input
                            type="text"
                            disabled={isSaving}
                            placeholder="Custom frequency..."
                            value={row.frequencyCustom}
                            onChange={(e) => {
                              const v = e.target.value;
                              setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, frequencyCustom: v } : r)));
                              if (errors[`med-${idx}-freq`]) setErrors((err) => ({ ...err, [`med-${idx}-freq`]: '' }));
                            }}
                            className="form-input"
                            style={{ marginTop: '6px', fontSize: '0.8rem', borderColor: errors[`med-${idx}-freq`] ? 'var(--danger)' : undefined }}
                          />
                        )}
                        {errors[`med-${idx}-freq`] && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--danger)', marginTop: '3px' }}>
                            {errors[`med-${idx}-freq`]}
                          </div>
                        )}
                      </div>

                      <div data-error-key={`med-${idx}-dur`}>
                        <label className="form-label" style={{ fontSize: '0.72rem' }}>Duration *</label>
                        <input
                          type="text"
                          disabled={isSaving}
                          placeholder="e.g. 5 days"
                          value={row.duration}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, duration: v } : r)));
                            if (errors[`med-${idx}-dur`]) setErrors((err) => ({ ...err, [`med-${idx}-dur`]: '' }));
                          }}
                          className="form-input"
                          style={{ fontSize: '0.82rem', borderColor: errors[`med-${idx}-dur`] ? 'var(--danger)' : undefined }}
                        />
                        {errors[`med-${idx}-dur`] && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--danger)', marginTop: '3px' }}>
                            {errors[`med-${idx}-dur`]}
                          </div>
                        )}
                      </div>

                      <div data-error-key={`med-${idx}-inst`}>
                        <label className="form-label" style={{ fontSize: '0.72rem' }}>Instructions *</label>
                        <select
                          disabled={isSaving}
                          value={row.instructionsPreset}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, instructionsPreset: v } : r)));
                            if (errors[`med-${idx}-inst`]) setErrors((err) => ({ ...err, [`med-${idx}-inst`]: '' }));
                          }}
                          className="form-input"
                          style={{ fontSize: '0.82rem' }}
                        >
                          {INSTRUCTION_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                        {row.instructionsPreset === 'Custom' && (
                          <input
                            type="text"
                            disabled={isSaving}
                            placeholder="Custom instructions..."
                            value={row.instructionsCustom}
                            onChange={(e) => {
                              const v = e.target.value;
                              setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, instructionsCustom: v } : r)));
                              if (errors[`med-${idx}-inst`]) setErrors((err) => ({ ...err, [`med-${idx}-inst`]: '' }));
                            }}
                            className="form-input"
                            style={{ marginTop: '6px', fontSize: '0.8rem', borderColor: errors[`med-${idx}-inst`] ? 'var(--danger)' : undefined }}
                          />
                        )}
                        {errors[`med-${idx}-inst`] && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--danger)', marginTop: '3px' }}>
                            {errors[`med-${idx}-inst`]}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Electronic Signature Pad */}
            <div data-error-key="signature">
              <SignaturePad
                value={signatureData}
                disabled={isSaving}
                error={errors.signature}
                onChange={(url) => {
                  setSignatureData(url);
                  if (errors.signature) setErrors((prev) => ({ ...prev, signature: '' }));
                }}
              />
            </div>

            {/* Finalise Confirmation Banner */}
            {showFinalizeConfirm && (
              <div
                className="surface-inset"
                style={{
                  padding: '14px',
                  border: '1px solid var(--gold)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-main)' }}>
                  Are you sure you want to finalise this prescription? Once finalised, it cannot be directly edited.
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button
                    type="button"
                    disabled={isSaving}
                    className="btn-secondary"
                    onClick={() => setShowFinalizeConfirm(false)}
                  >
                    Go Back
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    className="btn-primary"
                    onClick={() => void handleConfirmFinalize()}
                  >
                    {isSaving ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />}
                    <span>{isSaving ? 'Finalising...' : 'Confirm Finalise'}</span>
                  </button>
                </div>
              </div>
            )}

            {showCancelBox && (
              <div className="surface-inset" style={{ padding: '14px', border: '1px solid var(--danger)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--danger)' }}>
                  Confirm Draft Cancellation {activeRecord?.previousPrescriptionId ? '(the previous finalised version will remain active)' : ''}
                </div>
                <input
                  type="text"
                  disabled={isSaving}
                  placeholder="Enter cancellation reason (required)..."
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="form-input"
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button type="button" disabled={isSaving} className="btn-secondary" onClick={() => setShowCancelBox(false)}>
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    className="btn-primary"
                    style={{ backgroundColor: 'var(--danger)', borderColor: 'var(--danger)' }}
                    onClick={() => void handleCancelSubmit()}
                  >
                    <Ban size={14} />
                    <span>{isSaving ? 'Cancelling...' : 'Confirm Cancel Draft'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap', paddingTop: '6px' }}>
              {activeRecord && activeRecord.status === 'DRAFT' && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setShowCancelBox(true)}
                  className="btn-secondary"
                  style={{ color: 'var(--danger)', borderColor: 'var(--danger-border)' }}
                >
                  <Ban size={14} />
                  <span>Cancel Draft</span>
                </button>
              )}
              <button
                type="button"
                disabled={isSaving}
                onClick={attemptClose}
                className="btn-secondary"
              >
                Close
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleSaveDraft()}
                className="btn-secondary"
              >
                {isSaving ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
                <span>{isSaving ? 'Saving...' : 'Save Draft'}</span>
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleRequestFinalize}
                className="btn-primary"
              >
                {isSaving ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />}
                <span>{isSaving ? 'Finalising...' : 'Finalise'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
