import React from 'react';

export default function ChartToolbar({
  isLight,
  isTeal,
  activeTool,
  setActiveTool,
  onClearAllDrawings,
  isFullscreen = false
}) {
  const tools = [
    { id: 'select', icon: 'fa-arrow-pointer', label: 'Select & Drag' },
    { id: 'crosshair', icon: 'fa-crosshairs', label: 'Crosshair' },
    { id: 'horizontal', icon: 'fa-grip-lines', label: 'Horizontal Line' },
    { id: 'vertical', icon: 'fa-grip-lines-vertical', label: 'Vertical Line' },
    { id: 'long', icon: 'fa-circle-chevron-up', label: 'Long Position' },
    { id: 'short', icon: 'fa-circle-chevron-down', label: 'Short Position' },
    { id: 'rectangle', icon: 'fa-square', label: 'Rectangle Tool' }
  ];

  const toolbarWidth = isFullscreen ? '46px' : '40px';
  const padding = isFullscreen ? '12px 0' : '8px 0';
  const gap = isFullscreen ? '10px' : '8px';
  const btnSize = isFullscreen ? '32px' : '28px';
  const btnRadius = isFullscreen ? '6px' : '4px';
  const fontSize = isFullscreen ? '15px' : '13px';

  return (
    <div
      style={{
        width: toolbarWidth,
        backgroundColor: isLight ? '#f8fafc' : isTeal ? '#02262b' : '#121212',
        borderRight: `1px solid ${isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)'}`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: padding,
        gap: gap,
        flexShrink: 0,
        boxSizing: 'border-box'
      }}
    >
      {tools.map((tool) => (
        <button
          key={tool.id}
          onClick={() => setActiveTool(tool.id)}
          title={tool.label}
          style={{
            background: activeTool === tool.id ? 'var(--blue)' : 'transparent',
            border: 'none',
            color: activeTool === tool.id ? '#ffffff' : (isLight ? '#475569' : '#a0aec0'),
            width: btnSize,
            height: btnSize,
            borderRadius: btnRadius,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: fontSize,
            transition: 'all 0.15s ease'
          }}
          onMouseEnter={(e) => {
            if (activeTool !== tool.id) {
              e.currentTarget.style.color = isLight ? '#0f172a' : '#ffffff';
              e.currentTarget.style.backgroundColor = isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
            }
          }}
          onMouseLeave={(e) => {
            if (activeTool !== tool.id) {
              e.currentTarget.style.color = isLight ? '#475569' : '#a0aec0';
              e.currentTarget.style.backgroundColor = 'transparent';
            }
          }}
        >
          <i className={`fa-solid ${tool.icon}`}></i>
        </button>
      ))}

      <div style={{ flexGrow: 1 }} />

      <button
        onClick={() => {
          setActiveTool('crosshair');
          if (onClearAllDrawings) {
            onClearAllDrawings();
          }
        }}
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
          fontSize: fontSize,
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
