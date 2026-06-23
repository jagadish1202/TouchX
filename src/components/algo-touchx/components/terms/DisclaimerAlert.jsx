import React from 'react';
import { ShieldAlert } from 'lucide-react';

export default function DisclaimerAlert() {
  return (
    <div style={{
      display: 'flex',
      gap: '16px',
      backgroundColor: 'rgba(239, 68, 68, 0.06)',
      border: '1px solid rgba(239, 68, 68, 0.15)',
      padding: '20px',
      borderRadius: '12px',
      marginBottom: '32px'
    }}>
      <ShieldAlert size={24} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: '2px' }} />
      <div>
        <h4 style={{ color: 'var(--danger)', fontSize: '0.95rem', fontWeight: 700, margin: '0 0 6px 0' }}>
          Important Notice & Disclaimer
        </h4>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: 0, lineHeight: 1.5 }}>
          AlgoTouch does not provide investment advice or manage portfolio capital. Algorithmic trading involves high risks, and all configurations are deployed under the user's sole direction.
        </p>
      </div>
    </div>
  );
}
