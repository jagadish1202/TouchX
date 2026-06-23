import React, { useState } from 'react';
import { createPortal } from 'react-dom';

export default function RrAssistantModal({
  position,
  slValue,
  onClose,
  onApply,
  theme = 'dark'
}) {
  const [selectedRr, setSelectedRr] = useState(2); // Default to 2 (1:2 ratio)

  if (!position || !slValue) return null;

  const entryPrice = parseFloat(position.avgPrice) || parseFloat(position.avg_price) || 0.0;
  const slVal = parseFloat(slValue) || 0.0;
  const slPoints = entryPrice > 0 && slVal > 0 ? Math.abs(entryPrice - slVal) : 0.0;
  const targetPoints = slPoints * parseFloat(selectedRr);

  let targetValue = 0.0;
  if (entryPrice > 0 && slVal > 0) {
    if (position.type === 'BUY') {
      targetValue = entryPrice + targetPoints;
    } else {
      targetValue = entryPrice - targetPoints;
    }
  }
  const formattedTarget = targetValue > 0 ? targetValue.toFixed(2) : '-';

  const handleSubmit = () => {
    const finalTarget = parseFloat(targetValue.toFixed(2));
    onApply(finalTarget);
  };

  const isDark = theme === 'dark' || theme === 'teal';
  const bgColor = isDark ? '#1E1E1E' : '#FFFFFF';
  const textColor = isDark ? '#FFFFFF' : '#0b4a4b';
  const themeClass = isDark ? 'dark-theme' : '';

  return createPortal(
    <div className={`terminal-view theme-${theme} ${themeClass}`} style={{ display: 'contents' }}>
      <style>{`
        .rr-modal-override .modal-content {
          background-color: ${bgColor} !important;
          color: ${textColor} !important;
          border: 1px solid ${isDark ? '#424242' : '#B2DFDB'} !important;
        }
        .rr-modal-override .modal-header,
        .rr-modal-override .modal-footer {
          border: none !important;
        }
        .rr-modal-override .modal-title {
          color: var(--text) !important;
        }
        .rr-modal-override .btn-close {
          color: ${textColor} !important;
        }
      `}</style>
      <div className="modal show d-block rr-modal-override" tabIndex="-1" style={{ backgroundColor: 'rgba(0, 0, 0, 0.55)', zIndex: 1100000 }}>
        <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '330px' }}>
          <div className="modal-content" style={{ borderRadius: '8px', boxShadow: '0 10px 25px rgba(0,0,0,0.5)' }}>

            {/* Modal Header */}
            <div className="modal-header d-flex justify-content-between align-items-center" style={{ border: 'none', padding: '8px 12px' }}>
              <h5 className="modal-title fw-bold d-flex align-items-center gap-1.5" style={{ fontSize: '13px', margin: 0 }}>
                <i className="fa-solid fa-calculator" style={{ marginRight: '6px' }}></i>
                Risk-Reward (R:R) Assistant
              </h5>
              <button
                type="button"
                className="btn-close"
                style={{ opacity: 0.8, transform: 'scale(0.8)', background: 'none', border: 'none', fontSize: '14px', cursor: 'pointer', padding: 0 }}
                onClick={onClose}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            {/* Modal Body */}
            <div className="modal-body" style={{ padding: '10px' }}>
              <div className="d-flex flex-column gap-2">
                {/* Position Info summary */}
                <div className="p-2 d-flex justify-content-between align-items-center" style={{ backgroundColor: 'var(--bg-soft)', borderRadius: '6px', fontSize: '11.5px', border: '1px solid var(--border)' }}>
                  <div>
                    <span className="fw-bold" style={{ color: position.type === 'BUY' ? 'var(--green, #0ca975)' : 'var(--red, #d66c6c)' }}>
                      {position.type}
                    </span>{' '}
                    <span className="fw-semibold">{position.symbol}</span>
                  </div>
                  <div style={{ color: 'var(--text-muted)' }}>
                    Qty: <span className="fw-semibold" style={{ color: 'var(--text)' }}>{position.qty}</span>
                  </div>
                </div>

                {/* Calculation Details Grid */}
                <div className="row g-1.5 text-center" style={{ fontSize: '11.5px' }}>
                  <div className="col-4">
                    <div className="p-1.5" style={{ backgroundColor: 'var(--bg-soft)', borderRadius: '6px', border: '1px solid var(--border)' }}>
                      <div style={{ color: 'var(--text-muted)', fontSize: '10px', marginBottom: '1px' }}>Avg Entry</div>
                      <div className="fw-bold" style={{ color: 'var(--text)' }}>₹{entryPrice.toFixed(2)}</div>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="p-1.5" style={{ backgroundColor: 'rgba(239, 83, 80, 0.06)', borderRadius: '6px', border: '1px solid rgba(239, 83, 80, 0.15)' }}>
                      <div style={{ color: 'var(--red, #d66c6c)', fontSize: '10px', marginBottom: '1px' }}>Stop Loss</div>
                      <div className="fw-bold" style={{ color: 'var(--text)' }}>₹{slVal.toFixed(2)}</div>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="p-1.5" style={{ backgroundColor: 'var(--bg-soft)', borderRadius: '6px', border: '1px solid var(--border)' }}>
                      <div style={{ color: 'var(--text-muted)', fontSize: '10px', marginBottom: '1px' }}>SL Points</div>
                      <div className="fw-bold" style={{ color: 'var(--text)' }}>{slPoints.toFixed(2)}</div>
                    </div>
                  </div>
                </div>

                {/* RR Dropdown Selector */}
                <div>
                  <label className="fw-semibold mb-1 d-block" style={{ color: 'var(--text)', fontSize: '11.5px' }}>
                    Select Risk-Reward Ratio (R:R)
                  </label>
                  <select
                    className="form-select fw-bold w-100"
                    style={{
                      fontSize: '12px',
                      backgroundColor: 'var(--bg-soft)',
                      border: '1px solid var(--border)',
                      color: 'var(--text)',
                      cursor: 'pointer',
                      height: '30px',
                      borderRadius: '6px',
                      padding: '2px 8px',
                      outline: 'none'
                    }}
                    value={selectedRr}
                    onChange={(e) => setSelectedRr(parseFloat(e.target.value))}
                  >
                    <option value="1">1 : 1</option>
                    <option value="2">1 : 2 (Recommended)</option>
                    <option value="3">1 : 3</option>
                  </select>
                </div>

                {/* Target Preview */}
                <div className="p-2 text-center" style={{ backgroundColor: 'rgba(0, 191, 165, 0.05)', borderRadius: '6px', border: '1px dashed rgba(0, 191, 165, 0.25)' }}>
                  <div className="mb-0.5" style={{ color: 'var(--primary, #2ab3b3)', fontSize: '10.5px', fontWeight: '600', letterSpacing: '0.3px', textTransform: 'uppercase' }}>
                    Calculated Target Price
                  </div>
                  <div className="fw-bold" style={{ fontSize: '16px', color: 'var(--text)' }}>
                    ₹{formattedTarget}
                  </div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '10px', marginTop: '1px' }}>
                    Target Offset: +{(slPoints * selectedRr).toFixed(2)} points
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="modal-footer d-flex justify-content-end gap-1.5" style={{ border: 'none', padding: '8px 12px' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm px-2.5 py-1"
                style={{
                  borderRadius: '6px',
                  backgroundColor: 'transparent',
                  border: '1px solid var(--border)',
                  color: 'var(--text)',
                  fontSize: '11.5px',
                  fontWeight: '600',
                  height: '28px'
                }}
                onClick={onClose}
              >
                Set SL Only
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm px-2.5 py-1 fw-bold"
                style={{
                  backgroundColor: 'var(--primary, #2ab3b3)',
                  borderColor: 'var(--primary, #2ab3b3)',
                  color: '#ffffff',
                  borderRadius: '6px',
                  fontSize: '11.5px',
                  height: '28px'
                }}
                onClick={handleSubmit}
              >
                Apply Target
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
