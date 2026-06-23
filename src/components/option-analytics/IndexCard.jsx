import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function IndexCard({ indexData }) {
  const navigate = useNavigate();
  const isPositive = indexData.change >= 0;
  const callPct = Math.round((indexData.totalCallOI / (indexData.totalCallOI + indexData.totalPutOI || 1)) * 100);
  const putPct = 100 - callPct;

  return (
    <div className="index-card">
      {/* Header: Title + Sentiment */}
      <div className="card-header">
        <div className="card-header__info">
          <h3>{indexData.label}</h3>
          <span>{indexData.description}</span>
        </div>
        <span 
          className="sentiment-badge"
          style={{ backgroundColor: indexData.sentimentColor }}
        >
          <i className={`fa-solid ${indexData.sentiment === 'Bullish' ? 'fa-arrow-trend-up' : indexData.sentiment === 'Bearish' ? 'fa-arrow-trend-down' : 'fa-circle'}`}></i>
          {indexData.sentiment}
        </span>
      </div>

      {/* LTP and Daily Change values */}
      <div className="ltp-row">
        <span className="ltp-val">₹{indexData.ltp.toFixed(2)}</span>
        <span 
          className="chg-val"
          style={{ color: isPositive ? '#0ca975' : '#d66c6c' }}
        >
          {isPositive ? '+' : ''}{indexData.change.toFixed(2)} ({isPositive ? '+' : ''}{indexData.changePct.toFixed(2)}%)
        </span>
      </div>

      {/* Metrics Grid */}
      <div className="metrics-grid">
        <div className="metric-cell">
          <div className="metric-cell__label">PCR Ratio</div>
          <div className="metric-cell__value">{indexData.pcr}</div>
        </div>
        <div className="metric-cell">
          <div className="metric-cell__label">Max Pain</div>
          <div className="metric-cell__value">₹{indexData.maxPain.toLocaleString()}</div>
        </div>
      </div>

      {/* OI Call vs Put progress bar */}
      <div className="oi-bar-container">
        <div className="oi-bar-label">
          <span>Call OI ({callPct}%)</span>
          <span>Put OI ({putPct}%)</span>
        </div>
        <div className="oi-progress-track">
          <div className="oi-progress-call" style={{ width: `${callPct}%` }}></div>
          <div className="oi-progress-put" style={{ width: `${putPct}%` }}></div>
        </div>
      </div>

      {/* Micro Actions */}
      <div className="card-actions">
        <button onClick={() => navigate(`/option-analytics?symbol=${indexData.symbol}&section=oi-analysis`)}>
          <i className="fa-solid fa-chart-bar"></i>
          OI
        </button>
        <button onClick={() => navigate(`/option-analytics?symbol=${indexData.symbol}&section=payoff`)}>
          <i className="fa-solid fa-diagram-project"></i>
          Payoff
        </button>
        <button onClick={() => navigate(`/option-analytics?symbol=${indexData.symbol}&section=greeks`)}>
          <i className="fa-solid fa-table-cells"></i>
          Greeks
        </button>
      </div>

      {/* Full Drilldown Button */}
      <button 
        className="card-drilldown-btn"
        onClick={() => navigate(`/option-analytics?symbol=${indexData.symbol}`)}
      >
        Full Option Analytics
      </button>
    </div>
  );
}
