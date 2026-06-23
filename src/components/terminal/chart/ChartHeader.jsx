import React, { useState } from 'react';

export default function ChartHeader({
  isLight,
  isTeal,
  activeChartSymbol,
  chartSymbol,
  isSubChart = false,
  onResetChart,
  setIsSearchOpen,
  selectedInterval,
  setSelectedInterval,
  indicatorSettings,
  setIndicatorSettings,
  settingsPanelOpen,
  setSettingsPanelOpen,
  activeTool,
  setActiveTool,
  ohlc,
  onRefresh,
  isPageMode = false,
  isFullscreen = false,
  onFullscreenToggle,
  onPopout,
  onToggleTheme
}) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isIndicatorsOpen, setIsIndicatorsOpen] = useState(false);

  const activeTheme = isLight ? 'light' : isTeal ? 'teal' : 'dark';

  const handleRefreshClick = (e) => {
    if (onRefresh) {
      onRefresh();
    }
    const icon = e?.currentTarget?.querySelector('i');
    if (icon) {
      icon.style.transition = 'transform 0.5s ease-in-out';
      icon.style.transform = 'rotate(360deg)';
      setTimeout(() => {
        icon.style.transition = 'none';
        icon.style.transform = 'none';
      }, 500);
    }
  };

  const toggleIndicator = (key) => {
    setIndicatorSettings((prev) => ({
      ...prev,
      [key]: { ...prev[key], enabled: !prev[key].enabled }
    }));
    setIsIndicatorsOpen(false);
  };

  const selectTool = (tool) => {
    setActiveTool(tool);
    setIsIndicatorsOpen(false);
  };

  // Determine styles dynamically based on modes
  const headerHeight = isFullscreen ? '44px' : '36px';
  const headerPadding = isFullscreen ? '8px 16px' : '6px 12px';
  const symbolFontSize = isFullscreen ? '14px' : '12px';
  const symbolGap = isFullscreen ? '5px' : '4px';
  const lineMultiplier = isFullscreen ? '22px' : '20px';
  const dropdownTop = isFullscreen ? '32px' : '28px';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: isLight ? '#f8fafc' : isTeal ? '#0b686b' : '#151515',
        padding: headerPadding,
        borderBottom: `1px solid ${isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)'}`,
        height: headerHeight,
        boxSizing: 'border-box',
        width: '100%',
        zIndex: 100,
        borderTopLeftRadius: (!isPageMode && !isFullscreen) ? '7px' : '0',
        borderTopRightRadius: (!isPageMode && !isFullscreen) ? '7px' : '0'
      }}
    >
      {/* Left Side: Symbol Badge, Interval Dropdown, Indicators, OHLC */}
      <div style={{ display: 'flex', alignItems: 'center', gap: isFullscreen ? '10px' : '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: symbolGap }}>
          <span
            onClick={() => !isPageMode && !isFullscreen && setIsSearchOpen(true)}
            title={!isPageMode && !isFullscreen ? "Click to search symbols (or press /)" : ""}
            style={{
              color: isLight ? '#0f172a' : '#ffffff',
              fontSize: symbolFontSize,
              fontWeight: 'bold',
              paddingRight: isFullscreen ? '10px' : '8px',
              borderRight: `1px solid ${isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)'}`,
              lineHeight: lineMultiplier,
              display: 'flex',
              alignItems: 'center',
              gap: isFullscreen ? '5px' : '6px',
              cursor: (!isPageMode && !isFullscreen) ? 'pointer' : 'default',
              borderRadius: '4px',
              padding: (!isPageMode && !isFullscreen) ? '2px 8px 2px 0' : '0 8px 0 0',
              transition: 'color 0.15s ease'
            }}
            onMouseEnter={(e) => {
              if (!isPageMode && !isFullscreen) {
                e.currentTarget.style.color = isTeal ? '#00e5ff' : '#00b4d8';
              }
            }}
            onMouseLeave={(e) => {
              if (!isPageMode && !isFullscreen) {
                e.currentTarget.style.color = isLight ? '#0f172a' : '#ffffff';
              }
            }}
          >
            <span>{activeChartSymbol}</span>
            {!isPageMode && !isFullscreen && (
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.5 }}>
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            )}
          </span>
          {isSubChart && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (onResetChart) onResetChart();
              }}
              title="Reset to Index Chart"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ef5350',
                cursor: 'pointer',
                padding: '0 4px',
                marginRight: isFullscreen ? '0' : '6px',
                marginLeft: isFullscreen ? '4px' : '0',
                fontSize: isFullscreen ? '12px' : '11px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <i className="fa-solid fa-circle-xmark"></i>
            </button>
          )}
        </div>

        {/* Clickable Interval Toggle Button */}
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            style={{
              background: 'transparent',
              border: 'none',
              color: isLight ? '#0f172a' : '#ffffff',
              borderRadius: '4px',
              padding: isFullscreen ? '2px 10px' : '2px 8px',
              fontSize: isFullscreen ? '14px' : '12px',
              fontWeight: 'bold',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: isFullscreen ? '8px' : '6px',
              height: isFullscreen ? '28px' : '24px'
            }}
          >
            <span>{selectedInterval}</span>
            <i className="fa-solid fa-chevron-down" style={{ fontSize: isFullscreen ? '10px' : '9px', color: isLight ? '#64748b' : '#a0aec0' }}></i>
          </button>

          {isDropdownOpen && (
            <>
              <div
                onClick={() => setIsDropdownOpen(false)}
                style={{
                  position: 'fixed',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: 9999,
                  background: 'transparent'
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: dropdownTop,
                  left: '0px',
                  background: isLight ? '#ffffff' : isTeal ? '#01464e' : '#121212',
                  border: `1px solid ${isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)'}`,
                  borderRadius: '6px',
                  boxShadow: isLight ? '0 4px 12px rgba(0, 0, 0, 0.08)' : '0 4px 12px rgba(0, 0, 0, 0.5)',
                  zIndex: 10000,
                  display: 'flex',
                  flexDirection: 'column',
                  padding: '4px',
                  minWidth: isFullscreen ? '110px' : '95px'
                }}
              >
                {['3m', '5m', '10m', '1h', '1D'].map((interval) => (
                  <button
                    key={interval}
                    onClick={() => {
                      setSelectedInterval(interval);
                      setIsDropdownOpen(false);
                    }}
                    style={{
                      background: selectedInterval === interval ? 'var(--blue)' : 'transparent',
                      border: 'none',
                      color: selectedInterval === interval ? '#ffffff' : (isLight ? '#475569' : '#a0aec0'),
                      borderRadius: '4px',
                      padding: isFullscreen ? '6px 12px' : '6px 10px',
                      fontSize: isFullscreen ? '14px' : '12px',
                      fontWeight: 'bold',
                      textAlign: 'left',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px'
                    }}
                  >
                    <span>{interval}</span>
                    {selectedInterval === interval && <i className="fa-solid fa-check" style={{ fontSize: isFullscreen ? '10px' : '9px', color: '#fff' }}></i>}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Indicators Dropdown */}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '2px' }}>
          <button
            onClick={() => setIsIndicatorsOpen(!isIndicatorsOpen)}
            style={{
              background: 'transparent',
              border: 'none',
              color: isLight ? '#0f172a' : '#ffffff',
              borderRadius: '4px',
              padding: isFullscreen ? '2px 10px' : '2px 8px',
              fontSize: isFullscreen ? '14px' : '12px',
              fontWeight: 'bold',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: isFullscreen ? '8px' : '6px',
              height: isFullscreen ? '28px' : '24px'
            }}
          >
            <i className="fa-solid fa-chart-line" style={{ fontSize: isFullscreen ? '14px' : '12px', color: isLight ? '#64748b' : '#a0aec0' }}></i>
            <span>Indicators</span>
            <i className="fa-solid fa-chevron-down" style={{ fontSize: isFullscreen ? '10px' : '9px', color: isLight ? '#64748b' : '#a0aec0' }}></i>
          </button>

          <button
            onClick={() => setSettingsPanelOpen(!settingsPanelOpen)}
            title="Configure Chart indicators & drawings"
            style={{
              background: 'transparent',
              border: 'none',
              color: settingsPanelOpen ? 'var(--blue)' : (isLight ? '#475569' : '#a0aec0'),
              cursor: 'pointer',
              padding: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              marginLeft: '2px',
              height: isFullscreen ? '28px' : '24px'
            }}
          >
            <i className="fa-solid fa-gear"></i>
          </button>

          {isIndicatorsOpen && (
            <>
              <div
                onClick={() => setIsIndicatorsOpen(false)}
                style={{
                  position: 'fixed',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: 9999,
                  background: 'transparent'
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: dropdownTop,
                  left: '0px',
                  background: isLight ? '#ffffff' : isTeal ? '#01464e' : '#121212',
                  border: `1px solid ${isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)'}`,
                  borderRadius: '6px',
                  boxShadow: isLight ? '0 4px 12px rgba(0, 0, 0, 0.08)' : '0 4px 12px rgba(0, 0, 0, 0.5)',
                  zIndex: 10000,
                  display: 'flex',
                  flexDirection: 'column',
                  padding: '6px',
                  minWidth: isFullscreen ? '180px' : '160px',
                  gap: '4px'
                }}
              >
                <div style={{ fontSize: isFullscreen ? '11px' : '10px', fontWeight: 'bold', color: isLight ? '#64748b' : '#a0aec0', padding: '2px 8px', textTransform: 'uppercase' }}>Indicators</div>
                
                {[
                  { key: 'ema9', label: `EMA (${indicatorSettings?.ema9?.period || 9})`, color: '#2196F3', bg: 'rgba(33, 150, 243, 0.15)' },
                  { key: 'ema20', label: `EMA (${indicatorSettings?.ema20?.period || 20})`, color: '#4CAF50', bg: 'rgba(76, 175, 80, 0.15)' },
                  { key: 'ema50', label: `EMA (${indicatorSettings?.ema50?.period || 50})`, color: '#FF9800', bg: 'rgba(255, 152, 0, 0.15)' },
                  { key: 'ema200', label: `EMA (${indicatorSettings?.ema200?.period || 200})`, color: '#E91E63', bg: 'rgba(233, 30, 99, 0.15)' },
                  { key: 'rsi', label: `RSI (${indicatorSettings?.rsi?.period || 14})`, color: '#E91E63', bg: 'rgba(233, 30, 99, 0.15)' },
                  { key: 'bb', label: 'Bollinger Bands', color: '#4CAF50', bg: 'rgba(76, 175, 80, 0.15)' },
                  { key: 'cpr', label: 'CPR (Range)', color: '#9C27B0', bg: 'rgba(156, 39, 176, 0.15)' }
                ].map((indicator) => (
                  <button
                    key={indicator.key}
                    onClick={() => toggleIndicator(indicator.key)}
                    style={{
                      background: indicatorSettings?.[indicator.key]?.enabled ? indicator.bg : 'transparent',
                      border: 'none',
                      color: indicatorSettings?.[indicator.key]?.enabled ? indicator.color : (isLight ? '#475569' : '#a0aec0'),
                      borderRadius: '4px',
                      padding: isFullscreen ? '6px 12px' : '6px 10px',
                      fontSize: isFullscreen ? '13px' : '12px',
                      fontWeight: 'bold',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px'
                    }}
                  >
                    <span>{indicator.label}</span>
                    {indicatorSettings?.[indicator.key]?.enabled && <i className="fa-solid fa-check" style={{ fontSize: isFullscreen ? '10px' : '9px' }}></i>}
                  </button>
                ))}

                <div style={{ borderTop: `1px solid ${isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)'}`, margin: '4px 0' }} />
                <div style={{ fontSize: isFullscreen ? '11px' : '10px', fontWeight: 'bold', color: isLight ? '#64748b' : '#a0aec0', padding: '2px 8px', textTransform: 'uppercase' }}>Drawing Tools</div>

                {[
                  { id: 'horizontal', icon: 'fa-grip-lines', label: 'Horizontal Line' },
                  { id: 'vertical', icon: 'fa-grip-lines-vertical', label: 'Vertical Line' },
                  { id: 'long', icon: 'fa-circle-chevron-up', label: 'Long Position' },
                  { id: 'short', icon: 'fa-circle-chevron-down', label: 'Short Position' },
                  { id: 'rectangle', icon: 'fa-square', label: 'Rectangle Tool' }
                ].map((tool) => (
                  <button
                    key={tool.id}
                    onClick={() => selectTool(tool.id)}
                    style={{
                      background: activeTool === tool.id ? 'var(--blue)' : 'transparent',
                      border: 'none',
                      color: activeTool === tool.id ? '#ffffff' : (isLight ? '#475569' : '#a0aec0'),
                      borderRadius: '4px',
                      padding: isFullscreen ? '6px 12px' : '6px 10px',
                      fontSize: isFullscreen ? '13px' : '12px',
                      fontWeight: 'bold',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <i className={`fa-solid ${tool.icon}`} style={{ width: isFullscreen ? '16px' : '14px' }}></i>
                    <span>{tool.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

      </div>

      {/* Right Side: Refresh, Pop-out, Fullscreen buttons */}
      <div style={{ display: 'flex', alignItems: 'center', gap: isFullscreen ? '12px' : '8px' }}>
        {onToggleTheme && (
          <button
            onClick={onToggleTheme}
            title={`Switch to ${activeTheme === 'dark' ? 'Light' : 'Dark'} Theme`}
            style={{
              background: 'transparent',
              border: 'none',
              color: isLight ? '#475569' : '#a0aec0',
              cursor: 'pointer',
              padding: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: isFullscreen ? '14px' : '12px',
              transition: 'color 0.2s ease'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = isLight ? '#0f172a' : '#ffffff')}
            onMouseLeave={(e) => (e.currentTarget.style.color = isLight ? '#475569' : '#a0aec0')}
          >
            <i className={activeTheme === 'dark' ? 'bi bi-sun' : 'fa-solid fa-moon'}></i>
          </button>
        )}

        <button
          onClick={(e) => handleRefreshClick(e)}
          title="Refresh Chart"
          style={{
            background: 'transparent',
            border: 'none',
            color: isLight ? '#475569' : '#a0aec0',
            cursor: 'pointer',
            padding: '4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: isFullscreen ? '14px' : '12px',
            transition: 'color 0.2s ease'
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = isLight ? '#0f172a' : '#ffffff')}
          onMouseLeave={(e) => (e.currentTarget.style.color = isLight ? '#475569' : '#a0aec0')}
        >
          <i id={isFullscreen ? 'fs-refresh-icon' : 'inline-refresh-icon'} className="fa-solid fa-arrows-rotate"></i>
        </button>

        {/* Fullscreen toggle button */}
        {!isPageMode && onFullscreenToggle && (
          <button
            onClick={onFullscreenToggle}
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Chart"}
            style={{
              background: 'transparent',
              border: 'none',
              color: isLight ? '#475569' : '#a0aec0',
              cursor: 'pointer',
              padding: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: isFullscreen ? '14px' : '12px',
              transition: 'color 0.2s ease'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = isLight ? '#0f172a' : '#ffffff')}
            onMouseLeave={(e) => (e.currentTarget.style.color = isLight ? '#475569' : '#a0aec0')}
          >
            <i className={`fa-solid ${isFullscreen ? 'fa-compress' : 'fa-expand'}`}></i>
          </button>
        )}
      </div>
    </div>
  );
}
