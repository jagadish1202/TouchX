import React from 'react';

function ConfirmActionPopup({
  isOpen,
  onClose,
  onConfirm,
  title,
  confirmText = 'CONFIRM',
  confirmColor = '#006eff',
  confirmBg = 'rgba(0, 110, 255, 0.1)'
}) {
  if (!isOpen) return null;

  return (
    <>
      {/* Click outside backdrop */}
      <div 
        style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999 }}
        onClick={onClose}
      />
      {/* Popup content */}
      <div 
        style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          backgroundColor: 'var(--bg-panel, #151921)',
          border: '1.5px solid var(--border, #2d3748)',
          borderRadius: '8px',
          padding: '12px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
          zIndex: 10000,
          minWidth: '220px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          marginTop: '6px'
        }}
      >
        <span style={{ fontSize: '13px', color: 'var(--text, #fff)', fontWeight: '600', textAlign: 'left' }}>
          {title}
        </span>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            style={{
              backgroundColor: confirmBg,
              border: `1px solid ${confirmColor}`,
              color: confirmColor,
              fontWeight: '700',
              fontSize: '11px',
              padding: '6px 10px',
              borderRadius: '4px',
              cursor: 'pointer',
              flex: 1
            }}
          >
            {confirmText}
          </button>
          <button
            onClick={onClose}
            style={{
              backgroundColor: 'transparent',
              border: '1px solid var(--border)',
              color: 'var(--text-muted)',
              fontSize: '11px',
              padding: '6px 10px',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            No
          </button>
        </div>
      </div>
    </>
  );
}

export default React.memo(ConfirmActionPopup);
