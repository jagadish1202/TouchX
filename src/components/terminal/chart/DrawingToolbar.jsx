import React from 'react';

function DrawingToolbar({ activeTool, setActiveTool, themeColors, variant = 'terminal' }) {
  const isFS = variant === 'fullscreen';
  const width = isFS ? '46px' : '40px';
  const padding = isFS ? '12px 0' : '8px 0';
  const gap = isFS ? '10px' : '8px';
  const btnSize = isFS ? '32px' : '28px';
  const btnRadius = isFS ? '6px' : '4px';
  const iconSize = isFS ? '15px' : '13px';
  
  // Settle inactive text color
  const colorInactive = isFS ? '#a0aec0' : variant === 'page' ? '#a0aec0' : themeColors.text;

  const tools = [
    { id: 'crosshair', icon: 'fa-crosshairs', label: 'Crosshair' },
    { id: 'trend', icon: 'fa-arrow-trend-up', label: 'Trend Line' },
    { id: 'fibo', icon: 'fa-chart-line', label: 'Fibonacci Retracement' },
    { id: 'brush', icon: 'fa-brush', label: 'Brush' },
    { id: 'text', icon: 'fa-font', label: 'Text' },
    { id: 'ruler', icon: 'fa-ruler', label: 'Ruler' },
  ];

  return (
    <div
      style={{
        width: width,
        backgroundColor: themeColors.toolbar,
        borderRight: `1px solid ${themeColors.panelBorder}`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: padding,
        gap: gap,
        flexShrink: 0,
        boxSizing: 'border-box'
      }}
    >
      {tools.map(tool => (
        <button
          key={tool.id}
          onClick={() => setActiveTool(tool.id)}
          title={tool.label}
          style={{
            background: activeTool === tool.id ? 'var(--blue)' : 'transparent',
            border: 'none',
            color: activeTool === tool.id ? '#ffffff' : colorInactive,
            width: btnSize,
            height: btnSize,
            borderRadius: btnRadius,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: iconSize,
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => {
            if (activeTool !== tool.id) {
              e.currentTarget.style.color = themeColors.iconHover || '#ffffff';
              e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)';
            }
          }}
          onMouseLeave={(e) => {
            if (activeTool !== tool.id) {
              e.currentTarget.style.color = colorInactive;
              e.currentTarget.style.backgroundColor = 'transparent';
            }
          }}
        >
          <i className={`fa-solid ${tool.icon}`}></i>
        </button>
      ))}

      <div style={{ flexGrow: 1 }} />

      {/* Delete / Clear button */}
      <button
        onClick={() => setActiveTool('crosshair')}
        title="Clear / Reset Tools"
        style={{
          background: 'transparent',
          border: 'none',
          color: '#ef5350',
          width: btnSize,
          height: btnSize,
          borderRadius: btnRadius,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: iconSize,
          transition: 'all 0.15s ease'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.color = '#ff6b6b';
          e.currentTarget.style.backgroundColor = 'rgba(239,83,80,0.1)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = '#ef5350';
          e.currentTarget.style.backgroundColor = 'transparent';
        }}
      >
        <i className="fa-solid fa-trash-can"></i>
      </button>
    </div>
  );
}

export default React.memo(DrawingToolbar);
