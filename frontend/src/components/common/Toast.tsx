import React from 'react';
import { useApp } from '../../context/AppContext';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((toast) => {
        let icon = <Info size={18} style={{ color: 'var(--gold)' }} />;
        if (toast.type === 'success') icon = <CheckCircle2 size={18} style={{ color: 'var(--sage)' }} />;
        if (toast.type === 'error') icon = <AlertCircle size={18} style={{ color: 'var(--danger)' }} />;
        if (toast.type === 'warning') icon = <AlertTriangle size={18} style={{ color: 'var(--warning)' }} />;

        return (
          <div key={toast.id} className={`toast-card ${toast.type}`}>
            <div style={{ flexShrink: 0, marginTop: '2px' }}>{icon}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: '0.86rem', color: 'var(--text-main)' }}>
                {toast.title}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                {toast.message}
              </div>
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="action-icon-btn"
              style={{ width: '24px', height: '24px', border: 'none', background: 'transparent' }}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
