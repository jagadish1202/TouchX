import React, { useMemo } from 'react';

export default function OIChangeChart({ oiData }) {
  const maxAbsChange = useMemo(() => {
    if (!oiData || oiData.length === 0) return 1;
    return Math.max(
      ...oiData.map(d => Math.max(Math.abs(d.call.oiChange), Math.abs(d.put.oiChange)))
    );
  }, [oiData]);

  if (!oiData || oiData.length === 0) {
    return <div className="text-center py-4 text-muted">No data available</div>;
  }

  const formatChange = (val) => {
    const sign = val >= 0 ? '+' : '';
    if (Math.abs(val) >= 100000) return sign + (val / 100000).toFixed(1) + 'L';
    if (Math.abs(val) >= 1000) return sign + (val / 1000).toFixed(0) + 'K';
    return sign + val.toLocaleString('en-IN');
  };

  const chartHeight = 220;
  const barMaxHeight = chartHeight - 40; // leave room for label

  return (
    <div className="analytics-chart-container analytics-animate-in">
      <div className="analytics-chart-container__header">
        <div className="analytics-chart-container__title">
          <i className="fa-solid fa-chart-column"></i>
          OI Change Analysis
        </div>
        <div className="analytics-chart-container__legend">
          <span className="analytics-chart-container__legend-item analytics-chart-container__legend-item--call">Call OI Chg</span>
          <span className="analytics-chart-container__legend-item analytics-chart-container__legend-item--put">Put OI Chg</span>
        </div>
      </div>

      <div className="analytics-chart-container__body">
        <div className="oi-change-chart" style={{ height: `${chartHeight}px` }}>
          {oiData.map((d) => {
            const callH = Math.max(4, (Math.abs(d.call.oiChange) / maxAbsChange) * barMaxHeight);
            const putH = Math.max(4, (Math.abs(d.put.oiChange) / maxAbsChange) * barMaxHeight);
            const callPos = d.call.oiChange >= 0;
            const putPos = d.put.oiChange >= 0;

            return (
              <div key={d.strike} className="oi-change-chart__bar-group">
                <div className="oi-change-chart__bars">
                  <div
                    className={`oi-change-chart__bar ${callPos ? 'oi-change-chart__bar--call-positive' : 'oi-change-chart__bar--call-negative'}`}
                    style={{ height: `${callH}px` }}
                    title={`Call OI Chg: ${formatChange(d.call.oiChange)}`}
                  />
                  <div
                    className={`oi-change-chart__bar ${putPos ? 'oi-change-chart__bar--put-positive' : 'oi-change-chart__bar--put-negative'}`}
                    style={{ height: `${putH}px` }}
                    title={`Put OI Chg: ${formatChange(d.put.oiChange)}`}
                  />
                </div>
                <div className="oi-change-chart__label">
                  {d.strike.toLocaleString('en-IN')}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
