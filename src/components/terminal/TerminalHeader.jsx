import React, { useState, useEffect } from 'react';
import faviconImg from '../../assets/images/logo_icon1.png';

function TerminalHeader({
  theme = 'dark',
  toggleTheme = () => { },
  brokers = [],
  selectedBrokerId = '',
  onSelectBroker = () => {}
}) {
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [hideTimer, setHideTimer] = useState(null);
  // Helper to format date and time as DD-MM-YYYY / HH:MM:SS
  const getFormattedDateTime = () => {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    return `${day}-${month}-${year} / ${hours}:${minutes}:${seconds}`;
  };

  const [currentTime, setCurrentTime] = useState(getFormattedDateTime());
  const [algoTouch, setAlgoTouch] = useState(false);

  // Live Digital Clock updating loop
  useEffect(() => {
    const clockTimer = setInterval(() => {
      setCurrentTime(getFormattedDateTime());
    }, 1000);
    return () => clearInterval(clockTimer);
  }, []);

  // Collapsible auto-hide timer helpers
  const startHideTimer = (delay = 5000) => {
    if (hideTimer) clearTimeout(hideTimer);
    const t = setTimeout(() => setHeaderCollapsed(true), delay);
    setHideTimer(t);
  };

  const cancelHideTimer = () => {
    if (hideTimer) clearTimeout(hideTimer);
    setHeaderCollapsed(false);
  };

  useEffect(() => {
    setHeaderCollapsed(false);
    startHideTimer(5000);
    return () => {
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, []);

  const selectedBroker = brokers.find(b => b.id === selectedBrokerId);

  return (
    <header
      className={`header ${headerCollapsed ? 'header-collapsed' : ''}`}
      onMouseEnter={cancelHideTimer}
      onMouseLeave={() => startHideTimer(2000)}
    >
      <div className="logo-box">
        <div className="logo">
          <img src={faviconImg} alt="TouchX" />
        </div>
        <div className="title">Trade Window</div>
      </div>

      {/* BROKER DISPLAY BOX - Placed on the left side next to logo-box */}
      <section className="broker-box">
        <div className="broker-inner" style={{ paddingRight: brokers.length > 0 ? '24px' : '10px', position: 'relative', display: 'flex', alignItems: 'center', gap: '10px', border: 'none' }}>
          <span 
            className="status-indicator" 
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: selectedBroker?.status === 'active' ? 'var(--green)' : '#94a3b8',
              boxShadow: selectedBroker?.status === 'active' ? '0 0 8px var(--green)' : 'none',
              transition: 'all 0.3s ease'
            }}
          />
          <span className="broker-label" style={{ userSelect: 'none' }}>Broker :</span>
          {brokers.length === 0 ? (
            <span className="broker-name" style={{ color: 'var(--text-muted)', fontSize: '14.5px' }}>NONE</span>
          ) : (
            <select
              value={selectedBrokerId}
              onChange={(e) => onSelectBroker(e.target.value)}
              className="broker-select"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text)',
                fontSize: '14.5px',
                outline: 'none',
                cursor: 'pointer',
                paddingRight: '6px',
                WebkitAppearance: 'none',
                MozAppearance: 'none',
                appearance: 'none',
                textTransform: 'uppercase'
              }}
            >
              {brokers.map((b) => (
                <option 
                  key={b.id} 
                  value={b.id}
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    color: 'var(--text)'
                  }}
                >
                  {b.brokerName} ({b.clientId})
                </option>
              ))}
            </select>
          )}
          {brokers.length > 0 && (
            <i className="fa-solid fa-chevron-down" style={{
              fontSize: '10px',
              color: 'var(--text-muted)',
              position: 'absolute',
              right: '10px',
              pointerEvents: 'none'
            }}></i>
          )}
        </div>
      </section>

      <div
        className="center-info"
        onMouseEnter={cancelHideTimer}
        onMouseLeave={() => startHideTimer(2000)}
        style={{border: 'none'}}
      >
        <div id="clock">{currentTime}</div>
      </div>

      <div 
        id="themeToggle" 
        className="pill" 
        onClick={toggleTheme} 
        style={{ cursor: 'pointer', border: 'none' }}
        title={`Switch to ${theme === 'dark' ? 'Light' : theme === 'light' ? 'Teal' : 'Dark'} Theme`}
      >
        <i className={`fa-solid ${theme === 'dark' ? 'fa-sun' : theme === 'light' ? 'fa-eye' : 'fa-moon'}`}></i>
      </div>

      <div className="algo-touch" id="algoTouch" style={{border: 'none'}}>
        <label className="algo-touch-wrapper" htmlFor="algoTouchCheckbox">
          <input
            type="checkbox"
            id="algoTouchCheckbox"
            checked={algoTouch}
            onChange={() => setAlgoTouch(!algoTouch)}
            style={{ cursor: 'pointer'}}
          />
          <span className="algo-touch-label">Algo Touch</span>
        </label>
      </div>
    </header>
  );
}

export default React.memo(TerminalHeader);
