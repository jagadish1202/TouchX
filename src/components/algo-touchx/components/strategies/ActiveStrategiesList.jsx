import React from 'react';
import { Activity, Code, Terminal, Calendar, BarChart2, ToggleRight, ToggleLeft, Trash2 } from 'lucide-react';

export default function ActiveStrategiesList({ strategies, onToggle, onDelete, onShowReport }) {
  
  const getCategoryIcon = (category) => {
    if (category?.includes('Python')) {
      return <Terminal size={16} style={{ color: '#f59e0b' }} />;
    } else if (category?.includes('Indicator')) {
      return <Activity size={16} style={{ color: '#10b981' }} />;
    } else {
      return <Calendar size={16} style={{ color: '#0ea5e9' }} />;
    }
  };

  return (
    <div className="glass-panel" style={{ padding: '28px', position: 'relative', zIndex: 2 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Activity size={20} style={{ color: 'var(--success)' }} />
          <h3 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Active Loop Engine</h3>
        </div>
        <span className="badge badge-success" style={{ animation: 'ticker 10s linear infinite', letterSpacing: '0.08em', fontSize: '0.65rem' }}>
          ● Pipeline Active
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {strategies.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <Code size={40} style={{ color: 'var(--text-muted)', marginBottom: '12px' }} />
            <h4 style={{ margin: '0 0 4px 0', fontSize: '1.1rem' }}>No Active Pipelines</h4>
            <p style={{ margin: 0, fontSize: '0.85rem' }}>Choose a preset strategy template from the explorer above to launch.</p>
          </div>
        ) : (
          strategies.map(strat => (
            <div
              key={strat.id}
              className="glass-panel"
              style={{
                padding: '20px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '20px',
                borderLeft: strat.active ? '4px solid var(--success)' : '4px solid var(--text-muted)',
                backgroundColor: 'var(--bg-card)'
              }}
            >
              {/* Details */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: '250px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h4 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0 }}>{strat.name}</h4>
                  <span className="badge badge-secondary" style={{ fontSize: '0.62rem', padding: '2px 6px' }}>
                    {strat.asset}
                  </span>
                  <span className="badge badge-primary" style={{ fontSize: '0.62rem', padding: '2px 6px', display: 'flex', alignItems: 'center', gap: '2px' }}>
                    {getCategoryIcon(strat.category)}
                    {strat.category}
                  </span>
                </div>

                {/* Render parameters custom values */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  <span>Trigger: <strong style={{ color: 'var(--text-primary)' }}>{strat.trigger}</strong></span>
                  {strat.params && Object.entries(strat.params).map(([key, val]) => (
                    <span key={key}>
                      • {key.replace(/([A-Z])/g, ' $1').trim()}: <strong style={{ color: 'var(--text-primary)' }}>{String(val)}</strong>
                    </span>
                  ))}
                </div>
              </div>

              {/* Returns and Controls */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
                {/* returns metrics */}
                <div style={{ textAlign: 'right', minWidth: '90px' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '2px' }}>Loop P&L (INR)</span>
                  <span style={{
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 800,
                    fontSize: '1.15rem',
                    color: strat.pnl >= 0 ? 'var(--success)' : 'var(--danger)',
                    transition: 'color 0.3s ease'
                  }}>
                    {strat.pnl >= 0 ? '+' : ''}₹{strat.pnl.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                {/* PERFORMANCE REPORT TRIGGER */}
                <button
                  onClick={() => onShowReport(strat)}
                  className="btn btn-secondary btn-sm"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', padding: '6px 12px' }}
                >
                  <BarChart2 size={14} /> Performance Report
                </button>

                {/* Play / pause toggle */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: strat.active ? 'var(--success)' : 'var(--text-muted)' }}>
                    {strat.active ? 'RUNNING' : 'PAUSED'}
                  </span>
                  <button
                    onClick={() => onToggle(strat.id)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: strat.active ? 'var(--success)' : 'var(--text-muted)',
                      padding: 0,
                      display: 'flex',
                      alignItems: 'center'
                    }}
                    title={strat.active ? 'Pause execution' : 'Start execution'}
                  >
                    {strat.active ? <ToggleRight size={38} /> : <ToggleLeft size={38} />}
                  </button>
                </div>

                {/* Delete / destroy loop */}
                <button
                  onClick={() => onDelete(strat.id)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: '8px',
                    borderRadius: '6px',
                    transition: 'all 0.2s'
                  }}
                  className="delete-strat-btn"
                  title="Terminate strategy loop"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
