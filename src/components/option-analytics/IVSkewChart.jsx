import React, { useMemo } from 'react';

const SVG_WIDTH = 700;
const SVG_HEIGHT = 280;
const PADDING = { top: 25, right: 30, bottom: 40, left: 50 };

export default function IVSkewChart({ oiData }) {
  const chartData = useMemo(() => {
    if (!oiData || oiData.length === 0) return null;

    const strikes = oiData.map(d => d.strike);
    const callIVs = oiData.map(d => d.call.iv);
    const putIVs = oiData.map(d => d.put.iv);
    const allIVs = [...callIVs, ...putIVs];

    const minStrike = Math.min(...strikes);
    const maxStrike = Math.max(...strikes);
    const minIV = Math.min(...allIVs) - 1;
    const maxIV = Math.max(...allIVs) + 1;

    const plotW = SVG_WIDTH - PADDING.left - PADDING.right;
    const plotH = SVG_HEIGHT - PADDING.top - PADDING.bottom;

    const scaleX = (v) => PADDING.left + ((v - minStrike) / (maxStrike - minStrike)) * plotW;
    const scaleY = (v) => PADDING.top + plotH - ((v - minIV) / (maxIV - minIV)) * plotH;

    // Build path strings
    const callPath = oiData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(d.strike).toFixed(1)} ${scaleY(d.call.iv).toFixed(1)}`).join(' ');
    const putPath = oiData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(d.strike).toFixed(1)} ${scaleY(d.put.iv).toFixed(1)}`).join(' ');

    // Area paths (for fills)
    const bottomY = scaleY(minIV);
    const callArea = callPath + ` L ${scaleX(maxStrike).toFixed(1)} ${bottomY} L ${scaleX(minStrike).toFixed(1)} ${bottomY} Z`;
    const putArea = putPath + ` L ${scaleX(maxStrike).toFixed(1)} ${bottomY} L ${scaleX(minStrike).toFixed(1)} ${bottomY} Z`;

    // Grid lines
    const ivRange = maxIV - minIV;
    const gridStep = ivRange > 15 ? 5 : ivRange > 8 ? 2 : 1;
    const gridLines = [];
    for (let iv = Math.ceil(minIV / gridStep) * gridStep; iv <= maxIV; iv += gridStep) {
      gridLines.push({ y: scaleY(iv), label: iv.toFixed(0) + '%' });
    }

    // Points
    const callPoints = oiData.map(d => ({ x: scaleX(d.strike), y: scaleY(d.call.iv), strike: d.strike, iv: d.call.iv }));
    const putPoints = oiData.map(d => ({ x: scaleX(d.strike), y: scaleY(d.put.iv), strike: d.strike, iv: d.put.iv }));

    // Strike labels
    const strikeLabels = oiData.map(d => ({
      x: scaleX(d.strike),
      label: d.strike.toLocaleString('en-IN'),
      isATM: d.isATM
    }));

    return { callPath, putPath, callArea, putArea, gridLines, callPoints, putPoints, strikeLabels };
  }, [oiData]);

  if (!chartData) {
    return <div className="text-center py-4 text-muted">No data available</div>;
  }

  return (
    <div className="analytics-chart-container analytics-animate-in">
      <div className="analytics-chart-container__header">
        <div className="analytics-chart-container__title">
          <i className="fa-solid fa-wave-square"></i>
          IV Skew / Smile
        </div>
        <div className="analytics-chart-container__legend">
          <span className="analytics-chart-container__legend-item analytics-chart-container__legend-item--ce-iv">Call IV</span>
          <span className="analytics-chart-container__legend-item analytics-chart-container__legend-item--pe-iv">Put IV</span>
        </div>
      </div>

      <div className="analytics-chart-container__body iv-skew-chart">
        <svg viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} preserveAspectRatio="xMidYMid meet">
          {/* Grid lines */}
          {chartData.gridLines.map((gl, i) => (
            <g key={i}>
              <line
                x1={PADDING.left}
                y1={gl.y}
                x2={SVG_WIDTH - PADDING.right}
                y2={gl.y}
                className="iv-skew-chart__grid-line"
              />
              <text
                x={PADDING.left - 8}
                y={gl.y + 3}
                textAnchor="end"
                className="iv-skew-chart__axis-label"
              >
                {gl.label}
              </text>
            </g>
          ))}

          {/* Strike labels */}
          {chartData.strikeLabels.map((sl, i) => (
            <text
              key={i}
              x={sl.x}
              y={SVG_HEIGHT - 8}
              textAnchor="middle"
              className="iv-skew-chart__axis-label"
              style={{ fontWeight: sl.isATM ? 800 : 600, fill: sl.isATM ? '#008080' : undefined }}
            >
              {sl.label}
            </text>
          ))}

          {/* Area fills */}
          <path d={chartData.callArea} className="iv-skew-chart__area iv-skew-chart__area--call" />
          <path d={chartData.putArea} className="iv-skew-chart__area iv-skew-chart__area--put" />

          {/* Lines */}
          <path d={chartData.callPath} className="iv-skew-chart__line iv-skew-chart__line--call" />
          <path d={chartData.putPath} className="iv-skew-chart__line iv-skew-chart__line--put" />

          {/* Data points */}
          {chartData.callPoints.map((pt, i) => (
            <circle
              key={`c-${i}`}
              cx={pt.x}
              cy={pt.y}
              r={4}
              className="iv-skew-chart__dot iv-skew-chart__dot--call"
            >
              <title>{`Strike: ${pt.strike} | Call IV: ${pt.iv.toFixed(2)}%`}</title>
            </circle>
          ))}
          {chartData.putPoints.map((pt, i) => (
            <circle
              key={`p-${i}`}
              cx={pt.x}
              cy={pt.y}
              r={4}
              className="iv-skew-chart__dot iv-skew-chart__dot--put"
            >
              <title>{`Strike: ${pt.strike} | Put IV: ${pt.iv.toFixed(2)}%`}</title>
            </circle>
          ))}
        </svg>
      </div>
    </div>
  );
}
