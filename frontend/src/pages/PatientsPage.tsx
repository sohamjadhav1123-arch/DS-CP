import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../context/AppContext';
import { useAuth } from '../auth/AuthContext';
import { Patient } from '../types/api';
import { Modal } from '../components/common/Modal';
import { StatusBadge } from '../components/common/StatusBadge';
import { TriageBadge } from '../components/common/TriageBadge';
import { getPrescriptionStateLabel } from '../components/prescription/PrescriptionView';
import { Users, UserPlus, Search, Phone, Heart, Calendar, ArrowUpDown, FileText, Trash2 } from 'lucide-react';

const avatarPalette = ['#1E3A5F', '#2D5E4F', '#9A7B4F', '#5B4B8A', '#7B3F3F', '#3B5E7A'];

export const PatientsPage: React.FC = () => {
  const { patients, visits, selectedHospital, selectedHospitalId, addPatient, deletePatient, addToast, prescriptionSummaries, openPrescriptionModal, openPrescriptionView } = useApp();
  const { user, can } = useAuth();
  const canRegister = can('patients:register');
  const canDelete = can('patients:delete');
  const canViewClinical = can('patients:viewClinical');
  const canViewPrescriptionSummary = user?.role === 'Doctor' || user?.role === 'Triage Nurse';
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [sortByIdBst, setSortByIdBst] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [inspectPatient, setInspectPatient] = useState<Patient | null>(null);
  const [patientToDelete, setPatientToDelete] = useState<Patient | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form states
  const [pId, setPId] = useState('');
  const [pName, setPName] = useState('');
  const [pAge, setPAge] = useState('28');
  const [pGender, setPGender] = useState('Female');
  const [pBlood, setPBlood] = useState('A+');
  const [pPhone, setPPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredPatients = patients
    .filter(
      (p) =>
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.patientId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.bloodGroup || '').toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => {
      if (!sortByIdBst) return 0;
      return a.patientId.localeCompare(b.patientId, undefined, { numeric: true });
    });

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRegister) {
      addToast('error', 'Access Denied', 'Your role cannot register patients.');
      return;
    }
    if (!pId.trim() || !pName.trim()) return;
    setIsSubmitting(true);
    const res = await addPatient({
      patientId: pId.trim(),
      name: pName.trim(),
      age: parseInt(pAge, 10) || 20,
      gender: pGender,
      bloodGroup: pBlood,
      contactPhone: pPhone.trim() || 'Not provided',
    });
    setIsSubmitting(false);
    if (res) {
      setPId('');
      setPName('');
      setPPhone('');
      setShowAddModal(false);
    }
  };

  const inspectVisits = inspectPatient
    ? visits.filter((v) => v.patientId === inspectPatient.patientId)
    : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Editorial Header */}
      <div className="content-card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="card-icon-wrapper icon-blue" style={{ width: '40px', height: '40px' }}>
              <Users size={20} strokeWidth={1.8} />
            </div>
            <div>
              <h1 className="page-title">Patient Registry</h1>
              <p className="card-subtitle" style={{ marginTop: '4px' }}>
                {selectedHospital ? `${selectedHospital.name} · ` : ''}
                Custom Separate-Chaining Hash Table with <span className="font-mono">O(1)</span> lookup and Binary Search Tree ordered index.
              </p>
            </div>
          </div>

          {canRegister && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              disabled={!selectedHospitalId}
              className="btn-primary"
              style={{ padding: '10px 18px', fontSize: '0.85rem' }}
            >
              <UserPlus size={15} />
              <span>Register New Patient</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Table Card */}
      <div className="content-card" style={{ padding: 0 }}>
        {/* Search & BST Sort Bar */}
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
                placeholder="Search by name, ID, or blood group..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '34px', fontSize: '0.82rem' }}
              />
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Showing <strong style={{ color: 'var(--text-main)' }}>{filteredPatients.length}</strong> of {patients.length} patient(s)
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSortByIdBst((v) => !v)}
            className={`filter-pill ${sortByIdBst ? 'active' : ''}`}
            title="Toggle Binary Search Tree ascending ID order"
          >
            <ArrowUpDown size={13} style={{ marginRight: '5px' }} />
            <span>BST ID Order: {sortByIdBst ? 'Sorted' : 'Default'}</span>
          </button>
        </div>

        {/* Patients Table */}
        <div className="smarter-table-wrapper" style={{ padding: '0 8px 8px 8px' }}>
          <table className="smarter-table">
            <thead>
              <tr>
                <th>Patient ID</th>
                <th>Full Name</th>
                <th>Age / Gender</th>
                <th>Blood Group</th>
                <th>Contact</th>
                <th>Hospital</th>
                <th style={{ textAlign: 'right' }}>Record</th>
              </tr>
            </thead>
            <tbody>
              {filteredPatients.map((p, index) => {
                const bg = avatarPalette[index % avatarPalette.length];

                return (
                  <tr key={p.patientId}>
                    <td>
                      <span className="id-chip">{p.patientId}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div
                          className="avatar-circle"
                          style={{
                            backgroundColor: bg,
                            color: '#FFFFFF',
                            width: '32px',
                            height: '32px',
                            fontSize: '0.75rem',
                          }}
                        >
                          {p.name.charAt(0).toUpperCase()}
                        </div>
                        <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{p.name}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
                        <Calendar size={13} style={{ color: 'var(--text-subtle)' }} />
                        <span>{p.age} yrs</span>
                        <span style={{ color: 'var(--text-subtle)' }}>·</span>
                        <span>{p.gender}</span>
                      </div>
                    </td>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          backgroundColor: 'var(--danger-soft)',
                          border: '1px solid var(--danger-border)',
                          padding: '2px 9px',
                          borderRadius: '999px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          color: 'var(--danger)',
                        }}
                      >
                        <Heart size={11} fill="currentColor" />
                        <span>{p.bloodGroup || 'O+'}</span>
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                        <Phone size={13} />
                        <span>{p.contactPhone || 'Not provided'}</span>
                      </div>
                    </td>
                    <td>
                      <span className="font-mono" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {p.hospitalId}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => setInspectPatient(p)}
                          className="btn-secondary"
                          style={{ padding: '5px 11px', fontSize: '0.76rem' }}
                        >
                          <FileText size={12} />
                          <span>View Record</span>
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setPatientToDelete(p)}
                            className="btn-secondary"
                            style={{
                              padding: '5px 10px',
                              fontSize: '0.76rem',
                              color: 'var(--danger)',
                              borderColor: 'var(--danger-border)',
                            }}
                            title={`Delete patient ${p.name}`}
                          >
                            <Trash2 size={12} />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredPatients.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-muted)' }}>
                    {patients.length === 0
                      ? 'No patients registered yet for this medical center.'
                      : 'No patients match your search criteria.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Register Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Register Patient in Hash Table"
        subtitle={`Adding patient record for Facility ${selectedHospitalId || '—'}`}
      >
        <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
          <div>
            <label className="form-label" htmlFor="pat-reg-id">Patient ID *</label>
            <input
              id="pat-reg-id"
              type="text"
              required
              placeholder="e.g. 1010"
              value={pId}
              onChange={(e) => setPId(e.target.value)}
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label" htmlFor="pat-reg-name">Full Name *</label>
            <input
              id="pat-reg-name"
              type="text"
              required
              placeholder="e.g. Meera Raman"
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              className="form-input"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label className="form-label" htmlFor="pat-reg-age">Age</label>
              <input
                id="pat-reg-age"
                type="number"
                min="0"
                max="125"
                value={pAge}
                onChange={(e) => setPAge(e.target.value)}
                className="form-input"
              />
            </div>
            <div>
              <label className="form-label" htmlFor="pat-reg-gender">Gender</label>
              <select
                id="pat-reg-gender"
                value={pGender}
                onChange={(e) => setPGender(e.target.value)}
                className="form-input"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label className="form-label" htmlFor="pat-reg-blood">Blood Group</label>
              <select
                id="pat-reg-blood"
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
              <label className="form-label" htmlFor="pat-reg-phone">Contact Phone</label>
              <input
                id="pat-reg-phone"
                type="text"
                placeholder="+91 98234 56789"
                value={pPhone}
                onChange={(e) => setPPhone(e.target.value)}
                className="form-input"
              />
            </div>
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
              disabled={isSubmitting}
              className="btn-primary"
            >
              {isSubmitting ? 'Registering...' : 'Save Patient'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Patient Record & Linked-List History Modal */}
      <Modal
        isOpen={inspectPatient !== null}
        onClose={() => setInspectPatient(null)}
        title={inspectPatient?.name || 'Patient Record'}
        subtitle={inspectPatient ? `Hash Table ID ${inspectPatient.patientId} · Facility ${inspectPatient.hospitalId}` : undefined}
      >
        {inspectPatient && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="surface-inset" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '0.84rem' }}>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Demographics</div>
                <div style={{ fontWeight: 600, color: 'var(--text-main)', marginTop: '2px' }}>
                  {inspectPatient.age} yrs · {inspectPatient.gender}
                </div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Blood Group</div>
                <div style={{ fontWeight: 700, color: 'var(--danger)', marginTop: '2px' }}>
                  {inspectPatient.bloodGroup || 'Unknown'}
                </div>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Contact Phone</div>
                <div style={{ fontWeight: 500, color: 'var(--text-main)', marginTop: '2px' }}>
                  {inspectPatient.contactPhone || 'Not provided'}
                </div>
              </div>
            </div>

            {canViewClinical ? (
              <div>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: '8px' }}>
                  Linked-List Visit Timeline ({inspectVisits.length})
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
                          {v.diagnosis && (
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                              Diagnosis / Notes: {v.diagnosis}
                            </div>
                          )}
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
                    No clinical visits recorded yet for this patient.
                  </div>
                )}
              </div>
            ) : (
              <div className="surface-inset" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Clinical diagnoses and visit notes are restricted to Doctors, Triage Nurses, and Admins.
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              {canViewClinical && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setInspectPatient(null);
                    navigate('/visits');
                  }}
                >
                  Manage Visits
                </button>
              )}
              <button type="button" className="btn-primary" onClick={() => setInspectPatient(null)}>
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Patient Confirmation Modal */}
      <Modal
        isOpen={patientToDelete !== null}
        onClose={() => !isDeleting && setPatientToDelete(null)}
        title="Delete Patient Record"
        subtitle={patientToDelete ? `${patientToDelete.name} (${patientToDelete.patientId})` : undefined}
      >
        {patientToDelete && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Are you sure you want to permanently delete <strong>{patientToDelete.name}</strong> (ID:{' '}
              <span className="font-mono">{patientToDelete.patientId}</span>)? This will also remove their visit history and any active emergency queue entry.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn-secondary"
                disabled={isDeleting}
                onClick={() => setPatientToDelete(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={isDeleting}
                style={{ backgroundColor: 'var(--danger)', borderColor: 'var(--danger)' }}
                onClick={async () => {
                  if (!canDelete) {
                    addToast('error', 'Access Denied', 'Your role cannot delete patients.');
                    return;
                  }
                  setIsDeleting(true);
                  const ok = await deletePatient(patientToDelete.patientId);
                  setIsDeleting(false);
                  if (ok) {
                    if (inspectPatient?.patientId === patientToDelete.patientId) {
                      setInspectPatient(null);
                    }
                    setPatientToDelete(null);
                  }
                }}
              >
                <Trash2 size={14} />
                <span>{isDeleting ? 'Deleting...' : 'Delete Patient'}</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
