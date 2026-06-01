import React from 'react';

function CancelAll({ onClick, disabled = false }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="btn d-inline-flex align-items-center gap-2 fw-semibold transition-all"
      style={{
        color: '#d33b3bff',
        border: '1px solid #d33b3bff',
        background: 'rgba(211, 59, 59, 0.03)',
        borderRadius: '4px',
        padding: '4px 10px',
        fontSize: '14px',
        fontWeight: '700',
        letterSpacing: '0.5px',
        transition: 'all 0.15s ease'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-1px)';
        e.currentTarget.style.color = '#db4444ff';
        e.currentTarget.style.borderColor = '#db4444ff';
        e.currentTarget.style.background = 'rgba(211, 59, 59, 0.08)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'none';
        e.currentTarget.style.color = '#d33b3bff';
        e.currentTarget.style.borderColor = '#d33b3bff';
        e.currentTarget.style.background = 'rgba(211, 59, 59, 0.03)';
      }}
    >
      <i className="fa-solid fa-rectangle-xmark"></i>
      Cancel All Orders
    </button>
  );
}

export default React.memo(CancelAll);

