import React from 'react';

interface TriageBadgeProps {
  level: number;
  showSeverity?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const severityLabels: Record<number, string> = {
  1: 'Critical',
  2: 'Emergency',
  3: 'Urgent',
  4: 'Less Urgent',
  5: 'Non-Urgent',
};

const TriageShape: React.FC<{ level: number }> = ({ level }) => {
  switch (level) {
    case 1:
      // Diamond for Level 1 Critical
      return (
        <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true" style={{ flexShrink: 0 }}>
          <polygon points="6,1 11,6 6,11 1,6" fill="currentColor" />
        </svg>
      );
    case 2:
      // Triangle for Level 2 Emergency
      return (
        <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true" style={{ flexShrink: 0 }}>
          <polygon points="6,1.5 11,10.5 1,10.5" fill="currentColor" />
        </svg>
      );
    case 3:
      // Square for Level 3 Urgent
      return (
        <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true" style={{ flexShrink: 0 }}>
          <rect x="2" y="2" width="8" height="8" rx="1.5" fill="currentColor" />
        </svg>
      );
    case 4:
      // Circle for Level 4 Less Urgent
      return (
        <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true" style={{ flexShrink: 0 }}>
          <circle cx="6" cy="6" r="4.2" fill="currentColor" />
        </svg>
      );
    default:
      // Capsule bar for Level 5 Non-Urgent
      return (
        <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true" style={{ flexShrink: 0 }}>
          <rect x="1.5" y="4.5" width="9" height="3" rx="1.5" fill="currentColor" />
        </svg>
      );
  }
};

export const TriageBadge: React.FC<TriageBadgeProps> = ({
  level,
  showSeverity = true,
  size = 'md',
}) => {
  const safeLevel = level >= 1 && level <= 5 ? level : 5;
  const label = severityLabels[safeLevel] || `Level ${level}`;
  const isSm = size === 'sm';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: isSm ? '5px' : '7px',
      }}
      title={`Triage Level ${safeLevel}: ${label}`}
    >
      <span
        className={`triage-badge triage-${safeLevel} ${isSm ? 'sm' : ''}`}
        style={{
          width: 'auto',
          minWidth: isSm ? '34px' : '38px',
          padding: isSm ? '0 7px' : '0 8px',
          borderRadius: '999px',
          gap: '4px',
        }}
      >
        <TriageShape level={safeLevel} />
        <span>{safeLevel}</span>
      </span>
      <span
        style={{
          fontSize: isSm ? '0.74rem' : '0.8rem',
          fontWeight: 600,
          color: 'var(--text-secondary)',
          whiteSpace: 'nowrap',
        }}
      >
        {showSeverity ? label : label}
      </span>
    </span>
  );
};
