import React from 'react';

export default function CopyFlowSvg({ multiplier, onMultiplierChange, idPrefix = '', style = {} }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 360 560" preserveAspectRatio="xMidYMid meet" style={{ maxWidth: '360px', ...style }}>
      <defs>
        <marker id={`${idPrefix}arrow`} markerWidth="10" markerHeight="10" refX="5" refY="5" orient="auto" markerUnits="strokeWidth">
          <path d="M0,0 L10,5 L0,10 z" fill="var(--primary)" />
        </marker>
      </defs>

      {/* Master Account (top) */}
      <rect x="60" y="20" rx="10" ry="10" width="240" height="110" fill="var(--bg-white)" stroke="var(--primary)" strokeWidth="2" />
      <text x="180" y="55" fontSize="18" textAnchor="middle" fill="var(--primary)" fontWeight="700" fontFamily="Space Grotesk, sans-serif">Master Account</text>
      <text x="180" y="82" fontSize="14" textAnchor="middle" fill="var(--text-medium)" fontFamily="Inter, sans-serif">
        Multiplier: <tspan fontWeight="700" fill="var(--text-dark)">{multiplier}</tspan>
      </text>

      {/* Multiplier Selector inside Master box */}
      {onMultiplierChange && (
        <foreignObject x="8" y="18" width="52" height="92">
          <div style={{ fontFamily: 'Inter, Arial' }}>
            <label style={{ fontSize: '11px', color: 'var(--text-medium)', display: 'block', marginBottom: '4px', textAlign: 'center', fontWeight: '600' }}>Mult</label>
            <select 
              value={multiplier} 
              onChange={onMultiplierChange}
              style={{ 
                width: '100%', height: '40px', borderRadius: '8px', 
                border: '1px solid var(--border)', background: 'var(--bg-white)', 
                color: 'var(--text-dark)', fontWeight: '700', fontSize: '13px',
                cursor: 'pointer'
              }}
            >
              <option value="0.5x">0.5x</option>
              <option value="1x">1x</option>
              <option value="1.5x">1.5x</option>
              <option value="2x">2x</option>
              <option value="3x">3x</option>
              <option value="4x">4x</option>
              <option value="5x">5x</option>
            </select>
          </div>
        </foreignObject>
      )}

      {/* Arrow: Master → Followers */}
      <line x1="180" y1="130" x2="180" y2="220" stroke="var(--primary)" strokeWidth="3" markerEnd={`url(#${idPrefix}arrow)`} />

      {/* Followers (middle) */}
      <rect x="40" y="220" rx="10" ry="10" width="280" height="170" fill="var(--bg-white)" stroke="var(--accent)" strokeWidth="2" />
      <text x="180" y="255" fontSize="16" textAnchor="middle" fill="var(--primary)" fontWeight="700" fontFamily="Space Grotesk, sans-serif">Followers</text>
      <text x="180" y="278" fontSize="12" textAnchor="middle" fill="var(--text-medium)" fontFamily="Inter, sans-serif">Auto-sync settings per follower</text>

      {/* Three follower sub-boxes */}
      <rect x="56" y="295" rx="8" ry="8" width="80" height="56" fill="var(--bg-light)" stroke="var(--border)" strokeWidth="1" />
      <text x="96" y="328" fontSize="13" textAnchor="middle" fill="var(--text-dark)" fontWeight="600" fontFamily="Inter, sans-serif">Reflex 1</text>

      <rect x="140" y="295" rx="8" ry="8" width="80" height="56" fill="var(--bg-light)" stroke="var(--border)" strokeWidth="1" />
      <text x="180" y="328" fontSize="13" textAnchor="middle" fill="var(--text-dark)" fontWeight="600" fontFamily="Inter, sans-serif">Reflex 2</text>

      <rect x="224" y="295" rx="8" ry="8" width="80" height="56" fill="var(--bg-light)" stroke="var(--border)" strokeWidth="1" />
      <text x="264" y="328" fontSize="13" textAnchor="middle" fill="var(--text-dark)" fontWeight="600" fontFamily="Inter, sans-serif">Reflex 3</text>

      {/* Arrow: Followers → Order Execution */}
      <line x1="180" y1="390" x2="180" y2="460" stroke="var(--primary)" strokeWidth="3" markerEnd={`url(#${idPrefix}arrow)`} />

      {/* Order Execution (bottom) */}
      <rect x="60" y="460" rx="10" ry="10" width="240" height="80" fill="var(--bg-white)" stroke="var(--primary-light)" strokeWidth="2" />
      <text x="180" y="495" fontSize="16" textAnchor="middle" fill="var(--primary)" fontWeight="700" fontFamily="Space Grotesk, sans-serif">Order Execution</text>
      <text x="180" y="518" fontSize="12" textAnchor="middle" fill="var(--text-medium)" fontFamily="Inter, sans-serif">Broker executes replicated orders</text>
    </svg>
  );
}
