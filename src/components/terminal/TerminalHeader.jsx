import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import faviconImg from '../../assets/images/logo_icon1.png';

function TerminalHeader({
  theme = 'dark',
  toggleTheme = () => { },
  brokers = [],
  selectedBrokerId = '',
  onSelectBroker = () => { },
  latencyStats = { processTime: 0, transitTime: 0, renderTime: 0, totalTime: 0, providerToBackend: 0, backendProcessing: 0, backendToFrontend: 0, frontendRender: 0 },
  feedStatus = 'POLLING_MODE',
  isPaper = false
}) {
  const navigate = useNavigate();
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
        {(feedStatus === 'LIVE' || feedStatus === 'MARKET_CLOSED') && (
          <div
            className="feed-status-badge"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11px',
              fontWeight: 'bold',
              letterSpacing: '0.4px',
              userSelect: 'none',
              color: feedStatus === 'LIVE' ? 'var(--green)' : 'var(--red)',
              transition: 'all 0.3s ease'
            }}
          >
            <span
              className="status-dot"
              style={{
                width: '7.5px',
                height: '7.5px',
                borderRadius: '50%',
                backgroundColor: feedStatus === 'LIVE' ? 'var(--green)' : 'var(--red)',
                boxShadow: feedStatus === 'LIVE' ? '0 0 8px var(--green)' : '0 0 8px var(--red)',
                transition: 'all 0.3s ease'
              }}
            />
            <span>{feedStatus === 'LIVE' ? 'LIVE' : 'CLOSED'}</span>
          </div>
        )}
        {isPaper && (
          <div
            className="paper-mode-badge animate__animated animate__pulse animate__infinite"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11px',
              fontWeight: 'bold',
              letterSpacing: '0.4px',
              userSelect: 'none',
              color: 'var(--red)',
              border: '1px solid rgba(220, 38, 38, 0.4)',
              borderRadius: '4px',
              padding: '2px 8px',
              backgroundColor: 'rgba(220, 38, 38, 0.08)',
              marginLeft: '8px',
              boxShadow: '0 0 6px rgba(220, 38, 38, 0.15)'
            }}
          >
            <i className="fa-solid fa-graduation-cap" />
            <span>PAPER ACTIVE</span>
          </div>
        )}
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
              backgroundColor: selectedBroker?.status === 'active' ? 'var(--green)' : 'var(--red)',
              boxShadow: selectedBroker?.status === 'active' ? '0 0 8px var(--green)' : '0 0 8px var(--red)',
              transition: 'all 0.3s ease'
            }}
          />
          <span className="broker-label" style={{ userSelect: 'none' }}>Broker :</span>
          {brokers.length === 0 ? (
            <span
              className="broker-name"
              onClick={() => navigate('/dashboard')}
              style={{
                color: 'var(--text)',
                fontSize: '13.5px',
                fontWeight: 'bold',
                textTransform: 'uppercase',
                cursor: 'pointer',
                textDecoration: 'underline',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--primary-dark)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--primary)'; }}
            >
              CONNECT
            </span>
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
                fontWeight: 'bold',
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
                    color: 'var(--text)',
                    fontWeight: 'bold'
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
        style={{ border: 'none', display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: '12px' }}
      >
        <div id="clock">
          <span className="header-date">{currentTime.split(' / ')[0]} / </span>
          {renderRollingTime(currentTime.split(' / ')[1])}
        </div>
        {/* {latencyStats && latencyStats.totalTime > 0 && (
          <>
            <span style={{ color: 'var(--text-muted)', opacity: 0.3, userSelect: 'none', fontSize: '12px' }}>|</span>
            <div
              className="latency-telemetry"
              style={{
                fontSize: '10px',
                color: 'var(--text-medium)',
                opacity: 0.85,
                display: 'flex',
                gap: '7px',
                fontFamily: 'monospace',
                letterSpacing: '0.2px',
                userSelect: 'none',
                alignItems: 'center'
              }}
            >
              {latencyStats.providerToBackend > 0 && (
                <span title="Provider → Backend delay">
                  <span style={{ color: '#f59e0b' }}>●</span> Provider→Backend: {latencyStats.providerToBackend}ms
                </span>
              )}
              <span title="Backend processing delay">
                <span style={{ color: '#3b82f6' }}>●</span> Server: {latencyStats.backendProcessing}ms
              </span>
              <span title="Backend → Frontend network delay">
                <span style={{ color: '#8b5cf6' }}>●</span> Network: {latencyStats.backendToFrontend}ms
              </span>
              <span title="Frontend render delay">
                <span style={{ color: '#10b981' }}>●</span> Render: {latencyStats.frontendRender}ms
              </span>
              <span style={{ fontWeight: 'bold', color: latencyStats.totalTime < 100 ? 'var(--green)' : latencyStats.totalTime < 300 ? '#f59e0b' : '#ef4444' }} title="Total end-to-end latency">
                Total: {latencyStats.totalTime}ms
              </span>
            </div>
          </>
        )} */}
      </div>

      <div
        id="themeToggle"
        className="pill"
        onClick={toggleTheme}
        style={{ cursor: 'pointer', border: 'none' }}
        title={`Switch to ${theme === 'dark' ? 'Light' : theme === 'light' ? 'Teal' : 'Dark'} Theme`}
      >
        <i className={theme === 'dark' ? 'bi bi-sun' : `fa-solid ${theme === 'light' ? 'fa-eye' : 'fa-moon'}`}></i>
      </div>

      <div
        id="pageRefresh"
        className="pill pill-refresh"
        onClick={() => window.location.reload()}
        style={{ cursor: 'pointer', border: 'none', fontSize: '13px' }}
        title="Refresh Page"
      >
        <i className="fa-solid fa-arrows-rotate"></i>
      </div>

    </header>
  );
}

export default React.memo(TerminalHeader);

// Sub-component for individual rolling digit
const RollingDigit = React.memo(({ value }) => {
  const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  return (
    <span className="rolling-digit-container">
      <span
        className="rolling-digit-strip"
        style={{ transform: `translateY(-${value * 10}%)` }}
      >
        {digits.map((d) => (
          <span key={d} className="rolling-digit-val">
            {d}
          </span>
        ))}
      </span>
    </span>
  );
});

RollingDigit.displayName = 'RollingDigit';

// Helper function to render time string with rolling digits
const renderRollingTime = (timeString) => {
  if (!timeString) return null;
  return (
    <span className="header-time-rolling">
      {timeString.split('').map((char, index) => {
        if (char === ':') {
          return (
            <span key={index} className="rolling-colon">
              :
            </span>
          );
        }
        const digit = parseInt(char, 10);
        if (isNaN(digit)) {
          return <span key={index}>{char}</span>;
        }
        return <RollingDigit key={index} value={digit} />;
      })}
    </span>
  );
};
