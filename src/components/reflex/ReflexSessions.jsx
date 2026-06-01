import React, { useState } from 'react';

export default function ReflexSessions() {
  const [sessions, setSessions] = useState([
    { id: '1043', name: 'Reflex NIFTY Scalper', multiplier: '5x', status: 'RUNNING', pnl: 4820.00, runtime: '02:45:12' },
    { id: '1042', name: 'Reflex SENSEX Swing', multiplier: '2x', status: 'RUNNING', pnl: -1250.00, runtime: '04:12:05' },
    { id: '1041', name: 'BANKNIFTY Spread-T', multiplier: '1x', status: 'COMPLETED', pnl: 8900.00, runtime: '06:30:00' },
    { id: '1040', name: 'MIDCPNIFTY Arbitrage', multiplier: '10x', status: 'STOPPED', pnl: 0.00, runtime: '00:15:30' }
  ]);

  const toggleSession = (id) => {
    setSessions(prev =>
      prev.map(s => {
        if (s.id === id) {
          const isRunning = s.status === 'RUNNING';
          return {
            ...s,
            status: isRunning ? 'STOPPED' : 'RUNNING',
            runtime: isRunning ? s.runtime : '00:00:00'
          };
        }
        return s;
      })
    );
  };

  const startNewSession = () => {
    const nextId = (Math.max(...sessions.map(s => parseInt(s.id))) + 1).toString();
    const activeMultiplier = localStorage.getItem('multiplier_value') || '1x';
    const newSess = {
      id: nextId,
      name: `Custom Session #${nextId}`,
      multiplier: activeMultiplier,
      status: 'RUNNING',
      pnl: 0.00,
      runtime: '00:00:01'
    };
    setSessions([newSess, ...sessions]);
  };

  return (
    <div 
      className="card border-0 p-4 h-100" 
      style={{ 
        backgroundColor: 'var(--bg-white)', 
        borderRadius: '16px',
        boxShadow: '0 4px 15px rgba(0,0,0,0.02)',
        border: '1px solid var(--border)'
      }}
    >
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <h4 className="fw-bold mb-0 text-dark" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
          Active Reflex Sessions
        </h4>
        <button 
          onClick={startNewSession}
          className="btn btn-teal btn-sm px-3 d-flex align-items-center gap-2 fw-semibold"
          style={{ borderRadius: '8px', fontSize: '0.85rem', color: '#ffffff' }}
        >
          <i className="fa-solid fa-play"></i>
          New Session
        </button>
      </div>

      {/* <div className="table-responsive">
        <table className="table align-middle mb-0" style={{ fontSize: '0.9rem', color: 'var(--text-dark)' }}>
          <thead>
            <tr className="text-secondary" style={{ borderBottom: '2px solid var(--border)' }}>
              <th className="py-2.5">Session ID</th>
              <th className="py-2.5">Configuration</th>
              <th className="py-2.5 text-center">Multiplier</th>
              <th className="py-2.5 text-center">Status</th>
              <th className="py-2.5 text-end">Realized P&L</th>
              <th className="py-2.5 text-center">Duration</th>
              <th className="py-2.5 text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map(s => (
              <tr key={s.id} style={{ borderBottom: '1px solid var(--border)' }}>
                <td className="py-3">
                  <span className="badge border px-2 py-1.5" style={{ borderRadius: '6px', fontFamily: 'Space Grotesk, sans-serif', backgroundColor: 'var(--bg-light)', color: 'var(--text-dark)', borderColor: 'var(--border)' }}>
                    #{s.id}
                  </span>
                </td>
                <td className="py-3 fw-semibold text-dark">{s.name}</td>
                <td className="py-3 text-center fw-bold" style={{ color: 'var(--primary)' }}>{s.multiplier}</td>
                <td className="py-3 text-center">
                  <span 
                    className={`badge px-2.5 py-1.5 small fw-semibold`} 
                    style={{ 
                      borderRadius: '8px',
                      backgroundColor: s.status === 'RUNNING' ? '#e6fffa' : s.status === 'COMPLETED' ? '#f0fdf4' : '#fef2f2',
                      color: s.status === 'RUNNING' ? '#0d9488' : s.status === 'COMPLETED' ? '#16a34a' : '#dc2626'
                    }}
                  >
                    {s.status}
                  </span>
                </td>
                <td className={`py-3 text-end fw-bold ${s.pnl > 0 ? 'text-success' : s.pnl < 0 ? 'text-danger' : 'text-secondary'}`}>
                  {s.pnl > 0 ? '+' : ''}₹{s.pnl.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className="py-3 text-center text-muted small" style={{ fontFamily: 'monospace' }}>{s.runtime}</td>
                <td className="py-3 text-center">
                  <button 
                    onClick={() => toggleSession(s.id)}
                    className={`btn btn-sm ${s.status === 'RUNNING' ? 'btn-outline-danger' : 'btn-outline-success'} p-1.5`}
                    style={{ borderRadius: '6px' }}
                    title={s.status === 'RUNNING' ? 'Stop Session' : 'Start Session'}
                    disabled={s.status === 'COMPLETED'}
                  >
                    <i className={`fa-solid ${s.status === 'RUNNING' ? 'fa-stop' : 'fa-play'}`}></i>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div> */}
    </div>
  );
}
