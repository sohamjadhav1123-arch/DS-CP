import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../auth/AuthContext';
import { TriageBadge } from '../components/common/TriageBadge';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import {
  AlertTriangle,
  Play,
  Clock,
  ArrowUpDown,
  Search,
  Filter,
  Layers,
  Sparkles,
} from 'lucide-react';

export const EmergencyQueuePage: React.FC = () => {
  const { queue, serveNext, updateTriage, selectedHospital, addToast } = useApp();
  const { can } = useAuth();
  const canServe = can('queue:serveNext');
  const canUpdateTriage = can('queue:updateTriage');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTriageFilter, setSelectedTriageFilter] = useState<string>('all');
  const [isServing, setIsServing] = useState(false);

  // Edit triage modal
  const [editPatient, setEditPatient] = useState<{ id: string; name: string; currentTriage: number } | null>(null);
  const [newTriageLevel, setNewTriageLevel] = useState<number>(1);
  const [isUpdatingTriage, setIsUpdatingTriage] = useState(false);

  const filteredQueue = queue.filter((entry) => {
    const matchesSearch =
      (entry.patientName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      entry.patientId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter =
      selectedTriageFilter === 'all' || entry.triageLevel.toString() === selectedTriageFilter;
    return matchesSearch && matchesFilter;
  });

  const handleServe = async () => {
    if (!canServe) {
      addToast('error', 'Access Denied', 'Your role cannot serve or extract patients from the queue.');
      return;
    }
    setIsServing(true);
    await serveNext();
    setIsServing(false);
  };

  const openTriageModal = (entry: { patientId: string; patientName: string; triageLevel: number }) => {
    if (!canUpdateTriage) {
      addToast('error', 'Access Denied', 'Your role cannot update triage levels.');
      return;
    }
    setEditPatient({
      id: entry.patientId,
      name: entry.patientName || `Patient ${entry.patientId}`,
      currentTriage: entry.triageLevel,
    });
    setNewTriageLevel(entry.triageLevel);
  };

  const handleUpdateTriageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUpdateTriage) {
      addToast('error', 'Access Denied', 'Your role cannot update triage levels.');
      return;
    }
    if (!editPatient) return;
    setIsUpdatingTriage(true);
    const ok = await updateTriage(editPatient.id, newTriageLevel);
    setIsUpdatingTriage(false);
    if (ok) {
      setEditPatient(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Editorial Header */}
      <div className="content-card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div className="card-icon-wrapper icon-danger" style={{ width: '40px', height: '40px' }}>
                <AlertTriangle size={20} strokeWidth={1.8} />
              </div>
              <div>
                <h1 className="page-title">Emergency Priority Queue</h1>
                <p className="card-subtitle" style={{ marginTop: '4px' }}>
                  {selectedHospital ? `${selectedHospital.name} · ` : ''}
                  Live C++ Min-Heap ordering patients by clinical triage (1 = Critical) and arrival sequence in{' '}
                  <span className="font-mono">O(log n)</span>.
                </p>
              </div>
            </div>
          </div>

          {canServe && (
            <button
              type="button"
              onClick={handleServe}
              disabled={isServing || queue.length === 0}
              className="btn-danger"
              style={{ padding: '10px 20px', fontSize: '0.85rem' }}
            >
              <Play size={14} fill="currentColor" />
              <span>{isServing ? 'Serving...' : 'Serve Highest Priority Patient'}</span>
            </button>
          )}
        </div>

        {/* Architectural Callout */}
        <div
          className="surface-inset"
          style={{
            marginTop: '18px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: '0.8125rem',
            color: 'var(--text-secondary)',
          }}
        >
          <Layers size={17} style={{ color: 'var(--gold)', flexShrink: 0 }} />
          <span>
            <strong style={{ color: 'var(--text-main)' }}>Min-Heap Guarantee:</strong> The top-ranked patient always holds the lowest numerical triage level. Equal priorities are served strictly in FIFO arrival sequence, with root extraction in{' '}
            <span className="font-mono">O(log n)</span>.
          </span>
        </div>
      </div>

      {/* Filter and Table Card */}
      <div className="content-card" style={{ padding: 0 }}>
        {/* Controls Bar */}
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
          <div style={{ position: 'relative', width: '280px', maxWidth: '100%' }}>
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
              placeholder="Search by name or ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="form-input"
              style={{ paddingLeft: '34px', fontSize: '0.82rem' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <Filter size={14} style={{ color: 'var(--text-muted)', marginRight: '2px' }} />
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600, marginRight: '4px' }}>
              Triage:
            </span>
            {['all', '1', '2', '3', '4', '5'].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedTriageFilter(lvl)}
                className={`filter-pill ${selectedTriageFilter === lvl ? 'active' : ''}`}
              >
                {lvl === 'all' ? 'All' : `Level ${lvl}`}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="smarter-table-wrapper" style={{ padding: '0 8px 8px 8px' }}>
          <table className="smarter-table">
            <thead>
              <tr>
                <th style={{ width: '60px' }}>Rank</th>
                <th>Patient Name</th>
                <th>Patient ID</th>
                <th>Triage Severity</th>
                <th>Arrival Sequence</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredQueue.map((entry) => (
                <tr key={`${entry.patientId}-${entry.rank}`}>
                  <td>
                    <span
                      className="font-mono tabular-nums"
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        backgroundColor: entry.rank === 1 ? 'var(--danger-soft)' : 'var(--bg-elevated)',
                        color: entry.rank === 1 ? 'var(--danger)' : 'var(--text-secondary)',
                        border: `1px solid ${entry.rank === 1 ? 'var(--danger-border)' : 'var(--border-light)'}`,
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.75rem',
                      }}
                    >
                      {entry.rank}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                      {entry.patientName || `Patient ${entry.patientId}`}
                    </span>
                  </td>
                  <td>
                    <span className="id-chip">{entry.patientId}</span>
                  </td>
                  <td>
                    <TriageBadge level={entry.triageLevel} showSeverity />
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                      <Clock size={13} />
                      <span className="font-mono">Seq #{entry.arrivalSequence}</span>
                    </div>
                  </td>
                  <td>
                    <StatusBadge status="Waiting" />
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                      {canUpdateTriage && (
                        <button
                          type="button"
                          onClick={() => openTriageModal(entry)}
                          className="btn-secondary"
                          style={{ padding: '5px 11px', fontSize: '0.76rem' }}
                        >
                          <ArrowUpDown size={12} />
                          <span>Update Triage</span>
                        </button>
                      )}

                      {canServe && entry.rank === 1 && (
                        <button
                          type="button"
                          onClick={handleServe}
                          disabled={isServing}
                          className="btn-primary"
                          style={{
                            padding: '5px 12px',
                            fontSize: '0.76rem',
                            backgroundColor: 'var(--sage)',
                            borderColor: 'var(--sage)',
                            color: '#FFFFFF',
                          }}
                        >
                          <Play size={11} fill="currentColor" />
                          <span>Serve</span>
                        </button>
                      )}

                      {!canUpdateTriage && !(canServe && entry.rank === 1) && (
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-subtle)' }}>Read-only</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {filteredQueue.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '44px 16px', color: 'var(--text-muted)' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                      <Sparkles size={26} style={{ color: 'var(--gold)' }} />
                      <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                        {queue.length === 0 ? 'Emergency queue is currently clear.' : 'No waiting patients match this filter.'}
                      </span>
                      <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                        {queue.length === 0
                          ? 'Patients admitted with emergency priority will appear here in triage order.'
                          : 'Try clearing the search term or selecting "All" triage levels.'}
                      </span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Update Triage Modal */}
      <Modal
        isOpen={editPatient !== null}
        onClose={() => setEditPatient(null)}
        title="Update Patient Triage Level"
        subtitle={
          editPatient
            ? `Reheapifying Min-Heap in O(log n) for ${editPatient.name} (ID ${editPatient.id})`
            : undefined
        }
      >
        <form onSubmit={handleUpdateTriageSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label" htmlFor="queue-triage-select">
              Select New Triage Level (Current: Level {editPatient?.currentTriage})
            </label>
            <select
              id="queue-triage-select"
              value={newTriageLevel}
              onChange={(e) => setNewTriageLevel(parseInt(e.target.value, 10))}
              className="form-input"
            >
              <option value="1">1 - Critical (Immediate resuscitation)</option>
              <option value="2">2 - Emergency (Chest pain, acute distress)</option>
              <option value="3">3 - Urgent (Severe abdominal pain, high fever)</option>
              <option value="4">4 - Less Urgent (Mild fracture, sprain)</option>
              <option value="5">5 - Non-Urgent (Minor rashes, suture check)</option>
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
            <button
              type="button"
              onClick={() => setEditPatient(null)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUpdatingTriage}
              className="btn-primary"
            >
              {isUpdatingTriage ? 'Updating...' : 'Update & Reheapify'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
