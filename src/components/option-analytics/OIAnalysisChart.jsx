import React, { useMemo } from 'react';

export default function OIAnalysisChart({ oiData }) {
  const maxOI = useMemo(() => {
    if (!oiData || oiData.length === 0) return 1;
    return Math.max(...oiData.map(d => Math.max(d.call.oi, d.put.oi)));
  }, [oiData]);

  if (!oiData || oiData.length === 0) {
    return <div className="text-center py-4 text-muted">No data available</div>;
  }

  const formatOI = (val) => {
    if (val >= 100000) return (val / 100000).toFixed(1) + 'L';
    if (val >= 1000) return (val / 1000).toFixed(0) + 'K';
    return val.toLocaleString('en-IN');
  };

  return (
    <div className="analytics-chart-container analytics-animate-in">
      <div className="analytics-chart-container__header">
        <div className="analytics-chart-container__title">
          <i className="fa-solid fa-chart-bar"></i>
          Open Interest Analysis
        </div>
        <div className="analytics-chart-container__legend">
          <span className="analytics-chart-container__legend-item analytics-chart-container__legend-item--call">Call OI</span>
          <span className="analytics-chart-container__legend-item analytics-chart-container__legend-item--put">Put OI</span>
        </div>
      </div>

      <div className="analytics-chart-container__body">
        <div className="oi-chart">
          {oiData.map((d) => {
            const callPct = (d.call.oi / maxOI) * 100;
            const putPct = (d.put.oi / maxOI) * 100;

            return (
              <div
                key={d.strike}
                className={`oi-chart__row ${d.isATM ? 'oi-chart__row--atm' : ''}`}
              >
                {/* Call OI Bar (right-aligned) */}
                <div className="oi-chart__call-bar-container">
                  <div
                    className="oi-chart__bar oi-chart__bar--call"
                    style={{ width: `${callPct}%` }}
                  >
                    {callPct > 15 && (
                      <span className="oi-chart__value oi-chart__value--call">
                        {formatOI(d.call.oi)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Strike Label */}
                <div className="oi-chart__strike">
                  {d.strike.toLocaleString('en-IN')}
                  {d.isATM && (
                    <span style={{ 
                      fontSize: '0.55rem', 
                      display: 'block', 
                      color: 'var(--primary)', 
                      fontWeight: 800,
                      letterSpacing: '0.08em'
                    }}>
                      ATM
                    </span>
                  )}
                </div>

                {/* Put OI Bar (left-aligned) */}
                <div className="oi-chart__put-bar-container">
                  <div
                    className="oi-chart__bar oi-chart__bar--put"
                    style={{ width: `${putPct}%` }}
                  >
                    {putPct > 15 && (
                      <span className="oi-chart__value oi-chart__value--put">
                        {formatOI(d.put.oi)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
