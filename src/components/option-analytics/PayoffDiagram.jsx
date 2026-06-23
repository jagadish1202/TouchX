import React, { useState, useMemo } from 'react';
import { computePayoff } from '../../utils/analyticsDataGenerator';

const STRATEGIES = [
  { key: 'long_call', label: 'Long Call' },
  { key: 'long_put', label: 'Long Put' },
  { key: 'straddle', label: 'Straddle' },
  { key: 'strangle', label: 'Strangle' }
];

const SVG_WIDTH = 700;
const SVG_HEIGHT = 300;
const PADDING = { top: 25, right: 30, bottom: 40, left: 60 };

export default function PayoffDiagram({ spotPrice, atmStrike, step, oiData }) {
  const [strategy, setStrategy] = useState('long_call');

  const payoffData = useMemo(() => {
    if (!oiData || oiData.length === 0) return null;
    return computePayoff(strategy, spotPrice, atmStrike, step, oiData);
  }, [strategy, spotPrice, atmStrike, step, oiData]);

  if (!payoffData || payoffData.points.length === 0) {
    return <div className="text-center py-4 text-muted">No data available</div>;
  }

  const { points, breakevens } = payoffData;

  const prices = points.map(p => p.price);
  const payoffs = points.map(p => p.payoff);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const minPayoff = Math.min(...payoffs) - 10;
  const maxPayoff = Math.max(...payoffs) + 10;

  const plotW = SVG_WIDTH - PADDING.left - PADDING.right;
  const plotH = SVG_HEIGHT - PADDING.top - PADDING.bottom;

  const scaleX = (v) => PADDING.left + ((v - minPrice) / (maxPrice - minPrice)) * plotW;
  const scaleY = (v) => PADDING.top + plotH - ((v - minPayoff) / (maxPayoff - minPayoff)) * plotH;

  const zeroY = scaleY(0);

  // Build payoff line path
  const linePath = points.map((p, i) =>
    `${i === 0 ? 'M' : 'L'} ${scaleX(p.price).toFixed(1)} ${scaleY(p.payoff).toFixed(1)}`
  ).join(' ');

  // Build profit area (above zero) and loss area (below zero)
  const profitSegments = [];
  const lossSegments = [];

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (pt.payoff >= 0) {
      profitSegments.push(`${scaleX(pt.price).toFixed(1)},${scaleY(pt.payoff).toFixed(1)}`);
    }
    if (pt.payoff <= 0) {
      lossSegments.push(`${scaleX(pt.price).toFixed(1)},${scaleY(pt.payoff).toFixed(1)}`);
    }
  }

  // Build simpler fill areas
  const fullArea = points.map((p, i) =>
    `${i === 0 ? 'M' : 'L'} ${scaleX(p.price).toFixed(1)} ${scaleY(p.payoff).toFixed(1)}`
  ).join(' ') + ` L ${scaleX(maxPrice).toFixed(1)} ${zeroY.toFixed(1)} L ${scaleX(minPrice).toFixed(1)} ${zeroY.toFixed(1)} Z`;

  // Grid lines for payoff
  const payoffRange = maxPayoff - minPayoff;
  const gridStep = payoffRange > 500 ? 100 : payoffRange > 200 ? 50 : payoffRange > 100 ? 25 : 10;
  const gridLines = [];
  for (let v = Math.ceil(minPayoff / gridStep) * gridStep; v <= maxPayoff; v += gridStep) {
    gridLines.push({ y: scaleY(v), label: v >= 0 ? `+${v}` : `${v}` });
  }

  // Price labels (every 2nd strike)
  const priceStep = step * 2;
  const priceLabels = [];
  for (let p = Math.ceil(minPrice / priceStep) * priceStep; p <= maxPrice; p += priceStep) {
    priceLabels.push({ x: scaleX(p), label: p.toLocaleString('en-IN') });
  }

  return (
    <div className="analytics-chart-container analytics-animate-in">
      <div className="analytics-chart-container__header">
        <div className="analytics-chart-container__title">
          <i className="fa-solid fa-diagram-project"></i>
          Payoff Diagram
        </div>
      </div>

      {/* Strategy buttons */}
      <div className="payoff-diagram__controls">
        {STRATEGIES.map(s => (
          <button
            key={s.key}
            className={`payoff-diagram__strategy-btn ${strategy === s.key ? 'payoff-diagram__strategy-btn--active' : ''}`}
            onClick={() => setStrategy(s.key)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="analytics-chart-container__body payoff-diagram">
        <svg viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} preserveAspectRatio="xMidYMid meet">
          {/* Grid lines */}
          {gridLines.map((gl, i) => (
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
                style={{ fontSize: '9px' }}
              >
                {gl.label}
              </text>
            </g>
          ))}

          {/* Price labels */}
          {priceLabels.map((pl, i) => (
            <text
              key={i}
              x={pl.x}
              y={SVG_HEIGHT - 8}
              textAnchor="middle"
              className="iv-skew-chart__axis-label"
              style={{ fontSize: '9px' }}
            >
              {pl.label}
            </text>
          ))}

          {/* Zero line */}
          <line
            x1={PADDING.left}
            y1={zeroY}
            x2={SVG_WIDTH - PADDING.right}
            y2={zeroY}
            className="payoff-diagram__zero-line"
          />

          {/* Spot price vertical line */}
          <line
            x1={scaleX(spotPrice)}
            y1={PADDING.top}
            x2={scaleX(spotPrice)}
            y2={SVG_HEIGHT - PADDING.bottom}
            stroke="#008080"
            strokeWidth="1.5"
            strokeDasharray="3 3"
            opacity="0.5"
          />
          <text
            x={scaleX(spotPrice)}
            y={PADDING.top - 5}
            textAnchor="middle"
            fill="#008080"
            fontSize="9"
            fontWeight="700"
          >
            Spot
          </text>

          {/* Breakeven lines */}
          {breakevens.map((be, i) => (
            <g key={`be-${i}`}>
              <line
                x1={scaleX(be)}
                y1={PADDING.top}
                x2={scaleX(be)}
                y2={SVG_HEIGHT - PADDING.bottom}
                className="payoff-diagram__breakeven-line"
              />
              <text
                x={scaleX(be)}
                y={PADDING.top - 5}
                textAnchor="middle"
                fill="#d97706"
                fontSize="8"
                fontWeight="700"
              >
                BE: {be.toFixed(0)}
              </text>
            </g>
          ))}

          {/* Payoff line */}
          <path d={linePath} className="payoff-diagram__payoff-line" />

          {/* Simple colored region indicator */}
          {points.map((p, i) => {
            if (i === 0) return null;
            const prev = points[i - 1];
            const x1 = scaleX(prev.price);
            const x2 = scaleX(p.price);
            const y1 = scaleY(prev.payoff);
            const y2 = scaleY(p.payoff);
            const isProfit = (prev.payoff + p.payoff) / 2 >= 0;

            return (
              <polygon
                key={i}
                points={`${x1},${y1} ${x2},${y2} ${x2},${zeroY} ${x1},${zeroY}`}
                fill={isProfit ? 'rgba(0, 191, 165, 0.12)' : 'rgba(239, 83, 80, 0.1)'}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
