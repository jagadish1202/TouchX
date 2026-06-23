import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function AnalyticsTopbar({ symbol, expiry, expiries, onSymbolChange, onExpiryChange }) {
  const navigate = useNavigate();

  const SYMBOLS = [
    { value: 'NIFTY', label: 'NIFTY 50' },
    { value: 'BANKNIFTY', label: 'BANK NIFTY' },
    { value: 'SENSEX', label: 'SENSEX' },
    { value: 'FINNIFTY', label: 'FIN NIFTY' },
    { value: 'MIDCPNIFTY', label: 'MIDCAP NIFTY' },
    { value: 'BANKEX', label: 'BANKEX' }
  ];

  return (
    <header className="analytics-topbar">
      <div className="analytics-topbar__left">
        <span
          className="analytics-topbar__tab"
          onClick={() => navigate('/option-analytics-dashboard')}
          style={{ cursor: 'pointer' }}
        >
          Dashboard
        </span>
        <span className="analytics-topbar__divider">|</span>
        <span
          className="analytics-topbar__tab"
          onClick={() => navigate('/terminal')}
          style={{ cursor: 'pointer' }}
        >
          Terminal
        </span>
      </div>

      <div className="analytics-topbar__right">
        {/* Symbol selector */}
        <select
          className="analytics-topbar__select"
          value={symbol}
          onChange={(e) => onSymbolChange(e.target.value)}
          id="topbar-symbol-select"
        >
          {SYMBOLS.map(s => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>

        {/* Expiry selector */}
        <select
          className="analytics-topbar__select"
          value={expiry}
          onChange={(e) => onExpiryChange(e.target.value)}
          id="topbar-expiry-select"
        >
          {(expiries || []).map(exp => (
            <option key={exp} value={exp}>{exp}</option>
          ))}
        </select>

        {/* User avatar */}
        <div className="analytics-topbar__avatar" onClick={() => navigate('/settings')}>
          <i className="fa-solid fa-user"></i>
        </div>
      </div>
    </header>
  );
}
