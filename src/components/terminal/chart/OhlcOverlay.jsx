import React from 'react';

export default function OhlcOverlay({ symbol, interval, ohlc, isLight }) {
  const formattedInterval = (interval || '5m')
    .replace('min', '')
    .replace('hour', 'H')
    .replace('day', 'D');

  return (
    <div
      style={{
        position: 'absolute',
        top: '10px',
        left: '12px',
        zIndex: 10,
        pointerEvents: 'none',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        fontFamily: 'Inter, sans-serif',
        fontSize: '12px',
        color: isLight ? '#2f323b' : '#b2b5be',
        fontWeight: '500',
        userSelect: 'none'
      }}
    >
      <span style={{ fontWeight: 'bold', color: isLight ? '#131722' : '#d1d4dc' }}>
        {symbol}
      </span>
      <span>·</span>
      <span style={{ fontWeight: 'bold' }}>
        {formattedInterval}
      </span>
      <span style={{ margin: '0 4px', color: isLight ? '#e0e3eb' : '#2a2e39' }}>|</span>
      <div style={{ display: 'flex', gap: '8px', color: isLight ? '#2f323b' : '#b2b5be' }}>
        <span>O <span style={{ color: isLight ? '#131722' : '#d1d4dc', fontWeight: 'bold' }}>{ohlc ? Number(ohlc.open).toFixed(2) : '—'}</span></span>
        <span>H <span style={{ color: '#26a69a', fontWeight: 'bold' }}>{ohlc ? Number(ohlc.high).toFixed(2) : '—'}</span></span>
        <span>L <span style={{ color: '#ef5350', fontWeight: 'bold' }}>{ohlc ? Number(ohlc.low).toFixed(2) : '—'}</span></span>
        <span>C <span style={{ color: ohlc ? (ohlc.close >= ohlc.open ? '#26a69a' : '#ef5350') : (isLight ? '#131722' : '#d1d4dc'), fontWeight: 'bold' }}>{ohlc ? Number(ohlc.close).toFixed(2) : '—'}</span></span>
      </div>
    </div>
  );
}
