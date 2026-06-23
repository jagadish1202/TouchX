import React, { useState, useEffect, useRef } from 'react';
import { isIndianMarketOpen } from '../../../utils/market';

export default function AnalyticsDropdown({ onOptionChain }) {
  const [selectedOption, setSelectedOption] = useState('Analytics');
  const [isOpen, setIsOpen] = useState(false);
  const [isLive, setIsLive] = useState(isIndianMarketOpen());
  const dropdownRef = useRef(null);

  // Periodically check if market is open
  useEffect(() => {
    const checkMarketStatus = () => {
      setIsLive(isIndianMarketOpen());
    };
    checkMarketStatus();
    const timer = setInterval(checkMarketStatus, 5000);
    return () => clearInterval(timer);
  }, []);

  // Handle outside clicks to close the dropdown list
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

  const options = ['Analytics', 'Option Analytics', 'Option Chain'];

  const handleSelect = (option) => {
    setSelectedOption(option);
    setIsOpen(false);
    if (option === 'Option Chain' && typeof onOptionChain === 'function') {
      onOptionChain();
    }
    // if (option === 'Option Analytics') {
    //   window.open('/option-analytics', '_blank');
    // }
  };

  return (
    <div
      ref={dropdownRef}
      className="analytics-dropdown-container"
      style={{
        width: 'auto',
        padding: '0 6px',
        marginTop: '0px',
        position: 'relative',
        fontFamily: "'Nunito Sans', sans-serif",
        userSelect: 'none'
      }}
    >
      <style>{`
        @keyframes statusDotBreathe {
          0% { transform: scale(0.9); opacity: 0.8; }
          100% { transform: scale(1.15); opacity: 1; }
        }
        .analytics-dropdown-trigger:hover {
          background: rgba(255, 255, 255, 0.06) !important;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15) !important;
        }
        .analytics-dropdown-item:hover {
          background-color: var(--bg-soft) !important;
          color: var(--text) !important;
        }
      `}</style>

      {/* Dropdown Trigger */}
      <div
        className="analytics-dropdown-trigger"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'rgba(255, 255, 255, 0.02)',
          border: 'none',
          borderRadius: '6px',
          padding: '6px 10px',
          cursor: 'pointer',
          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
          backdropFilter: 'blur(4px)',
          height: '28px',
          boxSizing: 'border-box'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* Status Dot */}
          <span
            style={{
              width: '7.5px',
              height: '7.5px',
              borderRadius: '50%',
              backgroundColor: isLive ? 'var(--green)' : '#7f8c8d',
              boxShadow: isLive ? '0 0 8px var(--green)' : 'none',
              animation: isLive ? 'statusDotBreathe 1.2s infinite alternate ease-in-out' : 'none',
              transition: 'all 0.3s ease',
              display: 'inline-block'
            }}
          />
          <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text)' }}>
            {selectedOption}
          </span>
          {isOpen ? (
            <span style={{ fontSize: '9px', color: 'var(--text-muted)', transform: 'rotate(180deg)', transition: 'transform 0.2s ease' }}>
              ▼
            </span>
          ) : (
            <span style={{ fontSize: '9px', color: 'var(--text-muted)', transition: 'transform 0.2s ease' }}>
              ▼
            </span>
          )}
        </div>
      </div>

      {/* Dropdown Menu Options */}
      {isOpen && (
        <div
          className="analytics-dropdown-menu"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: '6px',
            right: 'auto',
            minWidth: '160px',
            backgroundColor: 'var(--bg-panel)',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
            zIndex: 999,
            overflow: 'hidden',
            backdropFilter: 'blur(8px)',
            boxSizing: 'border-box',
            padding: '2px 0'
          }}
        >
          {options.map((opt) => {
            const isSelected = opt === selectedOption;
            return (
              <div
                key={opt}
                onClick={() => handleSelect(opt)}
                className="analytics-dropdown-item"
                style={{
                  padding: '6px 12px',
                  cursor: 'pointer',
                  fontSize: '11.5px',
                  fontWeight: isSelected ? '700' : '500',
                  color: isSelected ? 'var(--primary)' : 'var(--text)',
                  backgroundColor: isSelected ? 'var(--bg-soft)' : 'transparent',
                  textAlign: 'left',
                  transition: 'all 0.15s ease'
                }}
              >
                {opt}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
