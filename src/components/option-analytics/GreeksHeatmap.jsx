import React, { useState } from 'react';

const GREEKS = ['delta', 'gamma', 'theta', 'vega'];
const GREEK_LABELS = { delta: 'Δ Delta', gamma: 'Γ Gamma', theta: 'Θ Theta', vega: 'ν Vega' };

function getIntensityClass(value, greek) {
  const absVal = Math.abs(value);

  if (greek === 'theta') {
    // Theta is always negative — use negative intensity scale
    if (absVal < 0.5) return 'greeks-heatmap__cell--neg-1';
    if (absVal < 2) return 'greeks-heatmap__cell--neg-2';
    if (absVal < 5) return 'greeks-heatmap__cell--neg-3';
    return 'greeks-heatmap__cell--neg-4';
  }

  if (greek === 'delta') {
    if (absVal < 0.15) return 'greeks-heatmap__cell--intensity-0';
    if (absVal < 0.3) return 'greeks-heatmap__cell--intensity-1';
    if (absVal < 0.45) return 'greeks-heatmap__cell--intensity-2';
    if (absVal < 0.6) return 'greeks-heatmap__cell--intensity-3';
    if (absVal < 0.8) return 'greeks-heatmap__cell--intensity-4';
    return 'greeks-heatmap__cell--intensity-5';
  }

  if (greek === 'gamma') {
    if (absVal < 0.0003) return 'greeks-heatmap__cell--intensity-0';
    if (absVal < 0.0008) return 'greeks-heatmap__cell--intensity-1';
    if (absVal < 0.0012) return 'greeks-heatmap__cell--intensity-2';
    if (absVal < 0.0016) return 'greeks-heatmap__cell--intensity-3';
    if (absVal < 0.002) return 'greeks-heatmap__cell--intensity-4';
    return 'greeks-heatmap__cell--intensity-5';
  }

  // vega
  if (absVal < 3) return 'greeks-heatmap__cell--intensity-0';
  if (absVal < 6) return 'greeks-heatmap__cell--intensity-1';
  if (absVal < 10) return 'greeks-heatmap__cell--intensity-2';
  if (absVal < 15) return 'greeks-heatmap__cell--intensity-3';
  if (absVal < 22) return 'greeks-heatmap__cell--intensity-4';
  return 'greeks-heatmap__cell--intensity-5';
}

function formatGreek(value, greek) {
  if (greek === 'delta') return value.toFixed(3);
  if (greek === 'gamma') return value.toFixed(5);
  if (greek === 'theta') return value.toFixed(2);
  if (greek === 'vega') return value.toFixed(2);
  return String(value);
}

export default function GreeksHeatmap({ oiData }) {
  const [activeSide, setActiveSide] = useState('call'); // 'call' | 'put'

  if (!oiData || oiData.length === 0) {
    return <div className="text-center py-4 text-muted">No data available</div>;
  }

  return (
    <div className="analytics-chart-container analytics-animate-in">
      <div className="analytics-chart-container__header">
        <div className="analytics-chart-container__title">
          <i className="fa-solid fa-table-cells"></i>
          Greeks Heatmap
        </div>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button
            className={`payoff-diagram__strategy-btn ${activeSide === 'call' ? 'payoff-diagram__strategy-btn--active' : ''}`}
            onClick={() => setActiveSide('call')}
          >
            Calls
          </button>
          <button
            className={`payoff-diagram__strategy-btn ${activeSide === 'put' ? 'payoff-diagram__strategy-btn--active' : ''}`}
            onClick={() => setActiveSide('put')}
          >
            Puts
          </button>
        </div>
      </div>

      <div className="analytics-chart-container__body">
        <div className="greeks-heatmap">
          <table className="greeks-heatmap__table">
            <thead>
              <tr>
                <th className="greeks-heatmap__th">Strike</th>
                {GREEKS.map(g => (
                  <th key={g} className="greeks-heatmap__th">{GREEK_LABELS[g]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {oiData.map((d) => {
                const side = d[activeSide];
                return (
                  <tr key={d.strike}>
                    <td className="greeks-heatmap__strike-cell">
                      {d.strike.toLocaleString('en-IN')}
                      {d.isATM && (
                        <span style={{
                          fontSize: '0.55rem',
                          color: 'var(--primary)',
                          fontWeight: 800,
                          marginLeft: '4px',
                          letterSpacing: '0.05em'
                        }}>
                          ATM
                        </span>
                      )}
                    </td>
                    {GREEKS.map(g => (
                      <td
                        key={g}
                        className={`greeks-heatmap__cell ${getIntensityClass(side[g], g)}`}
                        title={`${GREEK_LABELS[g]}: ${formatGreek(side[g], g)}`}
                      >
                        {formatGreek(side[g], g)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
