import React from 'react';
import { AlertTriangle } from 'lucide-react';

export default function SandboxAlert({ setCurrentPage }) {
  return (
    <div style={{
      marginTop: '20px',
      marginBottom: '16px',
      backgroundColor: 'var(--primary-bg)',
      border: '1px solid var(--primary)',
      padding: '16px',
      borderRadius: '8px',
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      transition: 'all 0.3s ease',
      boxShadow: '0 4px 12px var(--primary-bg)'
    }}>
      <AlertTriangle size={24} style={{ color: 'var(--primary)', flexShrink: 0 }} />
      <div style={{ fontSize: '0.8rem', color: 'var(--text-primary)', lineHeight: '1.4' }}>
        <strong>Sandbox mode active:</strong> You are currently paper-trading. Connect real broker API credentials in{' '}
        <span 
          onClick={() => setCurrentPage('profile')} 
          style={{ 
            color: 'var(--secondary)', 
            cursor: 'pointer', 
            fontWeight: 600,
            textDecoration: 'underline',
            transition: 'color 0.2s ease'
          }}
          onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'}
          onMouseLeave={(e) => e.currentTarget.style.color = 'var(--secondary)'}
        >
          API Settings
        </span>{' '}
        to start live executions.
      </div>
    </div>
  );
}
