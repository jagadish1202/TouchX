import React from 'react';

function CancelAll({ onClick, disabled = false }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="btn d-inline-flex align-items-center gap-2 fw-semibold transition-all"
      style={{
        color: '#006effff',
        border: '1px solid #0008ffff',
        background: 'rgba(59, 125, 211, 0.03)',
        borderRadius: '4px',
        padding: '1px 2px',
        fontSize: '14px',
        fontWeight: '700',
        letterSpacing: '0.5px',
        transition: 'all 0.15s ease'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-1px)';
        e.currentTarget.style.color = '#006effff';
        e.currentTarget.style.borderColor = '#0011ffff';
        e.currentTarget.style.background = 'rgba(59, 125, 211, 0.08)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'none';
        e.currentTarget.style.color = '#006effff';
        e.currentTarget.style.borderColor = '#0008ffff';
        e.currentTarget.style.background = 'rgba(59, 125, 211, 0.03)';
      }}
    >
      <i className="fa-solid fa-rectangle-xmark"></i>
      Cancel All Orders
    </button>
  );
}

export default React.memo(CancelAll);

