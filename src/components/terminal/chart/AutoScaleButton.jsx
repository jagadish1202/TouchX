import React from 'react';

export default function AutoScaleButton({
  onClick,
  isPriceScaleAuto = true,
  theme = 'dark',
  chartBorderColor = '#2d3748',
}) {
  const isLight = theme === 'light';

  return (
    <button
      onClick={onClick}
      style={{
        position: 'absolute',
        bottom: '4px',
        right: '12px',
        zIndex: 30,
        background: isPriceScaleAuto
          ? (isLight ? '#3182ce' : '#26a69a')
          : (isLight ? '#cbd5e1' : '#1a202c'),
        color: isPriceScaleAuto
          ? '#ffffff'
          : (isLight ? '#475569' : '#a0aec0'),
        border: `1px solid ${isPriceScaleAuto ? (isLight ? '#3182ce' : '#26a69a') : chartBorderColor}`,
        borderRadius: '3px',
        width: '36px',
        height: '18px',
        fontSize: '10px',
        fontWeight: 'bold',
        cursor: 'pointer',
        userSelect: 'none',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.2)',
        transition: 'all 0.15s ease',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        lineHeight: '1',
      }}
      onMouseEnter={(e) => {
        if (!isPriceScaleAuto) {
          e.currentTarget.style.background = isLight ? '#cbd5e1' : '#2d3748';
        }
      }}
      onMouseLeave={(e) => {
        if (!isPriceScaleAuto) {
          e.currentTarget.style.background = isLight ? '#cbd5e1' : '#1a202c';
        }
      }}
    >
      Auto
    </button>
  );
}
