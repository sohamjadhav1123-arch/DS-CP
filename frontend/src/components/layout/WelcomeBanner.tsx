import React from 'react';
import { useApp } from '../../context/AppContext';

export const WelcomeBanner: React.FC = () => {
  const { selectedHospital, isConnected, isInitialLoading } = useApp();

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <section className="welcome-banner" aria-label="Hospital Welcome Overview">
      <div className="banner-bg-graphic" />

      {/* Left Editorial Greeting */}
      <div className="welcome-banner-content">
        <div
          style={{
            fontSize: '0.68rem',
            fontWeight: 600,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: '#7D93FF',
            marginBottom: '8px',
          }}
        >
          {todayLabel}
        </div>
        <h1 className="welcome-title">Welcome back, Soham</h1>
        <p className="welcome-sub">
          {selectedHospital
            ? `Overseeing ${selectedHospital.name} · ${selectedHospital.city} · ${selectedHospital.totalEmergencyBeds} emergency beds`
            : isInitialLoading
            ? 'Establishing connection to C++17 clinical registry...'
            : isConnected
            ? 'Select or register a medical center to view live clinical activity.'
            : 'Clinical shell ready · awaiting REST API server connection.'}
        </p>
      </div>

      {/* Right Editorial Crest & Quiet Telemetry */}
      <div className="motto-container">
        <div className="motto-text">Precision in every triage</div>
        <div className="motto-pulse" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <svg width="84" height="18" viewBox="0 0 84 18" fill="none" aria-hidden="true">
            <path
              d="M0 9 H28 L33 2 L38 16 L43 5 L47 13 L51 9 H84"
              stroke="#7D93FF"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </section>
  );
};
