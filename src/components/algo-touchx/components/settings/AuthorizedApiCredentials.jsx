import React from 'react';
import { Key, Trash2 } from 'lucide-react';

export default function AuthorizedApiCredentials({ apiCredentials, onDelete }) {
  return (
    <div className="glass-panel" style={{ padding: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
        <Key size={20} style={{ color: 'var(--primary)' }} />
        <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Authorized API Credentials</h3>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {apiCredentials.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
            No API Credentials set up. Use the panel below to link your broker.
          </div>
        ) : (
          apiCredentials.map(cred => (
            <div key={cred.id} style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px',
              borderRadius: '8px',
              backgroundColor: 'rgba(255, 255, 255, 0.02)',
              border: '1px solid var(--border-color)'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{cred.broker}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{cred.date}</span>
                </div>
                <div style={{ display: 'flex', gap: '16px', fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  <span>Client ID: <strong>{cred.clientId}</strong></span>
                  <span>Key: <strong>{cred.apiKey}</strong></span>
                </div>
              </div>

              <button
                onClick={() => onDelete(cred.id)}
                className="btn btn-secondary btn-sm"
                style={{ padding: '6px', color: 'var(--text-muted)', border: 'none' }}
                title="Disconnect keys"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
