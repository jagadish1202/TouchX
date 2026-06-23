import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export default function RefreshButton({ onRefresh = () => {} }) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const toastTimeoutRef = useRef(null);
  const buttonRef = useRef(null);
  const [coords, setCoords] = useState({ top: 0, right: 0, width: 0 });

  useEffect(() => {
    if (!showToast) return;
    const updateCoords = () => {
      if (buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect();
        setCoords({
          top: rect.top + window.scrollY,
          right: window.innerWidth - rect.right,
          width: rect.width
        });
      }
    };
    updateCoords();
    window.addEventListener('scroll', updateCoords, true);
    window.addEventListener('resize', updateCoords);
    return () => {
      window.removeEventListener('scroll', updateCoords, true);
      window.removeEventListener('resize', updateCoords);
    };
  }, [showToast]);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const handleClick = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setIsSpinning(true);
    setToastMessage('Refreshing...');
    setShowToast(true);

    // Snappy single spin rotation lasts 600ms
    setTimeout(() => {
      setIsSpinning(false);
    }, 600);

    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }

    try {
      await onRefresh();
      setToastMessage('Refreshed!');
    } catch (err) {
      setToastMessage('Failed!');
    } finally {
      setIsRefreshing(false);
      toastTimeoutRef.current = setTimeout(() => {
        setShowToast(false);
      }, 1500);
    }
  };

  return (
    <>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .spinning {
          animation: spin 0.6s cubic-bezier(0.4, 0, 0.2, 1) !important;
        }
        @keyframes fadeInUpToast {
          from {
            opacity: 0;
            transform: translate(0, calc(-100% + 4px));
          }
          to {
            opacity: 1;
            transform: translate(0, -100%);
          }
        }
      `}</style>
      <div ref={buttonRef} style={{ position: 'relative', display: 'inline-flex' }}>
        {showToast && createPortal(
          <div
            style={{
              position: 'absolute',
              top: `${coords.top - 8}px`,
              right: `${coords.right}px`,
              transform: 'translate(0, -100%)',
              backgroundColor: 'rgba(30, 41, 59, 0.95)',
              color: '#ffffff',
              padding: '4px 10px',
              borderRadius: '4px',
              fontSize: '11px',
              fontWeight: '700',
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
              border: '1px solid var(--border)',
              zIndex: 99999,
              animation: 'fadeInUpToast 0.15s ease'
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: '100%',
                right: `${(coords.width || 20) / 2}px`,
                transform: 'translateX(50%)',
                width: 0,
                height: 0,
                borderLeft: '4px solid transparent',
                borderRight: '4px solid transparent',
                borderTop: '4px solid rgba(30, 41, 59, 0.95)'
              }}
            />
            {toastMessage}
          </div>,
          document.body
        )}
        <button
          className="btn btn-link text-secondary p-0 border-0 d-flex align-items-center justify-content-center"
          aria-label="Refresh Data"
          onClick={handleClick}
          disabled={isRefreshing}
          style={{
            opacity: '0.9',
            transition: 'transform 0.2s ease',
            cursor: isRefreshing ? 'not-allowed' : 'pointer',
            textDecoration: 'none'
          }}
          onMouseEnter={(e) => { if (!isRefreshing) e.currentTarget.style.transform = 'scale(1.1) rotate(15deg)'; }}
          onMouseLeave={(e) => { if (!isRefreshing) e.currentTarget.style.transform = 'scale(1)'; }}
        >
          <i className={`fa-solid fa-arrows-rotate fs-6 ${isSpinning ? 'spinning' : ''}`} style={{ color: 'var(--text)' }}></i>
        </button>
      </div>
    </>
  );
}
