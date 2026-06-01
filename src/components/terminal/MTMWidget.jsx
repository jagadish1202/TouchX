import React from 'react';

export default function MTMWidget({ pnl = 0.00 }) {
  const pnlColor = pnl > 0 ? 'var(--green)' : pnl < 0 ? 'var(--red)' : 'var(--text)';

  return (
    <div 
      className="d-flex align-items-center justify-content-center px-4 py-2"
      style={{
        backgroundColor: 'var(--bg-soft)',
        borderRadius: '6px',
        border: 'none',
        minWidth: '220px'
      }}
    >
      <span 
        className="fw-bold" 
        style={{ 
          fontSize: '1.65rem', 
          color: pnlColor,
          fontFamily: "'Space Grotesk', sans-serif",
          letterSpacing: '-0.02em',
          transition: 'color 0.3s ease'
        }}
      >
        MTM : ₹ {pnl.toFixed(2)}
      </span>
    </div>
  );
}
