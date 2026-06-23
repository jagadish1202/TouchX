import { useState, useEffect } from 'react';

export default function DrawingSettingsModal({
  isOpen,
  onClose,
  drawing,
  onSave,
}) {
  const [fields, setFields] = useState({});

  useEffect(() => {
    if (drawing) {
      const formatPrice = (val) => {
        if (val === undefined || val === null) return '';
        const parsed = parseFloat(val);
        return isNaN(parsed) ? '' : parsed.toFixed(2);
      };

      setFields({
        price: formatPrice(drawing.price),
        endPrice: formatPrice(drawing.endPrice),
        targetPrice: formatPrice(drawing.targetPrice),
        stopPrice: formatPrice(drawing.stopPrice),
        text: drawing.text || '',
        color: drawing.color || '#2196F3',
        lineWidth: drawing.lineWidth || 2,
        fontSize: drawing.fontSize || 13,
        isLocked: drawing.isLocked || false,
      });
    }
  }, [drawing, isOpen]);

  if (!isOpen || !drawing) return null;

  const handleChange = (key, value) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveClick = () => {
    onSave(drawing.id, {
      ...drawing,
      ...fields,
      // Parse numeric fields back to float/int
      price: parseFloat(fields.price) || 0,
      endPrice: parseFloat(fields.endPrice) || 0,
      targetPrice: parseFloat(fields.targetPrice) || 0,
      stopPrice: parseFloat(fields.stopPrice) || 0,
      lineWidth: parseInt(fields.lineWidth) || 2,
      fontSize: parseInt(fields.fontSize) || 13,
    });
    onClose();
  };

  // Capitalize drawing type name
  const displayType = drawing.type.charAt(0).toUpperCase() + drawing.type.slice(1);

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        backdropFilter: 'blur(4px)',
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{
          width: '380px',
          background: 'rgba(15, 23, 42, 0.95)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '12px',
          boxShadow: '0 20px 25px -5px rgba(0,0,0,0.6), 0 10px 10px -5px rgba(0,0,0,0.6)',
          padding: '20px',
          color: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '600', color: '#ffffff' }}>
            {displayType} Tool Settings
          </h3>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              fontSize: '16px',
            }}
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        {/* Form Body */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '350px', overflowY: 'auto', paddingRight: '4px' }}>
          {/* Text Annotation field */}
          {drawing.type === 'text' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '500' }}>Annotation Text</label>
              <textarea
                value={fields.text || ''}
                onChange={(e) => handleChange('text', e.target.value)}
                style={{
                  background: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '6px',
                  padding: '8px',
                  color: '#ffffff',
                  fontSize: '12px',
                  outline: 'none',
                  minHeight: '60px',
                  resize: 'vertical',
                }}
              />
            </div>
          )}

          {/* Coordinate Fields */}
          {['horizontal', 'trend', 'rectangle', 'long', 'short'].includes(drawing.type) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '500' }}>
                {drawing.type === 'long' || drawing.type === 'short' ? 'Entry Price' : 'Price / Height'}
              </label>
              <input
                type="number"
                step="any"
                value={fields.price || 0}
                onChange={(e) => handleChange('price', e.target.value)}
                style={{
                  background: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '6px',
                  padding: '8px',
                  color: '#ffffff',
                  fontSize: '12px',
                  outline: 'none',
                }}
              />
            </div>
          )}

          {/* Trend & Rectangle Endpoint fields */}
          {['trend', 'rectangle'].includes(drawing.type) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '500' }}>End Price Coordinate</label>
              <input
                type="number"
                step="any"
                value={fields.endPrice || 0}
                onChange={(e) => handleChange('endPrice', e.target.value)}
                style={{
                  background: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '6px',
                  padding: '8px',
                  color: '#ffffff',
                  fontSize: '12px',
                  outline: 'none',
                }}
              />
            </div>
          )}

          {/* Long/Short Specific Fields */}
          {['long', 'short'].includes(drawing.type) && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '500' }}>Target Profit Level</label>
                <input
                  type="number"
                  step="any"
                  value={fields.targetPrice || 0}
                  onChange={(e) => handleChange('targetPrice', e.target.value)}
                  style={{
                    background: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '6px',
                    padding: '8px',
                    color: '#ffffff',
                    fontSize: '12px',
                    outline: 'none',
                  }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '500' }}>Stop Loss Level</label>
                <input
                  type="number"
                  step="any"
                  value={fields.stopPrice || 0}
                  onChange={(e) => handleChange('stopPrice', e.target.value)}
                  style={{
                    background: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '6px',
                    padding: '8px',
                    color: '#ffffff',
                    fontSize: '12px',
                    outline: 'none',
                  }}
                />
              </div>
            </>
          )}

          {/* Visual Style Settings */}
          <div style={{ display: 'flex', gap: '12px', marginTop: '4px' }}>
            {/* Color picker */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
              <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '500' }}>Color</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="color"
                  value={fields.color || '#2196F3'}
                  onChange={(e) => handleChange('color', e.target.value)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    width: '32px',
                    height: '32px',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                />
                <span style={{ fontSize: '11px', color: '#e2e8f0', fontFamily: 'monospace' }}>
                  {fields.color}
                </span>
              </div>
            </div>

            {/* Thickness / Font Size select */}
            {drawing.type !== 'text' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
                <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '500' }}>Line Width</label>
                <select
                  value={fields.lineWidth || 2}
                  onChange={(e) => handleChange('lineWidth', e.target.value)}
                  style={{
                    background: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '6px',
                    padding: '8px',
                    color: '#ffffff',
                    fontSize: '12px',
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <option value="1">1px (Thin)</option>
                  <option value="2">2px (Normal)</option>
                  <option value="3">3px (Medium)</option>
                  <option value="4">4px (Thick)</option>
                </select>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
                <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '500' }}>Font Size</label>
                <select
                  value={fields.fontSize || 13}
                  onChange={(e) => handleChange('fontSize', e.target.value)}
                  style={{
                    background: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '6px',
                    padding: '8px',
                    color: '#ffffff',
                    fontSize: '12px',
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <option value="10">10px</option>
                  <option value="12">12px</option>
                  <option value="13">13px</option>
                  <option value="14">14px</option>
                  <option value="16">16px</option>
                  <option value="18">18px</option>
                  <option value="20">20px</option>
                </select>
              </div>
            )}
          </div>

          {/* Lock Setting */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
            <input
              type="checkbox"
              id="lock-drawing-checkbox"
              checked={fields.isLocked || false}
              onChange={(e) => handleChange('isLocked', e.target.checked)}
              style={{
                width: '14px',
                height: '14px',
                accentColor: 'var(--blue)',
                cursor: 'pointer',
              }}
            />
            <label
              htmlFor="lock-drawing-checkbox"
              style={{ fontSize: '12px', color: '#e2e8f0', fontWeight: '500', cursor: 'pointer', userSelect: 'none' }}
            >
              Lock drawing item (blocks dragging)
            </label>
          </div>
        </div>

        {/* Footer Actions */}
        <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              background: '#334155',
              border: 'none',
              borderRadius: '6px',
              padding: '10px',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: '500',
              cursor: 'pointer',
              transition: 'background 0.15s ease',
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#475569'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#334155'}
          >
            Cancel
          </button>
          <button
            onClick={handleSaveClick}
            style={{
              flex: 1,
              background: 'var(--blue)',
              border: 'none',
              borderRadius: '6px',
              padding: '10px',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: '500',
              cursor: 'pointer',
              transition: 'background 0.15s ease',
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1e88e5'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--blue)'}
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
