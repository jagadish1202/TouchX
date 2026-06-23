import React, { useState } from 'react';

export default function ChartSettingsPanel({
  isOpen,
  onClose,
  indicatorSettings,
  onUpdateIndicatorSettings,
  drawings,
  onUpdateDrawing,
  onDeleteDrawing,
  theme = 'dark',
  selectedDrawingId = null,
  setSelectedDrawingId = () => {}
}) {
  const [activeTab, setActiveTab] = useState('indicators');

  if (!isOpen) return null;

  const isLight = theme === 'light';
  const isTeal = theme === 'teal';

  // Styles based on theme
  const panelBg = isLight ? '#ffffff' : isTeal ? '#013e45' : '#151515';
  const borderCol = isLight ? '#cbd5e1' : isTeal ? '#0f858b' : 'var(--border)';
  const textCol = isLight ? '#0f172a' : '#ffffff';
  const textMutedCol = isLight ? '#64748b' : '#a0aec0';
  const inputBg = isLight ? '#f1f5f9' : isTeal ? '#02262b' : '#222222';
  const inputBorder = isLight ? '#cbd5e1' : isTeal ? '#0f858b' : '#333333';

  const updateSetting = (indicatorKey, field, value) => {
    onUpdateIndicatorSettings({
      ...indicatorSettings,
      [indicatorKey]: {
        ...indicatorSettings[indicatorKey],
        [field]: value
      }
    });
  };

  const handleDrawingChange = (drawingId, field, value) => {
    const drawing = drawings.find(d => d.id === drawingId);
    if (!drawing) return;

    let updatedDrawing = { ...drawing, [field]: value };

    // Automatically recalculate values if price-related fields change
    if (field === 'price' || field === 'targetPrice' || field === 'stopPrice' || field === 'endPrice') {
      const p = parseFloat(field === 'price' ? value : drawing.price);
      const tp = parseFloat(field === 'targetPrice' ? value : drawing.targetPrice);
      const sp = parseFloat(field === 'stopPrice' ? value : drawing.stopPrice);
      const ep = parseFloat(field === 'endPrice' ? value : drawing.endPrice);

      if (drawing.type === 'long' || drawing.type === 'short') {
        updatedDrawing.targetPrice = tp;
        updatedDrawing.stopPrice = sp;
        updatedDrawing.price = p;
      } else if (drawing.type === 'rectangle') {
        updatedDrawing.price = p;
        updatedDrawing.endPrice = ep;
      }
    }

    onUpdateDrawing(drawingId, updatedDrawing);
  };

  return (
    <div
      style={{
        position: 'absolute',
        top: '36px',
        right: 0,
        width: '320px',
        height: 'calc(100% - 36px)',
        backgroundColor: panelBg,
        borderLeft: `1px solid ${borderCol}`,
        display: 'flex',
        flexDirection: 'column',
        zIndex: 99,
        boxShadow: '-4px 0 16px rgba(0,0,0,0.2)',
        color: textCol,
        boxSizing: 'border-box',
        overflow: 'hidden'
      }}
    >
      {/* Panel Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '12px 16px',
          borderBottom: `1px solid ${borderCol}`
        }}
      >
        <span style={{ fontWeight: 'bold', fontSize: '14px' }}>Chart Settings</span>
        <button
          onClick={onClose}
          style={{
            background: 'transparent',
            border: 'none',
            color: textMutedCol,
            cursor: 'pointer',
            fontSize: '16px',
            padding: '4px'
          }}
        >
          <i className="fa-solid fa-xmark"></i>
        </button>
      </div>

      {/* Tabs */}
      <div
        style={{
          display: 'flex',
          borderBottom: `1px solid ${borderCol}`,
          background: isLight ? '#f8fafc' : isTeal ? '#014c55' : '#1c1c1c'
        }}
      >
        <button
          onClick={() => setActiveTab('indicators')}
          style={{
            flex: 1,
            padding: '10px 0',
            background: 'transparent',
            border: 'none',
            color: activeTab === 'indicators' ? 'var(--blue)' : textMutedCol,
            borderBottom: activeTab === 'indicators' ? '2px solid var(--blue)' : 'none',
            fontSize: '12px',
            fontWeight: 'bold',
            cursor: 'pointer'
          }}
        >
          Indicators
        </button>
        <button
          onClick={() => setActiveTab('drawings')}
          style={{
            flex: 1,
            padding: '10px 0',
            background: 'transparent',
            border: 'none',
            color: activeTab === 'drawings' ? 'var(--blue)' : textMutedCol,
            borderBottom: activeTab === 'drawings' ? '2px solid var(--blue)' : 'none',
            fontSize: '12px',
            fontWeight: 'bold',
            cursor: 'pointer'
          }}
        >
          Drawings ({drawings.length})
        </button>
      </div>

      {/* Tab Contents */}
      <div style={{ flexGrow: 1, overflowY: 'auto', padding: '16px' }}>
        {activeTab === 'indicators' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* EMA Section */}
            <div>
              <div style={{ fontWeight: 'bold', fontSize: '13px', marginBottom: '12px', color: 'var(--blue)' }}>
                Exponential Moving Average (EMA)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {['ema9', 'ema20', 'ema50', 'ema200'].map((emaKey) => {
                  const label = emaKey.toUpperCase().replace('EMA', 'EMA ');
                  const settings = indicatorSettings[emaKey];
                  if (!settings) return null;

                  return (
                    <div key={emaKey} style={{ borderBottom: `1px solid ${borderCol}`, paddingBottom: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={settings.enabled}
                            onChange={(e) => updateSetting(emaKey, 'enabled', e.target.checked)}
                            style={{ cursor: 'pointer' }}
                          />
                          <span>{label}</span>
                        </label>
                      </div>

                      {settings.enabled && (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginTop: '6px' }}>
                          <div>
                            <span style={{ fontSize: '10px', color: textMutedCol }}>Period</span>
                            <input
                              type="number"
                              min="1"
                              max="1000"
                              value={settings.period}
                              onChange={(e) => updateSetting(emaKey, 'period', parseInt(e.target.value) || 9)}
                              style={{
                                width: '100%',
                                backgroundColor: inputBg,
                                border: `1px solid ${inputBorder}`,
                                color: textCol,
                                padding: '4px',
                                borderRadius: '4px',
                                fontSize: '11px'
                              }}
                            />
                          </div>
                          <div>
                            <span style={{ fontSize: '10px', color: textMutedCol }}>Color</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <input
                                type="color"
                                value={settings.color}
                                onChange={(e) => updateSetting(emaKey, 'color', e.target.value)}
                                style={{
                                  border: 'none',
                                  width: '24px',
                                  height: '24px',
                                  padding: 0,
                                  background: 'none',
                                  cursor: 'pointer'
                                }}
                              />
                              <span style={{ fontSize: '9px', fontFamily: 'monospace' }}>{settings.color}</span>
                            </div>
                          </div>
                          <div>
                            <span style={{ fontSize: '10px', color: textMutedCol }}>Width</span>
                            <input
                              type="number"
                              min="1"
                              max="5"
                              value={settings.width}
                              onChange={(e) => updateSetting(emaKey, 'width', parseFloat(e.target.value) || 1)}
                              style={{
                                width: '100%',
                                backgroundColor: inputBg,
                                border: `1px solid ${inputBorder}`,
                                color: textCol,
                                padding: '4px',
                                borderRadius: '4px',
                                fontSize: '11px'
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bollinger Bands Section */}
            <div>
              <div style={{ borderTop: `1px solid ${borderCol}`, paddingTop: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <span style={{ fontWeight: 'bold', fontSize: '13px', color: 'var(--blue)' }}>Bollinger Bands</span>
                  <input
                    type="checkbox"
                    checked={indicatorSettings.bb?.enabled}
                    onChange={(e) => updateSetting('bb', 'enabled', e.target.checked)}
                    style={{ cursor: 'pointer' }}
                  />
                </div>

                {indicatorSettings.bb?.enabled && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <div>
                        <span style={{ fontSize: '10px', color: textMutedCol }}>Period</span>
                        <input
                          type="number"
                          min="5"
                          max="200"
                          value={indicatorSettings.bb.period}
                          onChange={(e) => updateSetting('bb', 'period', parseInt(e.target.value) || 20)}
                          style={{
                            width: '100%',
                            backgroundColor: inputBg,
                            border: `1px solid ${inputBorder}`,
                            color: textCol,
                            padding: '4px',
                            borderRadius: '4px',
                            fontSize: '11px'
                          }}
                        />
                      </div>
                      <div>
                        <span style={{ fontSize: '10px', color: textMutedCol }}>Std Dev</span>
                        <input
                          type="number"
                          step="0.1"
                          min="0.5"
                          max="5.0"
                          value={indicatorSettings.bb.stdDev}
                          onChange={(e) => updateSetting('bb', 'stdDev', parseFloat(e.target.value) || 2)}
                          style={{
                            width: '100%',
                            backgroundColor: inputBg,
                            border: `1px solid ${inputBorder}`,
                            color: textCol,
                            padding: '4px',
                            borderRadius: '4px',
                            fontSize: '11px'
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px', marginTop: '6px' }}>
                      <div>
                        <span style={{ fontSize: '9px', color: textMutedCol }}>Upper Color</span>
                        <input
                          type="color"
                          value={indicatorSettings.bb.upperColor}
                          onChange={(e) => updateSetting('bb', 'upperColor', e.target.value)}
                          style={{ border: 'none', width: '22px', height: '22px', padding: 0, cursor: 'pointer' }}
                        />
                      </div>
                      <div>
                        <span style={{ fontSize: '9px', color: textMutedCol }}>Middle Color</span>
                        <input
                          type="color"
                          value={indicatorSettings.bb.middleColor}
                          onChange={(e) => updateSetting('bb', 'middleColor', e.target.value)}
                          style={{ border: 'none', width: '22px', height: '22px', padding: 0, cursor: 'pointer' }}
                        />
                      </div>
                      <div>
                        <span style={{ fontSize: '9px', color: textMutedCol }}>Lower Color</span>
                        <input
                          type="color"
                          value={indicatorSettings.bb.lowerColor}
                          onChange={(e) => updateSetting('bb', 'lowerColor', e.target.value)}
                          style={{ border: 'none', width: '22px', height: '22px', padding: 0, cursor: 'pointer' }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* RSI Section */}
            <div>
              <div style={{ borderTop: `1px solid ${borderCol}`, paddingTop: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <span style={{ fontWeight: 'bold', fontSize: '13px', color: 'var(--blue)' }}>RSI (Relative Strength Index)</span>
                  <input
                    type="checkbox"
                    checked={indicatorSettings.rsi?.enabled}
                    onChange={(e) => updateSetting('rsi', 'enabled', e.target.checked)}
                    style={{ cursor: 'pointer' }}
                  />
                </div>

                {indicatorSettings.rsi?.enabled && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                      <div>
                        <span style={{ fontSize: '10px', color: textMutedCol }}>Period</span>
                        <input
                          type="number"
                          min="2"
                          max="100"
                          value={indicatorSettings.rsi.period}
                          onChange={(e) => updateSetting('rsi', 'period', parseInt(e.target.value) || 14)}
                          style={{
                            width: '100%',
                            backgroundColor: inputBg,
                            border: `1px solid ${inputBorder}`,
                            color: textCol,
                            padding: '4px',
                            borderRadius: '4px',
                            fontSize: '11px'
                          }}
                        />
                      </div>
                      <div>
                        <span style={{ fontSize: '10px', color: textMutedCol }}>Overbought</span>
                        <input
                          type="number"
                          min="50"
                          max="95"
                          value={indicatorSettings.rsi.overbought}
                          onChange={(e) => updateSetting('rsi', 'overbought', parseInt(e.target.value) || 70)}
                          style={{
                            width: '100%',
                            backgroundColor: inputBg,
                            border: `1px solid ${inputBorder}`,
                            color: textCol,
                            padding: '4px',
                            borderRadius: '4px',
                            fontSize: '11px'
                          }}
                        />
                      </div>
                      <div>
                        <span style={{ fontSize: '10px', color: textMutedCol }}>Oversold</span>
                        <input
                          type="number"
                          min="5"
                          max="50"
                          value={indicatorSettings.rsi.oversold}
                          onChange={(e) => updateSetting('rsi', 'oversold', parseInt(e.target.value) || 30)}
                          style={{
                            width: '100%',
                            backgroundColor: inputBg,
                            border: `1px solid ${inputBorder}`,
                            color: textCol,
                            padding: '4px',
                            borderRadius: '4px',
                            fontSize: '11px'
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '8px', marginTop: '6px' }}>
                      <div>
                        <span style={{ fontSize: '10px', color: textMutedCol }}>Line Color</span>
                        <input
                          type="color"
                          value={indicatorSettings.rsi.color}
                          onChange={(e) => updateSetting('rsi', 'color', e.target.value)}
                          style={{ border: 'none', width: '24px', height: '24px', padding: 0, cursor: 'pointer' }}
                        />
                      </div>
                      <div>
                        <span style={{ fontSize: '10px', color: textMutedCol }}>Line Width</span>
                        <input
                          type="number"
                          min="1"
                          max="5"
                          value={indicatorSettings.rsi.width}
                          onChange={(e) => updateSetting('rsi', 'width', parseFloat(e.target.value) || 1.5)}
                          style={{
                            width: '100%',
                            backgroundColor: inputBg,
                            border: `1px solid ${inputBorder}`,
                            color: textCol,
                            padding: '4px',
                            borderRadius: '4px',
                            fontSize: '11px'
                          }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* CPR Section */}
            <div>
              <div style={{ borderTop: `1px solid ${borderCol}`, paddingTop: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifySpace: 'between', justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: 'bold', fontSize: '13px', color: 'var(--blue)' }}>CPR (Central Pivot Range)</span>
                  <input
                    type="checkbox"
                    checked={indicatorSettings.cpr?.enabled}
                    onChange={(e) => updateSetting('cpr', 'enabled', e.target.checked)}
                    style={{ cursor: 'pointer' }}
                  />
                </div>
                {indicatorSettings.cpr?.enabled && (
                  <div style={{ marginTop: '8px' }}>
                    <span style={{ fontSize: '10px', color: textMutedCol, display: 'block', marginBottom: '4px' }}>CPR Lines Color</span>
                    <input
                      type="color"
                      value={indicatorSettings.cpr.color}
                      onChange={(e) => updateSetting('cpr', 'color', e.target.value)}
                      style={{ border: 'none', width: '24px', height: '24px', padding: 0, cursor: 'pointer' }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Drawings Tab */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {drawings.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 10px', color: textMutedCol, fontSize: '12px' }}>
                No drawings on the chart. Select a tool from the left toolbar to draw.
              </div>
            ) : (
              drawings.map((drawing) => {
                const isSelected = selectedDrawingId === drawing.id;
                let title = drawing.type.toUpperCase() + ' LINE';
                if (drawing.type === 'long') title = 'LONG POSITION';
                if (drawing.type === 'short') title = 'SHORT POSITION';
                if (drawing.type === 'rectangle') title = 'RECTANGLE ZONE';

                return (
                  <div
                    key={drawing.id}
                    onClick={() => setSelectedDrawingId(drawing.id)}
                    style={{
                      border: `1px solid ${isSelected ? 'var(--blue)' : borderCol}`,
                      borderRadius: '6px',
                      padding: '10px',
                      cursor: 'pointer',
                      background: isSelected
                        ? (isLight ? 'rgba(33, 150, 243, 0.05)' : 'rgba(33, 150, 243, 0.1)')
                        : 'transparent',
                      transition: 'border-color 0.2s ease',
                      boxSizing: 'border-box'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontWeight: 'bold', fontSize: '11px', color: isSelected ? 'var(--blue)' : textCol }}>
                        {title}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteDrawing(drawing.id);
                          if (isSelected) setSelectedDrawingId(null);
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#ef5350',
                          cursor: 'pointer',
                          padding: '2px',
                          fontSize: '12px'
                        }}
                        title="Delete drawing"
                      >
                        <i className="fa-solid fa-trash-can"></i>
                      </button>
                    </div>

                    {/* Coordinates input form */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }} onClick={e => e.stopPropagation()}>
                      {drawing.type === 'horizontal' && (
                        <div>
                          <span style={{ fontSize: '10px', color: textMutedCol }}>Price</span>
                          <input
                            type="number"
                            step="0.05"
                            value={drawing.price}
                            onChange={(e) => handleDrawingChange(drawing.id, 'price', parseFloat(e.target.value) || 0)}
                            style={{
                              width: '100%',
                              backgroundColor: inputBg,
                              border: `1px solid ${inputBorder}`,
                              color: textCol,
                              padding: '4px',
                              borderRadius: '4px',
                              fontSize: '11px'
                            }}
                          />
                        </div>
                      )}

                      {drawing.type === 'vertical' && (
                        <div>
                          <span style={{ fontSize: '10px', color: textMutedCol }}>Time Coordinate</span>
                          <div style={{ fontSize: '11px', padding: '4px', background: inputBg, borderRadius: '4px', border: `1px solid ${inputBorder}`, fontFamily: 'monospace' }}>
                            {typeof drawing.time === 'number'
                              ? new Date(drawing.time * 1000).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
                              : String(drawing.time)}
                          </div>
                        </div>
                      )}

                      {(drawing.type === 'long' || drawing.type === 'short') && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                            <div>
                              <span style={{ fontSize: '10px', color: textMutedCol }}>Entry Price</span>
                              <input
                                type="number"
                                step="0.05"
                                value={drawing.price}
                                onChange={(e) => handleDrawingChange(drawing.id, 'price', parseFloat(e.target.value) || 0)}
                                style={{
                                  width: '100%',
                                  backgroundColor: inputBg,
                                  border: `1px solid ${inputBorder}`,
                                  color: textCol,
                                  padding: '4px',
                                  borderRadius: '4px',
                                  fontSize: '11px'
                                }}
                              />
                            </div>
                            <div>
                              <span style={{ fontSize: '10px', color: textMutedCol }}>Target Price</span>
                              <input
                                type="number"
                                step="0.05"
                                value={drawing.targetPrice}
                                onChange={(e) => handleDrawingChange(drawing.id, 'targetPrice', parseFloat(e.target.value) || 0)}
                                style={{
                                  width: '100%',
                                  backgroundColor: inputBg,
                                  border: `1px solid ${inputBorder}`,
                                  color: textCol,
                                  padding: '4px',
                                  borderRadius: '4px',
                                  fontSize: '11px'
                                }}
                              />
                            </div>
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                            <div>
                              <span style={{ fontSize: '10px', color: textMutedCol }}>Stop Loss</span>
                              <input
                                type="number"
                                step="0.05"
                                value={drawing.stopPrice}
                                onChange={(e) => handleDrawingChange(drawing.id, 'stopPrice', parseFloat(e.target.value) || 0)}
                                style={{
                                  width: '100%',
                                  backgroundColor: inputBg,
                                  border: `1px solid ${inputBorder}`,
                                  color: textCol,
                                  padding: '4px',
                                  borderRadius: '4px',
                                  fontSize: '11px'
                                }}
                              />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', fontSize: '9px', color: 'var(--blue)', fontWeight: 'bold' }}>
                              <div>Target: {drawing.price > 0 ? `${(((drawing.type === 'long' ? (drawing.targetPrice - drawing.price) : (drawing.price - drawing.targetPrice)) / drawing.price) * 100).toFixed(2)}%` : '—'}</div>
                              <div>Stop: {drawing.price > 0 ? `${(((drawing.type === 'long' ? (drawing.price - drawing.stopPrice) : (drawing.stopPrice - drawing.price)) / drawing.price) * 100).toFixed(2)}%` : '—'}</div>
                            </div>
                          </div>
                        </div>
                      )}

                      {drawing.type === 'rectangle' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                            <div>
                              <span style={{ fontSize: '10px', color: textMutedCol }}>Start Price</span>
                              <input
                                type="number"
                                step="0.05"
                                value={drawing.price}
                                onChange={(e) => handleDrawingChange(drawing.id, 'price', parseFloat(e.target.value) || 0)}
                                style={{
                                  width: '100%',
                                  backgroundColor: inputBg,
                                  border: `1px solid ${inputBorder}`,
                                  color: textCol,
                                  padding: '4px',
                                  borderRadius: '4px',
                                  fontSize: '11px'
                                }}
                              />
                            </div>
                            <div>
                              <span style={{ fontSize: '10px', color: textMutedCol }}>End Price</span>
                              <input
                                type="number"
                                step="0.05"
                                value={drawing.endPrice}
                                onChange={(e) => handleDrawingChange(drawing.id, 'endPrice', parseFloat(e.target.value) || 0)}
                                style={{
                                  width: '100%',
                                  backgroundColor: inputBg,
                                  border: `1px solid ${inputBorder}`,
                                  color: textCol,
                                  padding: '4px',
                                  borderRadius: '4px',
                                  fontSize: '11px'
                                }}
                              />
                            </div>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '9px', color: textMutedCol, fontFamily: 'monospace' }}>
                            <div>
                              Start: {typeof drawing.time === 'number'
                                ? new Date(drawing.time * 1000).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })
                                : String(drawing.time)}
                            </div>
                            <div>
                              End: {typeof drawing.endTime === 'number'
                                ? new Date(drawing.endTime * 1000).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })
                                : String(drawing.endTime)}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
