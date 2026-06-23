import { useEffect, useRef } from 'react';

export default function ContextMenu({
  x,
  y,
  onClose,
  onDelete,
  onDuplicate,
  onToggleLock,
  isDrawingLocked,
  onBringToFront,
  onSendToBack,
  onOpenSettings,
}) {
  const menuRef = useRef(null);

  // Close context menu when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        left: x,
        top: y,
        zIndex: 9999,
        minWidth: '180px',
        background: 'rgba(15, 23, 42, 0.85)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '8px',
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)',
        padding: '6px',
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
        animation: 'fadeIn 0.1s ease-out',
      }}
    >
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
      `}</style>

      {[
        { label: 'Settings', icon: 'fa-cog', onClick: onOpenSettings },
        { label: isDrawingLocked ? 'Unlock' : 'Lock', icon: isDrawingLocked ? 'fa-lock-open' : 'fa-lock', onClick: onToggleLock },
        { label: 'Duplicate', icon: 'fa-clone', onClick: onDuplicate },
        { label: 'Bring to Front', icon: 'fa-arrow-up', onClick: onBringToFront },
        { label: 'Send to Back', icon: 'fa-arrow-down', onClick: onSendToBack },
        { divider: true },
        { label: 'Delete', icon: 'fa-trash-can', onClick: onDelete, danger: true },
      ].map((item, idx) => {
        if (item.divider) {
          return (
            <div
              key={idx}
              style={{
                height: '1px',
                background: 'rgba(255, 255, 255, 0.08)',
                margin: '4px 0',
              }}
            />
          );
        }

        return (
          <button
            key={idx}
            onClick={() => {
              item.onClick();
              onClose();
            }}
            style={{
              background: 'transparent',
              border: 'none',
              borderRadius: '4px',
              padding: '6px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              color: item.danger ? '#ef5350' : '#e2e8f0',
              fontSize: '12px',
              fontWeight: '500',
              textAlign: 'left',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              width: '100%',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = item.danger ? 'rgba(239, 83, 80, 0.15)' : 'rgba(255, 255, 255, 0.06)';
              if (!item.danger) e.currentTarget.style.color = '#ffffff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = item.danger ? '#ef5350' : '#e2e8f0';
            }}
          >
            <i className={`fa-solid ${item.icon}`} style={{ width: '14px', textAlign: 'center' }}></i>
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
