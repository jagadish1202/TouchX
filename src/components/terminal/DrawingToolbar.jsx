import React from 'react';

export default function DrawingToolbar({
  activeTool,
  setActiveTool,
  isDrawingsLocked,
  setIsDrawingsLocked,
  handleClearAllDrawings,
  isToolbarVisible,
  setIsToolbarVisible,
  isLight,
  isTeal,
  isFullscreen = false,
}) {
  const width = isFullscreen ? '46px' : '40px';
  const padding = isFullscreen ? '12px 0' : '8px 0';
  const gap = isFullscreen ? '10px' : '8px';
  const btnSize = isFullscreen ? '32px' : '28px';
  const fontSize = isFullscreen ? '15px' : '13px';

  return (
    <>
      {isToolbarVisible ? (
        <div style={{ position: 'relative', height: '100%', flexShrink: 0, zIndex: 50 }}>
          {/* Left Vertical Toolbar */}
          <div
            className="chart-toolbar-scrollable"
            style={{
              width: width,
              height: '100%',
              backgroundColor: isLight ? '#f8fafc' : isTeal ? '#02262b' : '#121212',
              borderRight: `1px solid ${isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)'}`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: padding,
              gap: gap,
              flexShrink: 0,
              boxSizing: 'border-box',
              overflowY: 'auto',
              scrollbarWidth: 'none',
              msOverflowStyle: 'none'
            }}
          >
            {[
              { id: 'select', icon: 'fa-arrow-pointer', label: 'Select & Drag' },
              { id: 'crosshair', icon: 'fa-crosshairs', label: 'Crosshairs' },
              { id: 'trend', icon: 'fa-slash', label: 'Trend Line' },
              { id: 'horizontal', icon: 'fa-grip-lines', label: 'Horizontal Line' },
              { id: 'vertical', icon: 'fa-grip-lines-vertical', label: 'Vertical Line' },
              { id: 'rectangle', icon: 'fa-square', label: 'Rectangle Tool' },
              { id: 'long', icon: 'fa-arrow-trend-up', label: 'Long Position' },
              { id: 'short', icon: 'fa-arrow-trend-down', label: 'Short Position' },
              { id: 'text', icon: 'fa-font', label: 'Text Annotation' },
            ].map(tool => (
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
                  borderRadius: isFullscreen ? '6px' : '4px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: fontSize,
                  transition: 'all 0.15s ease',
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

            {/* Lock Drawings button */}
            <button
              onClick={() => setIsDrawingsLocked(!isDrawingsLocked)}
              title={isDrawingsLocked ? "Unlock Drawings" : "Lock Drawings"}
              style={{
                background: isDrawingsLocked ? 'var(--blue)' : 'transparent',
                border: 'none',
                color: isDrawingsLocked ? '#ffffff' : (isLight ? '#475569' : '#a0aec0'),
                width: btnSize,
                height: btnSize,
                borderRadius: isFullscreen ? '6px' : '4px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: fontSize,
                transition: 'all 0.15s ease',
                marginBottom: isFullscreen ? '6px' : '4px'
              }}
              onMouseEnter={(e) => {
                if (!isDrawingsLocked) {
                  e.currentTarget.style.color = isLight ? '#0f172a' : '#ffffff';
                  e.currentTarget.style.backgroundColor = isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
                }
              }}
              onMouseLeave={(e) => {
                if (!isDrawingsLocked) {
                  e.currentTarget.style.color = isLight ? '#475569' : '#a0aec0';
                  e.currentTarget.style.backgroundColor = 'transparent';
                }
              }}
            >
              <i className={`fa-solid ${isDrawingsLocked ? 'fa-lock' : 'fa-lock-open'}`}></i>
            </button>

            {/* Trash button */}
            <button
              onClick={() => {
                setActiveTool('crosshair');
                handleClearAllDrawings();
              }}
              title="Clear / Reset Drawings"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ef5350',
                width: btnSize,
                height: btnSize,
                borderRadius: isFullscreen ? '6px' : '4px',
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

          {/* Collapse handle button */}
          <button
            onClick={() => setIsToolbarVisible(false)}
            style={{
              position: 'absolute',
              right: '-10px',
              top: '50%',
              transform: 'translateY(-50%)',
              zIndex: 100,
              width: '10px',
              height: '24px',
              borderRadius: '0 4px 4px 0',
              borderTop: `1px solid ${isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)'}`,
              borderRight: `1px solid ${isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)'}`,
              borderBottom: `1px solid ${isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)'}`,
              borderLeft: 'none',
              background: isLight ? '#f1f5f9' : isTeal ? '#01464e' : '#1e1e1e',
              color: isLight ? '#475569' : '#a0aec0',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '8px',
              padding: 0,
              boxShadow: '2px 0 8px rgba(0,0,0,0.15)',
            }}
            title="Hide Drawing Toolbar"
          >
            <i className="fa-solid fa-chevron-left"></i>
          </button>
        </div>
      ) : (
        /* Expand trigger floating button */
        <button
          onClick={() => setIsToolbarVisible(true)}
          style={{
            position: 'absolute',
            left: '4px',
            top: '50%',
            transform: 'translateY(-50%)',
            zIndex: 100,
            width: '12px',
            height: '32px',
            borderRadius: '0 4px 4px 0',
            borderTop: `1px solid ${isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)'}`,
            borderRight: `1px solid ${isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)'}`,
            borderBottom: `1px solid ${isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)'}`,
            borderLeft: 'none',
            background: isLight ? 'rgba(248, 250, 252, 0.85)' : isTeal ? 'rgba(2, 38, 43, 0.85)' : 'rgba(18, 18, 18, 0.85)',
            backdropFilter: 'blur(4px)',
            color: isLight ? '#475569' : '#a0aec0',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '8px',
            padding: 0,
            boxShadow: '2px 0 8px rgba(0,0,0,0.15)',
          }}
          title="Show Drawing Toolbar"
        >
          <i className="fa-solid fa-chevron-right"></i>
        </button>
      )}
    </>
  );
}
