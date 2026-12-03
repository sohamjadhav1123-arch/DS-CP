import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../auth/AuthContext';
import { QueueEntry } from '../../types/api';
import { TriageBadge } from '../common/TriageBadge';
import { StatusBadge } from '../common/StatusBadge';
import { Modal } from '../common/Modal';
import { AlertTriangle, ArrowRight, MoreVertical, Play, Clock } from 'lucide-react';

interface EmergencyQueueTableProps {
  limit?: number;
  showViewAll?: boolean;
}

export const EmergencyQueueTable: React.FC<EmergencyQueueTableProps> = ({
  limit = 5,
  showViewAll = true,
}) => {
  const { queue, serveNext, addToast } = useApp();
  const { can } = useAuth();
  const canServe = can('queue:serveNext');
  const navigate = useNavigate();
  const [isServing, setIsServing] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<QueueEntry | null>(null);

  const displayedQueue = limit ? queue.slice(0, limit) : queue;

  const handleServe = async () => {
    if (!canServe) {
      addToast('error', 'Access Denied', 'Your role cannot serve patients from the queue.');
      return;
    }
    setIsServing(true);
    await serveNext();
    setIsServing(false);
  };

  return (
    <div className="content-card">
      {/* Header */}
      <div className="card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="card-icon-wrapper icon-danger" style={{ width: '36px', height: '36px' }}>
            <AlertTriangle size={17} strokeWidth={1.8} />
          </div>
          <div>
            <h2 className="card-title">Emergency Queue</h2>
            <p className="card-subtitle">
              Ordered by triage priority (1 = Critical) and arrival sequence via Min-Heap.
            </p>
          </div>
        </div>

        {showViewAll && (
          <button
            type="button"
            onClick={() => navigate('/dashboard/queue')}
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
              <th style={{ width: '44px' }}>#</th>
              <th>Patient Name</th>
              <th>Patient ID</th>
              <th>Triage</th>
              <th>Sequence</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {displayedQueue.map((entry, index) => {
              const seqLabel = entry.arrivalSequence ? `Seq #${entry.arrivalSequence}` : 'Pending';

              return (
                <tr key={`${entry.patientId}-${entry.rank}`}>
                  <td className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--text-muted)' }}>
                    {index + 1}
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
                    <TriageBadge level={entry.triageLevel} showSeverity={!showViewAll} />
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                      <Clock size={13} />
                      <span className="font-mono">{seqLabel}</span>
                    </div>
                  </td>
                  <td>
                    <StatusBadge status="Waiting" />
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                      {canServe && (
                        <button
                          type="button"
                          onClick={handleServe}
                          disabled={isServing || index !== 0}
                          className="btn-primary"
                          style={{ padding: '5px 12px', fontSize: '0.78rem', borderRadius: '7px' }}
                          title={index !== 0 ? 'Min-Heap serves rank #1 patient first' : 'Serve next highest priority patient'}
                        >
                          <Play size={11} fill="currentColor" />
                          <span>{isServing && index === 0 ? 'Serving...' : 'Serve'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedEntry(entry)}
                        className="action-icon-btn"
                        style={{ width: '30px', height: '30px' }}
                        aria-label={`Inspect queue details for ${entry.patientName}`}
                        title="Queue entry details"
                      >
                        <MoreVertical size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {displayedQueue.length === 0 && (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-muted)' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                    <AlertTriangle size={28} style={{ color: 'var(--text-subtle)' }} />
                    <span style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
                      No patients currently waiting in emergency queue.
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Use Quick Actions to register a patient or admit a visit into the Min-Heap.
                    </span>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer Link */}
      {showViewAll && queue.length > limit && (
        <div
          style={{
            paddingTop: '14px',
            marginTop: '8px',
            textAlign: 'right',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => navigate('/dashboard/queue')}
            className="btn-ghost"
            style={{ border: 'none', color: 'var(--gold)' }}
          >
            <span>View Full Queue ({queue.length})</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      {/* Entry Details Modal */}
      <Modal
        isOpen={selectedEntry !== null}
        onClose={() => setSelectedEntry(null)}
        title="Emergency Queue Entry Details"
        subtitle={`Min-Heap priority record for Patient ${selectedEntry?.patientId ?? ''}`}
      >
        {selectedEntry && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.86rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
              <span style={{ color: 'var(--text-muted)' }}>Patient Name</span>
              <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{selectedEntry.patientName || 'Unknown'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
              <span style={{ color: 'var(--text-muted)' }}>Patient ID</span>
              <span className="id-chip">{selectedEntry.patientId}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
              <span style={{ color: 'var(--text-muted)' }}>Triage Priority</span>
              <TriageBadge level={selectedEntry.triageLevel} showSeverity />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
              <span style={{ color: 'var(--text-muted)' }}>Min-Heap Rank</span>
              <span className="font-mono" style={{ fontWeight: 700, color: 'var(--gold)' }}>#{selectedEntry.rank}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0' }}>
              <span style={{ color: 'var(--text-muted)' }}>Arrival Sequence</span>
              <span className="font-mono" style={{ fontWeight: 500, color: 'var(--text-main)' }}>
                #{selectedEntry.arrivalSequence}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setSelectedEntry(null);
                  navigate('/dashboard/queue');
                }}
              >
                Manage in Queue
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setSelectedEntry(null)}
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
