import React, { useMemo } from 'react';

const SVG_WIDTH = 700;
const SVG_HEIGHT = 200;
const PADDING = { top: 20, right: 30, bottom: 35, left: 45 };

export default function PCRTrendChart({ pcrTrend }) {
  const chartData = useMemo(() => {
    if (!pcrTrend || pcrTrend.length === 0) return null;

    const pcrValues = pcrTrend.map(d => d.pcr);
    const minPCR = Math.min(...pcrValues) - 0.05;
    const maxPCR = Math.max(...pcrValues) + 0.05;

    const plotW = SVG_WIDTH - PADDING.left - PADDING.right;
    const plotH = SVG_HEIGHT - PADDING.top - PADDING.bottom;

    const scaleX = (i) => PADDING.left + (i / (pcrTrend.length - 1)) * plotW;
    const scaleY = (v) => PADDING.top + plotH - ((v - minPCR) / (maxPCR - minPCR)) * plotH;

    // Line path
    const linePath = pcrTrend.map((d, i) =>
      `${i === 0 ? 'M' : 'L'} ${scaleX(i).toFixed(1)} ${scaleY(d.pcr).toFixed(1)}`
    ).join(' ');

    // Area path
    const areaPath = linePath + 
      ` L ${scaleX(pcrTrend.length - 1).toFixed(1)} ${(PADDING.top + plotH).toFixed(1)}` +
      ` L ${scaleX(0).toFixed(1)} ${(PADDING.top + plotH).toFixed(1)} Z`;

    // Points
    const points = pcrTrend.map((d, i) => ({
      x: scaleX(i),
      y: scaleY(d.pcr),
      pcr: d.pcr,
      time: d.time
    }));

    // Reference lines (PCR = 1.0 neutral, 0.7 bearish, 1.3 bullish)
    const refLines = [];
    if (maxPCR >= 1.0 && minPCR <= 1.0) {
      refLines.push({ y: scaleY(1.0), label: '1.0 Neutral', className: '' });
    }
    if (maxPCR >= 1.2) {
      refLines.push({ y: scaleY(1.2), label: '1.2 Bullish', className: 'pcr-trend-chart__ref-line--bullish' });
    }

    // Time labels — show every 4th label
    const timeLabels = pcrTrend
      .map((d, i) => ({ x: scaleX(i), label: d.time, index: i }))
      .filter((_, i) => i % 4 === 0 || i === pcrTrend.length - 1);

    // Grid lines
    const gridStep = (maxPCR - minPCR) > 0.3 ? 0.1 : 0.05;
    const gridLines = [];
    for (let v = Math.ceil(minPCR / gridStep) * gridStep; v <= maxPCR; v += gridStep) {
      gridLines.push({ y: scaleY(v), label: v.toFixed(2) });
    }

    return { linePath, areaPath, points, refLines, timeLabels, gridLines };
  }, [pcrTrend]);

  if (!chartData) {
    return <div className="text-center py-4 text-muted">No data available</div>;
  }

  return (
    <div className="analytics-chart-container analytics-animate-in">
      <div className="analytics-chart-container__header">
        <div className="analytics-chart-container__title">
          <i className="fa-solid fa-timeline"></i>
          PCR Intraday Trend
        </div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', fontWeight: 600 }}>
          Put-Call Ratio over trading session
        </div>
      </div>

      <div className="analytics-chart-container__body pcr-trend-chart">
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
                x={PADDING.left - 6}
                y={gl.y + 3}
                textAnchor="end"
                className="iv-skew-chart__axis-label"
                style={{ fontSize: '9px' }}
              >
                {gl.label}
              </text>
            </g>
          ))}

          {/* Time labels */}
          {chartData.timeLabels.map((tl, i) => (
            <text
              key={i}
              x={tl.x}
              y={SVG_HEIGHT - 6}
              textAnchor="middle"
              className="iv-skew-chart__axis-label"
              style={{ fontSize: '8px' }}
            >
              {tl.label}
            </text>
          ))}

          {/* Reference lines */}
          {chartData.refLines.map((rl, i) => (
            <g key={`ref-${i}`}>
              <line
                x1={PADDING.left}
                y1={rl.y}
                x2={SVG_WIDTH - PADDING.right}
                y2={rl.y}
                className={`pcr-trend-chart__ref-line ${rl.className}`}
              />
              <text
                x={SVG_WIDTH - PADDING.right + 4}
                y={rl.y + 3}
                className="pcr-trend-chart__ref-label"
                fill={rl.className.includes('bullish') ? 'rgba(0, 191, 165, 0.7)' : 'rgba(239, 83, 80, 0.6)'}
              >
                {rl.label}
              </text>
            </g>
          ))}

          {/* Area fill */}
          <path d={chartData.areaPath} className="pcr-trend-chart__area" />

          {/* Line */}
          <path d={chartData.linePath} className="pcr-trend-chart__line" />

          {/* Data points (show every 3rd to avoid clutter) */}
          {chartData.points.filter((_, i) => i % 3 === 0).map((pt, i) => (
            <circle
              key={i}
              cx={pt.x}
              cy={pt.y}
              r={3}
              className="pcr-trend-chart__dot"
            >
              <title>{`${pt.time} | PCR: ${pt.pcr.toFixed(3)}`}</title>
            </circle>
          ))}
        </svg>
      </div>
    </div>
  );
}
