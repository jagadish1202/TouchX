import React from 'react';
import { getFallbackExpiriesList } from '../../utils/market';

const SUPPORTED_SYMBOLS = [
  { value: 'NIFTY', label: 'NIFTY 50' },
  { value: 'BANKNIFTY', label: 'BANK NIFTY' },
  { value: 'SENSEX', label: 'SENSEX' },
  { value: 'FINNIFTY', label: 'FIN NIFTY' },
  { value: 'MIDCPNIFTY', label: 'MIDCAP NIFTY' },
  { value: 'BANKEX', label: 'BANKEX' }
];

export default function AnalyticsHeader({ symbol, expiry, expiries, onSymbolChange, onExpiryChange }) {
  const displayExpiries = expiries && expiries.length > 0 ? expiries : getFallbackExpiriesList();

  return (
    <div className="analytics-header">
      <div className="analytics-header__title-block">
        <h1>
          <span>Option</span> Analytics
        </h1>
        <p>Deep insights into options data — OI, Greeks, IV & Payoff</p>
      </div>

      <div className="analytics-header__controls">
        {/* Symbol Selector */}
        <select
          className="analytics-header__select"
          value={symbol}
          onChange={(e) => onSymbolChange(e.target.value)}
          id="analytics-symbol-select"
        >
          {SUPPORTED_SYMBOLS.map(s => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>

        {/* Expiry Selector */}
        <select
          className="analytics-header__select"
          value={expiry}
          onChange={(e) => onExpiryChange(e.target.value)}
          id="analytics-expiry-select"
        >
          {displayExpiries.map(exp => (
            <option key={exp} value={exp}>{exp}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
