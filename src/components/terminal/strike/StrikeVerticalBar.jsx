import React from 'react';

export default function StrikeVerticalBar({
  type = 'CE',
  high,
  low,
  ltp,
  positionPercent,
  segment = 'OPTIONS'
}) {
  const isCE = type === 'CE';
  const isFutures = segment === 'FUTURES';

  return (
    <div className="vertical-bar" style={{ position: 'relative', zIndex: 5, paddingTop: '70px' }}>
      <span className="bar-high" style={{
        [isCE ? 'marginLeft' : 'marginRight']: isCE ? '-10px' : '-40px',
        marginTop: '-30px',
        position: 'relative',
        left: '0px',
        fontSize: high >= 100000 ? '9.0px' : '11px',
        whiteSpace: 'nowrap'
      }}>
        H: {high > 0 ? high.toFixed(2) : '-'}
      </span>
      <div className="bar-line" style={{
        [isCE ? 'marginLeft' : 'marginRight']: isCE ? '-10px' : '-40px',
        marginTop: '1px'
      }}>
        {high > 0 && (
          <div
            className="bar-marker"
            style={{ bottom: `${positionPercent}%`, transition: 'bottom 0.2s linear' }}
          />
        )}
      </div>
      <span className="bar-low" style={{
        [isCE ? 'marginLeft' : 'marginRight']: isCE ? '-10px' : '-40px',
        marginTop: '1px',
        position: 'relative',
        left: '0px',
        fontSize: low >= 100000 ? '9.0px' : '11px',
        whiteSpace: 'nowrap'
      }}>
        L: {low > 0 ? low.toFixed(2) : '-'}
      </span>
    </div>
  );
}
