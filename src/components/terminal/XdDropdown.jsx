import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../utils/api';

export default function XdDropdown({ isPaper = false, triggerToast = () => {}, onRefresh = () => {}, activeBroker = null }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  const effectiveIsPaper = isPaper || (typeof window !== 'undefined' && window.location.search.includes('mode=paper'));

  // Close dropdown on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, [isOpen]);

  const handleActivateXd = async () => {
    setIsOpen(false);
    if (!activeBroker && !effectiveIsPaper) {
      triggerToast('Please select broker first for Live trading', 'warning');
      return;
    }
    try {
      const res = await api.post(`/api/v1/trading/execute-xd?is_paper=${effectiveIsPaper}`);
      if (res?.success) {
        triggerToast(res.message || `Nifty Straddle strategy started (${effectiveIsPaper ? 'Paper' : 'Live'})!`, 'success');
        onRefresh();
        setTimeout(() => {
          onRefresh();
        }, 1500);
      } else {
        triggerToast(res?.message || 'Strategy could not be started.', 'warning');
      }
    } catch (err) {
      triggerToast(err?.message || 'Failed to start strategy.', 'danger');
    }
  };

  const handleDeactivateXd = async () => {
    setIsOpen(false);
    if (!activeBroker) {
      triggerToast('Please select broker first', 'warning');
      return;
    }
    try {
      const res = await api.post(`/api/v1/trading/deactivate-xd`);
      if (res?.success) {
        triggerToast(res.message || 'Nifty Straddle strategy deactivated!', 'success');
        onRefresh();
        setTimeout(() => {
          onRefresh();
        }, 1500);
      } else {
        triggerToast(res?.message || 'Strategy could not be deactivated.', 'warning');
      }
    } catch (err) {
      triggerToast(err?.message || 'Failed to deactivate strategy.', 'danger');
    }
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative' }}>
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="analytics-dropdown-trigger"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(255, 255, 255, 0.02)',
          border: 'none',
          borderRadius: '6px',
          padding: '6px 12px',
          cursor: 'pointer',
          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
          backdropFilter: 'blur(4px)',
          height: '28px',
          boxSizing: 'border-box',
          fontSize: '12px',
          fontWeight: '600',
          color: 'var(--text)',
          gap: '8px'
        }}
      >
        X D
        {isOpen ? (
          <span style={{ fontSize: '9px', color: 'var(--text-muted)', transform: 'rotate(180deg)', transition: 'transform 0.2s ease', display: 'inline-block' }}>
            ▼
          </span>
        ) : (
          <span style={{ fontSize: '9px', color: 'var(--text-muted)', transition: 'transform 0.2s ease', display: 'inline-block' }}>
            ▼
          </span>
        )}
      </button>

      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: '0',
            backgroundColor: 'var(--bg-panel)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
            zIndex: 9999,
            minWidth: '130px',
            padding: '4px 0',
            animation: 'fadeIn 0.12s ease'
          }}
        >
          <div
            onClick={handleActivateXd}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '8px 14px',
              cursor: 'pointer',
              fontSize: '13px',
              color: 'var(--text)',
              transition: 'background-color 0.12s ease',
              fontWeight: '500'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(0, 191, 165, 0.08)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            <i className="bi bi-play-fill" style={{ color: 'var(--green)' }}></i>
            Activate
          </div>
          <div
            onClick={handleDeactivateXd}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '8px 14px',
              cursor: 'pointer',
              fontSize: '13px',
              color: 'var(--text)',
              transition: 'background-color 0.12s ease',
              fontWeight: '500'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(211, 59, 59, 0.08)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            <i className="bi bi-stop-fill" style={{ color: 'var(--red)' }}></i>
            Deactivate
          </div>
        </div>
      )}
    </div>
  );
}
