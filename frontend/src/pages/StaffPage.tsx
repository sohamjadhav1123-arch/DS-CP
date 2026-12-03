import React, { useEffect, useState, useCallback } from 'react';
import { authService } from '../auth/authService';
import { useAuth } from '../auth/AuthContext';
import { StaffAccount, UserRole } from '../auth/authTypes';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/common/Modal';
import { ShieldCheck, UserPlus, Ban, CheckCircle2 } from 'lucide-react';

export const StaffPage: React.FC = () => {
  const { user, can } = useAuth();
  const { hospitals, addToast } = useApp();

  const [accounts, setAccounts] = useState<StaffAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('Triage Nurse');
  const [hospitalId, setHospitalId] = useState('101');
  const [password, setPassword] = useState('demo');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadStaff = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await authService.getStaffAccounts();
      setAccounts(list);
    } catch (err: any) {
      addToast('error', 'Failed to Load Staff', err?.message || 'Unable to fetch staff directory.');
    } finally {
      setIsLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!can('staff:manage')) {
      addToast('error', 'Access Denied', 'Only Admins can manage staff accounts.');
      return;
    }
    setIsSubmitting(true);
    try {
      await authService.addStaffAccount({
        username,
        name,
        role,
        hospitalId: role === 'Admin' ? null : hospitalId,
        password,
      });
      await loadStaff();
      addToast('success', 'Staff Added', `Created ${role} account "${username.trim().toLowerCase()}".`);
      setUsername('');
      setName('');
      setRole('Triage Nurse');
      setHospitalId('101');
      setPassword('demo');
      setShowAddModal(false);
    } catch (err: any) {
      addToast('error', 'Cannot Add Staff', err?.message || 'Invalid staff details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleDisable = async (target: StaffAccount) => {
    if (!can('staff:manage')) {
      addToast('error', 'Access Denied', 'Only Admins can disable staff accounts.');
      return;
    }
    if (user && target.id === user.id) {
      addToast('warning', 'Action Blocked', 'You cannot disable your own currently active Admin account.');
      return;
    }
    try {
      const updated = await authService.toggleStaffDisabled(target.id, !target.disabled);
      setAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      addToast(
        'info',
        updated.disabled ? 'Account Disabled' : 'Account Enabled',
        `${updated.name} (${updated.username}) is now ${updated.disabled ? 'disabled' : 'active'}.`
      );
    } catch (err: any) {
      addToast('error', 'Update Failed', err?.message || 'Failed to update staff account.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="content-card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="card-icon-wrapper icon-purple" style={{ width: '40px', height: '40px' }}>
              <ShieldCheck size={20} strokeWidth={1.8} />
            </div>
            <div>
              <h1 className="page-title">Staff &amp; Access Directory</h1>
              <p className="card-subtitle" style={{ marginTop: '4px' }}>
                Manage staff accounts, clinical roles, and facility assignments (persisted in SQLite).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="btn-primary"
            style={{ padding: '10px 18px', fontSize: '0.85rem' }}
          >
            <UserPlus size={15} />
            <span>Add Staff Account</span>
          </button>
        </div>
      </div>

      <div className="content-card" style={{ padding: 0 }}>
        <div className="smarter-table-wrapper">
          <table className="smarter-table">
            <thead>
              <tr>
                <th>Staff Member</th>
                <th>Username</th>
                <th>Role</th>
                <th>Facility Scope</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((acct) => {
                const isSelf = user?.id === acct.id;
                return (
                  <tr key={acct.id}>
                    <td>
                      <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{acct.name}</span>
                    </td>
                    <td>
                      <span className="id-chip">{acct.username}</span>
                    </td>
                    <td style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>{acct.role}</td>
                    <td>
                      <span className="font-mono" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {acct.hospitalId ? `Hospital ${acct.hospitalId}` : 'All Hospitals'}
                      </span>
                    </td>
                    <td>
                      {acct.disabled ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            color: 'var(--danger)',
                          }}
                        >
                          <Ban size={13} />
                          Disabled
                        </span>
                      ) : (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            color: 'var(--sage)',
                          }}
                        >
                          <CheckCircle2 size={13} />
                          Active
                        </span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => handleToggleDisable(acct)}
                          className="btn-secondary"
                          style={{ padding: '5px 12px', fontSize: '0.76rem' }}
                          title={isSelf ? 'Cannot disable your own active session' : undefined}
                        >
                          {acct.disabled ? 'Enable' : 'Disable'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add Staff Account"
        subtitle="Creates a demo clinical login stored locally in your browser"
      >
        <form onSubmit={handleAddStaff} style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
          <div>
            <label className="form-label" htmlFor="staff-username">Username *</label>
            <input
              id="staff-username"
              type="text"
              required
              placeholder="e.g. doctor2"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label" htmlFor="staff-name">Full Name *</label>
            <input
              id="staff-name"
              type="text"
              required
              placeholder="e.g. Dr. Neha Kapoor"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="form-input"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label className="form-label" htmlFor="staff-role">Role</label>
              <select
                id="staff-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="form-input"
              >
                <option value="Admin">Admin</option>
                <option value="Triage Nurse">Triage Nurse</option>
                <option value="Doctor">Doctor</option>
                <option value="Receptionist">Receptionist</option>
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="staff-hospital">Hospital Scope</label>
              <select
                id="staff-hospital"
                value={role === 'Admin' ? '' : hospitalId}
                disabled={role === 'Admin'}
                onChange={(e) => setHospitalId(e.target.value)}
                className="form-input"
              >
                {role === 'Admin' ? (
                  <option value="">All Hospitals</option>
                ) : (
                  <>
                    {hospitals.map((h) => (
                      <option key={h.hospitalId} value={h.hospitalId}>
                        {h.name} ({h.hospitalId})
                      </option>
                    ))}
                    {hospitals.length === 0 && (
                      <>
                        <option value="101">CityCare Hospital (101)</option>
                        <option value="102">GreenLife Hospital (102)</option>
                      </>
                    )}
                  </>
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="form-label" htmlFor="staff-password">Password</label>
            <input
              id="staff-password"
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="form-input"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
            <button type="button" onClick={() => setShowAddModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Create Account
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
