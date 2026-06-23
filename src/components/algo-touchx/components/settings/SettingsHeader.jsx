import React from 'react';

export default function SettingsHeader() {
  return (
    <div style={{ marginBottom: '32px' }}>
      <h2 style={{ fontSize: '1.75rem', fontWeight: 800 }}>API Settings & Profile</h2>
      <p style={{ fontSize: '0.9rem', margin: '4px 0 0 0', color: 'var(--text-secondary)' }}>
        Update account parameters and configure secure write-only broker tokens.
      </p>
    </div>
  );
}
