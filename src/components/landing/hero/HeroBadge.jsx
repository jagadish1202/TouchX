import React from 'react';

export default function HeroBadge() {
  return (
    <span className="badge-purple mb-4 d-inline-flex align-items-center px-3 py-2 text-uppercase font-monospace" style={{ 
      fontSize: '11.5px', 
      borderRadius: '20px',
      background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.35) 0%, rgba(168, 85, 247, 0.35) 100%)',
      color: '#ffffff',
      border: '1.5px solid rgba(168, 85, 247, 0.65)',
      boxShadow: '0 0 22px rgba(168, 85, 247, 0.5), inset 0 0 8px rgba(255, 255, 255, 0.15)',
      letterSpacing: '1.2px',
      fontWeight: '600'
    }}>
      <i className="fa-solid fa-bolt text-warning me-2 animate-pulse" style={{ filter: 'drop-shadow(0 0 4px #ffb020)' }}></i>
      ultra low latency execution engine
    </span>
  );
}
