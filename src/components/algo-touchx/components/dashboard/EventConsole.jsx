import React from 'react';
import { Bell, Trash2 } from 'lucide-react';

export default function EventConsole({ logs, onClearLogs }) {
  return (
    <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', height: '100%', minHeight: '320px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3 style={{ fontSize: '1.15rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Bell size={18} style={{ color: 'var(--secondary)' }} /> Engine Event Console
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Status: Active</span>
          {onClearLogs && logs.length > 0 && (
            <button
              onClick={onClearLogs}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.75rem',
                transition: 'color 0.2s ease'
              }}
              onMouseEnter={(e) => e.currentTarget.style.color = 'var(--danger)'}
              onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
              title="Clear Console"
            >
              <Trash2 size={12} /> Clear
            </button>
          )}
        </div>
      </div>

      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        maxHeight: '260px',
        overflowY: 'auto',
        paddingRight: '4px',
        flexGrow: 1
      }}>
        {logs.length === 0 ? (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            color: 'var(--text-muted)',
            fontSize: '0.85rem',
            fontFamily: 'var(--font-mono)'
          }}>
            No events logged.
          </div>
        ) : (
          logs.map((log, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                gap: '12px',
                fontSize: '0.82rem',
                backgroundColor: 'rgba(255, 255, 255, 0.01)',
                padding: '10px 14px',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: log.status === 'warn' ? 'rgba(245, 158, 11, 0.2)' : 'var(--border-color)'
              }}
            >
              <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', flexShrink: 0 }}>{log.time}</span>
              <span style={{
                fontFamily: 'var(--font-mono)',
                color: log.status === 'success' ? 'var(--success)' :
                       log.status === 'warn' ? 'var(--warning)' :
                       log.status === 'danger' ? 'var(--danger)' :
                       'var(--text-primary)'
              }}>
                {log.text}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
