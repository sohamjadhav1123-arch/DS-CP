import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../auth/AuthContext';
import { Modal } from '../components/common/Modal';
import { Building2, Plus, BedDouble, Users, AlertTriangle, MapPin, CheckCircle2 } from 'lucide-react';

export const HospitalsPage: React.FC = () => {
  const {
    hospitals,
    selectedHospitalId,
    setSelectedHospitalId,
    addHospital,
    isConnected,
    addToast,
  } = useApp();
  const { can } = useAuth();
  const canAddHospital = can('hospitals:add');

  const [showAddModal, setShowAddModal] = useState(false);
  const [hId, setHId] = useState('');
  const [hName, setHName] = useState('');
  const [hCity, setHCity] = useState('');
  const [hBeds, setHBeds] = useState('50');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAddHospital) {
      addToast('error', 'Access Denied', 'Only Admins can add medical centers.');
      return;
    }
    if (!hId.trim() || !hName.trim() || !hCity.trim()) return;
    setIsSubmitting(true);
    const res = await addHospital({
      hospitalId: hId.trim(),
      name: hName.trim(),
      city: hCity.trim(),
      totalEmergencyBeds: parseInt(hBeds, 10) || 20,
    });
    setIsSubmitting(false);
    if (res) {
      setHId('');
      setHName('');
      setHCity('');
      setHBeds('50');
      setShowAddModal(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Editorial Header */}
      <div className="content-card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="card-icon-wrapper icon-purple" style={{ width: '40px', height: '40px' }}>
              <Building2 size={20} strokeWidth={1.8} />
            </div>
            <div>
              <h1 className="page-title">Medical Centers Network</h1>
              <p className="card-subtitle" style={{ marginTop: '4px' }}>
                Multi-facility coordination where each center maintains an isolated Emergency Min-Heap and Hash Table registry.
              </p>
            </div>
          </div>

          {canAddHospital && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              disabled={!isConnected}
              className="btn-primary"
              style={{ padding: '10px 18px', fontSize: '0.85rem' }}
            >
              <Plus size={15} />
              <span>Add Medical Center</span>
            </button>
          )}
        </div>
      </div>

      {/* Hospital Cards Grid */}
      {hospitals.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '18px' }}>
          {hospitals.map((h) => {
            const isSelected = h.hospitalId === selectedHospitalId;
            return (
              <div
                key={h.hospitalId}
                className="content-card"
                style={{
                  borderColor: isSelected ? 'var(--gold)' : 'var(--border-light)',
                  borderWidth: isSelected ? '1.5px' : '1px',
                  position: 'relative',
                }}
              >
                {isSelected && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      right: 0,
                      backgroundColor: 'var(--gold)',
                      color: '#0A0D11',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      padding: '4px 11px',
                      borderBottomLeftRadius: '10px',
                    }}
                  >
                    Active Facility
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', marginBottom: '16px' }}>
                  <div
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '11px',
                      backgroundColor: isSelected ? 'var(--gold-soft)' : 'var(--bg-subtle)',
                      border: `1px solid ${isSelected ? 'var(--gold)' : 'var(--border-light)'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isSelected ? 'var(--gold)' : 'var(--text-muted)',
                      flexShrink: 0,
                    }}
                  >
                    <Building2 size={22} strokeWidth={1.7} />
                  </div>
                  <div style={{ minWidth: 0, paddingRight: isSelected ? '74px' : '0' }}>
                    <h3
                      className="font-serif"
                      style={{ fontSize: '1.22rem', fontWeight: 600, color: 'var(--text-main)', margin: 0, lineHeight: 1.2 }}
                    >
                      {h.name}
                    </h3>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        color: 'var(--text-muted)',
                        fontSize: '0.8rem',
                        marginTop: '4px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <MapPin size={13} />
                      <span>{h.city}</span>
                      <span style={{ color: 'var(--text-subtle)' }}>·</span>
                      <span className="font-mono">ID {h.hospitalId}</span>
                    </div>
                  </div>
                </div>

                {/* Facility Metrics */}
                <div
                  className="surface-inset"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                    fontSize: '0.8125rem',
                    marginBottom: '16px',
                  }}
                >
                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Emergency Beds</div>
                    <div className="font-mono tabular-nums" style={{ fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                      <BedDouble size={14} style={{ color: 'var(--sage)' }} />
                      <span>{h.totalEmergencyBeds}</span>
                    </div>
                  </div>

                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Engine Status</div>
                    <div style={{ fontWeight: 600, color: 'var(--sage)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                      <CheckCircle2 size={14} />
                      <span>Online</span>
                    </div>
                  </div>

                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Patients</div>
                    <div className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                      <Users size={14} style={{ color: 'var(--info)' }} />
                      <span>{h.registeredPatientCount ?? 0}</span>
                    </div>
                  </div>

                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Active Queue</div>
                    <div className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                      <AlertTriangle size={14} />
                      <span>{h.activeQueueSize ?? 0}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedHospitalId(h.hospitalId)}
                  disabled={isSelected}
                  className={isSelected ? 'btn-secondary' : 'btn-primary'}
                  style={{ width: '100%' }}
                >
                  {isSelected ? 'Currently Selected' : 'Switch to this Center'}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="content-card" style={{ textAlign: 'center', padding: '44px 24px', color: 'var(--text-muted)' }}>
          {isConnected
            ? 'No medical centers are registered yet. Click "Add Medical Center" to configure your first hospital.'
            : 'Unable to fetch medical centers while the C++ backend REST API is offline.'}
        </div>
      )}

      {/* Add Hospital Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add Medical Center"
        subtitle="Registers a new facility into SQLite storage and the SmartER coordinator"
      >
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
          <div>
            <label className="form-label" htmlFor="hosp-add-id">Hospital ID *</label>
            <input
              id="hosp-add-id"
              type="text"
              required
              placeholder="e.g. 103"
              value={hId}
              onChange={(e) => setHId(e.target.value)}
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label" htmlFor="hosp-add-name">Hospital Name *</label>
            <input
              id="hosp-add-name"
              type="text"
              required
              placeholder="e.g. Apollo Memorial Hospital"
              value={hName}
              onChange={(e) => setHName(e.target.value)}
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label" htmlFor="hosp-add-city">City / Location *</label>
            <input
              id="hosp-add-city"
              type="text"
              required
              placeholder="e.g. Pune"
              value={hCity}
              onChange={(e) => setHCity(e.target.value)}
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label" htmlFor="hosp-add-beds">Emergency Bed Capacity *</label>
            <input
              id="hosp-add-beds"
              type="number"
              min="1"
              required
              value={hBeds}
              onChange={(e) => setHBeds(e.target.value)}
              className="form-input"
            />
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
              {isSubmitting ? 'Registering...' : 'Register Facility'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
