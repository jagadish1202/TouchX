import React from 'react';

export default function RatConsole() {
  const stats = [
    { label: 'Maximum Daily Loss Limit', val: '₹ 15,000', status: 'AUTO-SHUTDOWN ENABLED', color: '#ef4444' },
    { label: 'Max Trades Allowed / Session', val: '12 Orders', status: '8 ORDERS REMAINING', color: '#fbbf24' },
    { label: 'Cooling-Off Trigger', val: '3 Loss Streak', status: '5-MIN BLOCK INTERVAL', color: '#a855f7' }
  ];

  return (
    <div className="p-4 border rounded-4 text-start" style={{
      backgroundColor: 'rgba(7, 9, 16, 0.6)',
      borderColor: 'rgba(255, 255, 255, 0.05)',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)'
    }}>
      <div className="d-flex align-items-center justify-content-between mb-4 border-bottom border-secondary border-opacity-10 pb-3">
        <div className="d-flex align-items-center gap-2">
          <span className="rounded-circle d-inline-block animate-pulse" style={{ width: '8px', height: '8px', backgroundColor: '#22d3ee' }} />
          <span className="font-monospace text-uppercase text-cyan fw-bold" style={{ fontSize: '11px', letterSpacing: '1px', color: '#22d3ee' }}>
            RAT CONTROL UNIT
          </span>
        </div>
        <span className="badge font-monospace text-success bg-success bg-opacity-10" style={{ fontSize: '11px' }}>ACTIVE</span>
      </div>

      <div className="d-flex flex-column gap-3.5">
        {stats.map((stat, idx) => (
          <div key={idx} className="p-3 border rounded-3 d-flex align-items-center justify-content-between" style={{
            backgroundColor: 'rgba(255,255,255,0.02)',
            borderColor: 'rgba(255, 255, 255, 0.04)'
          }}>
            <div>
              <div className="text-muted" style={{ fontSize: '11px' }}>{stat.label}</div>
              <div className="text-white fw-bold mt-0.5" style={{ fontSize: '15px' }}>{stat.val}</div>
            </div>
            <span className="badge font-monospace px-2.5 py-1.5" style={{
              fontSize: '10px',
              backgroundColor: `${stat.color}15`,
              color: stat.color,
              border: `1.5px solid ${stat.color}35`
            }}>{stat.status}</span>
          </div>
        ))}
      </div>

      <div className="mt-4 p-3 rounded-3 text-center border-top border-secondary border-opacity-10" style={{ fontSize: '12px', color: '#94a3b8' }}>
        <i className="fa-solid fa-circle-info text-info me-2"></i>
        RAT locks out order triggers directly at the backend API level.
      </div>
    </div>
  );
}
