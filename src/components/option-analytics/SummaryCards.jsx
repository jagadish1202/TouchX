import React from 'react';

const cards = [
  { key: 'spot',   label: 'Spot Price',   icon: 'fa-solid fa-chart-line',     iconClass: 'teal',   field: 'spotPrice',   format: 'price' },
  { key: 'pcr',    label: 'Put-Call Ratio', icon: 'fa-solid fa-scale-balanced', iconClass: 'blue',   field: 'pcr',         format: 'ratio' },
  { key: 'maxpain',label: 'Max Pain',      icon: 'fa-solid fa-crosshairs',     iconClass: 'purple', field: 'maxPainStrike', format: 'strike' },
  { key: 'calloi', label: 'Total Call OI', icon: 'fa-solid fa-arrow-up',       iconClass: 'green',  field: 'totalCallOI', format: 'oi' },
  { key: 'putoi',  label: 'Total Put OI',  icon: 'fa-solid fa-arrow-down',     iconClass: 'red',    field: 'totalPutOI',  format: 'oi' },
  { key: 'ivp',    label: 'IV Percentile', icon: 'fa-solid fa-gauge-high',     iconClass: 'amber',  field: 'ivPercentile', format: 'pct' }
];

function formatValue(value, format) {
  if (value == null) return '—';
  switch (format) {
    case 'price':
      return value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
    case 'ratio':
      return value.toFixed(3);
    case 'strike':
      return value.toLocaleString('en-IN');
    case 'oi':
      if (value >= 10000000) return (value / 10000000).toFixed(2) + ' Cr';
      if (value >= 100000) return (value / 100000).toFixed(2) + ' L';
      if (value >= 1000) return (value / 1000).toFixed(1) + ' K';
      return value.toLocaleString('en-IN');
    case 'pct':
      return value + '%';
    default:
      return String(value);
  }
}

function getSubText(key, data) {
  if (!data) return null;
  switch (key) {
    case 'pcr':
      if (data.pcr > 1.2) return { text: 'Bullish', color: 'var(--green)' };
      if (data.pcr < 0.8) return { text: 'Bearish', color: 'var(--red)' };
      return { text: 'Neutral', color: 'var(--text-light)' };
    case 'ivp':
      if (data.ivPercentile > 60) return { text: 'High IV regime', color: 'var(--red)' };
      if (data.ivPercentile < 30) return { text: 'Low IV regime', color: 'var(--green)' };
      return { text: 'Normal IV', color: 'var(--text-light)' };
    default:
      return null;
  }
}

export default function SummaryCards({ data }) {
  return (
    <div className="analytics-summary-grid">
      {cards.map((card, idx) => {
        const value = data ? data[card.field] : null;
        const sub = getSubText(card.key, data);

        return (
          <div
            key={card.key}
            className="analytics-summary-card analytics-animate-in"
            style={{ animationDelay: `${idx * 0.06}s` }}
          >
            <div className={`analytics-summary-card__icon analytics-summary-card__icon--${card.iconClass}`}>
              <i className={card.icon}></i>
            </div>
            <div className="analytics-summary-card__label">{card.label}</div>
            <div className="analytics-summary-card__value">
              {formatValue(value, card.format)}
            </div>
            {sub && (
              <div className="analytics-summary-card__sub" style={{ color: sub.color }}>
                {sub.text}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
