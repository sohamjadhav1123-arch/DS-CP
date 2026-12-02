import React from 'react';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { PieChart, Pie, Cell } from 'recharts';
import { PieChart as PieIcon } from 'lucide-react';

interface DistributionItem {
  name: string;
  value: number;
  color: string;
}

export const PatientDistributionChart: React.FC = () => {
  const { stats, queue, visits } = useApp();
  const { theme } = useTheme();

  const waitingCount = stats?.waitingVisits ?? (visits.length > 0 ? visits.filter((v) => v.status === 'Waiting').length : queue.length);
  const inTreatmentCount =
    stats?.inTreatmentVisits ??
    visits.filter((v) => v.status === 'In Treatment' || (v.status as string) === 'InTreatment').length;
  const admittedCount = visits.filter((v) => v.status === 'Admitted').length;
  const dischargedCount =
    stats?.completedVisits ??
    visits.filter((v) => v.status === 'Completed' || v.status === 'Discharged').length;

  const actualTotal = waitingCount + inTreatmentCount + admittedCount + dischargedCount;

  const palette = theme === 'dark'
    ? {
        waiting: '#DDA04E',
        treatment: '#7DA5D4',
        admitted: '#C8A870',
        discharged: '#5AA88E',
        empty: '#242D39',
      }
    : {
        waiting: '#B68534',
        treatment: '#1E3A5F',
        admitted: '#9A7B4F',
        discharged: '#2D5E4F',
        empty: '#EAE6DC',
      };

  const legendItems = [
    { name: 'Waiting', count: waitingCount, color: palette.waiting },
    { name: 'In Treatment', count: inTreatmentCount, color: palette.treatment },
    { name: 'Admitted', count: admittedCount, color: palette.admitted },
    { name: 'Discharged', count: dischargedCount, color: palette.discharged },
  ];

  const chartData: DistributionItem[] =
    actualTotal > 0
      ? legendItems.filter((item) => item.count > 0).map((item) => ({
          name: item.name,
          value: item.count,
          color: item.color,
        }))
      : [{ name: 'No Visits', value: 1, color: palette.empty }];

  return (
    <div className="content-card">
      <div className="card-header" style={{ marginBottom: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
          <PieIcon size={18} style={{ color: 'var(--gold)' }} />
          <div>
            <h2 className="card-title">Visit Distribution</h2>
            <p className="card-subtitle">Real-time breakdown across clinical states</p>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        {/* Donut Chart with Center Overlay */}
        <div style={{ position: 'relative', width: '130px', height: '130px', flexShrink: 0 }}>
          <PieChart width={130} height={130}>
            <Pie
              data={chartData}
              cx={65}
              cy={65}
              innerRadius={42}
              outerRadius={59}
              paddingAngle={actualTotal > 0 ? 3 : 0}
              dataKey="value"
              stroke="none"
              isAnimationActive={false}
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>

          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              textAlign: 'center',
              pointerEvents: 'none',
            }}
          >
            <div
              className="font-serif tabular-nums"
              style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--text-main)', lineHeight: 1 }}
            >
              {actualTotal}
            </div>
            <div style={{ fontSize: '0.625rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Visits
            </div>
          </div>
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
          {legendItems.map((item) => {
            const pct = actualTotal > 0 ? Math.round((item.count / actualTotal) * 100) : 0;

            return (
              <div
                key={item.name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.78rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor: item.color,
                      display: 'inline-block',
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ color: 'var(--text-secondary)' }}>{item.name}</span>
                </div>
                <span className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                  {item.count}{' '}
                  <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: '0.72rem' }}>
                    ({pct}%)
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
