import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../auth/AuthContext';
import { Modal } from '../common/Modal';
import { UserPlus, PlusCircle, AlertTriangle, FileText, ChevronRight } from 'lucide-react';

export const QuickActionsCard: React.FC = () => {
  const {
    addPatient,
    addVisit,
    selectedHospitalId,
    patients,
    addToast,
  } = useApp();
  const { can } = useAuth();
  const canRegister = can('patients:register');
  const canRecordVisit = can('visits:record');
  const navigate = useNavigate();

  // Modals
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showVisitModal, setShowVisitModal] = useState(false);

  // Form states - Patient
  const [pId, setPId] = useState('');
  const [pName, setPName] = useState('');
  const [pAge, setPAge] = useState('32');
  const [pGender, setPGender] = useState('Male');
  const [pBlood, setPBlood] = useState('O+');
  const [pPhone, setPPhone] = useState('');
  const [pLoading, setPLoading] = useState(false);

  // Form states - Visit
  const [vPatientId, setVPatientId] = useState('');
  const [vTriage, setVTriage] = useState('2');
  const [vComplaint, setVComplaint] = useState('');
  const [vAdmitQueue, setVAdmitQueue] = useState(true);
  const [vLoading, setVLoading] = useState(false);

  const handleRegisterPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRegister) {
      addToast('error', 'Access Denied', 'Your role cannot register patients.');
      return;
    }
    if (!pId.trim() || !pName.trim()) return;
    setPLoading(true);
    const res = await addPatient({
      patientId: pId.trim(),
      name: pName.trim(),
      age: parseInt(pAge, 10) || 25,
      gender: pGender,
      bloodGroup: pBlood,
      contactPhone: pPhone.trim() || 'Not provided',
    });
    setPLoading(false);
    if (res) {
      setPId('');
      setPName('');
      setPPhone('');
      setShowRegisterModal(false);
    }
  };

  const handleAddVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRecordVisit) {
      addToast('error', 'Access Denied', 'Your role cannot record new visits.');
      return;
    }
    if (!vPatientId || !vComplaint.trim()) return;
    setVLoading(true);
    const res = await addVisit({
      patientId: vPatientId,
      triageLevel: parseInt(vTriage, 10) || 3,
      chiefComplaint: vComplaint.trim(),
      admitToEmergencyQueue: vAdmitQueue,
      arrivalTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    setVLoading(false);
    if (res) {
      setVPatientId('');
      setVComplaint('');
      setShowVisitModal(false);
    }
  };

  return (
    <div className="content-card">
      <div className="card-header" style={{ marginBottom: '14px' }}>
        <div>
          <h2 className="card-title">Concierge Actions</h2>
          <p className="card-subtitle">Direct admission &amp; registry tools</p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {canRegister && (
          <button
            type="button"
            onClick={() => setShowRegisterModal(true)}
            className="quick-action-item"
            disabled={!selectedHospitalId}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div className="quick-action-icon" style={{ backgroundColor: 'var(--info-soft)', color: 'var(--info)' }}>
                <UserPlus size={15} />
              </div>
              <span>Register Patient</span>
            </div>
            <ChevronRight size={15} style={{ color: 'var(--text-muted)' }} />
          </button>
        )}

        {canRecordVisit && (
          <button
            type="button"
            onClick={() => setShowVisitModal(true)}
            className="quick-action-item"
            disabled={!selectedHospitalId}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div className="quick-action-icon" style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}>
                <PlusCircle size={15} />
              </div>
              <span>Add Clinical Visit</span>
            </div>
            <ChevronRight size={15} style={{ color: 'var(--text-muted)' }} />
          </button>
        )}

        <button
          type="button"
          onClick={() => navigate('/dashboard/queue')}
          className="quick-action-item"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="quick-action-icon" style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}>
              <AlertTriangle size={15} />
            </div>
            <span>Open Emergency Queue</span>
          </div>
          <ChevronRight size={15} style={{ color: 'var(--text-muted)' }} />
        </button>

        <button
          type="button"
          onClick={() => navigate('/patients')}
          className="quick-action-item"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="quick-action-icon" style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }}>
              <FileText size={15} />
            </div>
            <span>Browse Patient Records</span>
          </div>
          <ChevronRight size={15} style={{ color: 'var(--text-muted)' }} />
        </button>
      </div>

      {/* Register Patient Modal */}
      <Modal
        isOpen={showRegisterModal}
        onClose={() => setShowRegisterModal(false)}
        title="Register New Patient"
        subtitle={`Inserting into custom Hash Table & BST (Facility ${selectedHospitalId || '—'})`}
      >
        <form onSubmit={handleRegisterPatient} style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
          <div>
            <label className="form-label" htmlFor="qa-pat-id">Patient ID *</label>
            <input
              id="qa-pat-id"
              type="text"
              required
              placeholder="e.g. 1009"
              value={pId}
              onChange={(e) => setPId(e.target.value)}
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label" htmlFor="qa-pat-name">Full Name *</label>
            <input
              id="qa-pat-name"
              type="text"
              required
              placeholder="e.g. Ananya Sen"
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              className="form-input"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label className="form-label" htmlFor="qa-pat-age">Age</label>
              <input
                id="qa-pat-age"
                type="number"
                min="0"
                max="125"
                value={pAge}
                onChange={(e) => setPAge(e.target.value)}
                className="form-input"
              />
            </div>
            <div>
              <label className="form-label" htmlFor="qa-pat-gender">Gender</label>
              <select
                id="qa-pat-gender"
                value={pGender}
                onChange={(e) => setPGender(e.target.value)}
                className="form-input"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label className="form-label" htmlFor="qa-pat-blood">Blood Group</label>
              <select
                id="qa-pat-blood"
                value={pBlood}
                onChange={(e) => setPBlood(e.target.value)}
                className="form-input"
              >
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="qa-pat-phone">Contact Phone</label>
              <input
                id="qa-pat-phone"
                type="text"
                placeholder="+91 98765 43210"
                value={pPhone}
                onChange={(e) => setPPhone(e.target.value)}
                className="form-input"
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button
              type="button"
              onClick={() => setShowRegisterModal(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pLoading}
              className="btn-primary"
            >
              {pLoading ? 'Registering...' : 'Register Patient'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Visit Modal */}
      <Modal
        isOpen={showVisitModal}
        onClose={() => setShowVisitModal(false)}
        title="Record Clinical Visit"
        subtitle="Appends to Linked List visit history & optionally enqueues into Min-Heap"
      >
        <form onSubmit={handleAddVisit} style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
          {patients.length === 0 && (
            <div className="surface-inset" style={{ fontSize: '0.8rem', color: 'var(--warning)' }}>
              No registered patients in this hospital yet. Please register a patient first.
            </div>
          )}

          <div>
            <label className="form-label" htmlFor="qa-visit-pat">Select Patient *</label>
            <select
              id="qa-visit-pat"
              value={vPatientId}
              onChange={(e) => setVPatientId(e.target.value)}
              className="form-input"
              required
            >
              <option value="">-- Choose Patient --</option>
              {patients.map((p) => (
                <option key={p.patientId} value={p.patientId}>
                  {p.name} ({p.patientId})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label" htmlFor="qa-visit-triage">Triage Severity (1 = Highest / Critical) *</label>
            <select
              id="qa-visit-triage"
              value={vTriage}
              onChange={(e) => setVTriage(e.target.value)}
              className="form-input"
            >
              <option value="1">Level 1 - Critical (Immediate resuscitation)</option>
              <option value="2">Level 2 - Emergency (Chest pain, acute distress)</option>
              <option value="3">Level 3 - Urgent (Severe pain, high fever)</option>
              <option value="4">Level 4 - Less Urgent (Mild trauma)</option>
              <option value="5">Level 5 - Non-Urgent (Routine follow-up)</option>
            </select>
          </div>

          <div>
            <label className="form-label" htmlFor="qa-visit-complaint">Chief Complaint / Symptoms *</label>
            <textarea
              id="qa-visit-complaint"
              required
              rows={3}
              placeholder="e.g. Acute chest discomfort radiating to left arm..."
              value={vComplaint}
              onChange={(e) => setVComplaint(e.target.value)}
              className="form-input"
              style={{ resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
            <input
              type="checkbox"
              id="admitQueue"
              checked={vAdmitQueue}
              onChange={(e) => setVAdmitQueue(e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: 'var(--accent)', cursor: 'pointer' }}
            />
            <label htmlFor="admitQueue" style={{ fontSize: '0.82rem', color: 'var(--text-main)', cursor: 'pointer' }}>
              Admit directly to Emergency Min-Heap Queue
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button
              type="button"
              onClick={() => setShowVisitModal(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={vLoading || patients.length === 0}
              className="btn-primary"
            >
              {vLoading ? 'Recording...' : 'Record Visit'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
