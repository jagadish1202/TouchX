import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

export default function MtmModal({
  isOpen,
  onClose,
  theme = 'dark',
  mtmTarget = '',
  mtmLoss = '',
  closeAllPositions = false,
  soundAlert = true,
  popupAlert = false,
  onSave,
  onClear
}) {
  const [tempTarget, setTempTarget] = useState(mtmTarget);
  const [tempLoss, setTempLoss] = useState(mtmLoss);
  const [tempCloseAll, setTempCloseAll] = useState(closeAllPositions);
  const [tempSoundAlert, setTempSoundAlert] = useState(soundAlert);
  const [tempPopupAlert, setTempPopupAlert] = useState(popupAlert);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTempTarget(mtmTarget);
      setTempLoss(mtmLoss);
      setTempCloseAll(closeAllPositions);
      setTempSoundAlert(soundAlert);
      setTempPopupAlert(popupAlert);
      setError('');
    }
  }, [isOpen, mtmTarget, mtmLoss, closeAllPositions, soundAlert, popupAlert]);

  const handleSave = () => {
    if (!tempCloseAll && !tempPopupAlert) {
      setError('Please select at least one option: "Close all my positions on breach" or "Show browser alert dialog".');
      return;
    }
    setError('');
    onSave(tempTarget, tempLoss, tempCloseAll, tempSoundAlert, tempPopupAlert);
  };

  if (!isOpen) return null;

  return createPortal(
    <div className={`terminal-view theme-${theme}`} style={{ display: 'contents' }}>
      <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0, 0, 0, 0.25)', zIndex: 1100000 }}>
        <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '360px' }}>
          <div className="modal-content" style={{ backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text)' }}>
            <div className="modal-header border-bottom-0 pb-1 pt-3">
              <h5 className="modal-title fw-bold" style={{ color: 'var(--text)', fontSize: '16px' }}>
                MTM Protection Setup
              </h5>
              <button type="button" className={`btn-close ${theme === 'light' ? '' : 'btn-close-white'}`} style={{ opacity: 0.8, transform: 'scale(0.8)' }} onClick={onClose}></button>
            </div>
            <div className="modal-body py-2">

              <div className="form-group mb-2">
                <label className="form-label fw-semibold mb-1" style={{ color: 'var(--text)', fontSize: '12.5px' }}>Set MTM Target (₹)</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: '13.5px', height: '32px' }}
                  value={tempTarget}
                  onChange={(e) => setTempTarget(e.target.value)}
                  placeholder="Enter the Target Value"
                />
              </div>
              
              <div className="form-group mb-2.5">
                <label className="form-label fw-semibold mb-1" style={{ color: 'var(--text)', fontSize: '12.5px' }}>Set MTM Loss (₹)</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: '13.5px', height: '32px' }}
                  value={tempLoss}
                  onChange={(e) => setTempLoss(e.target.value)}
                  placeholder="e.g. -2000 or 2000"
                />
                <span style={{ display: 'block', color: 'var(--text)', fontSize: '11.5px', marginTop: '4px', lineHeight: '1.3' }}>
                  Use negative value for loss limit (e.g. -2000), positive value for profit lock / trailing SL (e.g. 2000).
                </span>
              </div>
              
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '5px 0', marginBottom: '6px', marginTop: '5px' }}>
                <span style={{ color: 'var(--text)', fontSize: '12.5px', fontWeight: '600' }}>
                  Close all my positions on breach
                </span>
                <label className="touchx-toggle-switch">
                  <input
                    type="checkbox"
                    checked={tempCloseAll}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setTempCloseAll(checked);
                      if (checked) {
                        setTempPopupAlert(false);
                        setError('');
                      }
                    }}
                  />
                  <span className="touchx-toggle-slider"></span>
                </label>
              </div>

              {/* <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 0', marginBottom: '8px' }}>
                <span style={{ color: 'var(--text)', fontSize: '12.5px', fontWeight: '600' }}>
                  Play sound alert on breach
                </span>
                <label className="touchx-toggle-switch">
                  <input
                    type="checkbox"
                    checked={tempSoundAlert}
                    onChange={(e) => setTempSoundAlert(e.target.checked)}
                  />
                  <span className="touchx-toggle-slider"></span>
                </label>
              </div> */}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 0', marginBottom: '8px' }}>
                <span style={{ color: 'var(--text)', fontSize: '12.5px', fontWeight: '600' }}>
                  Show browser alert dialog
                </span>
                <label className="touchx-toggle-switch">
                  <input
                    type="checkbox"
                    checked={tempPopupAlert}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setTempPopupAlert(checked);
                      if (checked) {
                        setTempCloseAll(false);
                        setError('');
                      }
                    }}
                  />
                  <span className="touchx-toggle-slider"></span>
                </label>
              </div>
              {error && (
                <div style={{ color: '#ef4444', fontSize: '12.5px', marginTop: '8px', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                  </svg>
                  {error}
                </div>
              )}
            </div>
            <div className="modal-footer border-top-0 pt-1 pb-3 d-flex justify-content-between">
              <button
                type="button"
                className="btn btn-outline-danger btn-sm fw-bold px-2.5 py-1"
                style={{ borderRadius: '6px', fontSize: '12.5px' }}
                onClick={onClear}
              >
                Reset / Unlock
              </button>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm px-2.5 py-1"
                  style={{ borderRadius: '6px', backgroundColor: 'transparent', border: '1px solid var(--border)', color: 'var(--text)', fontSize: '12.5px' }}
                  onClick={onClose}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-success btn-sm px-3 py-1 fw-bold"
                  style={{ backgroundColor: 'var(--blue)', borderColor: 'var(--blue)', color: '#ffffff', borderRadius: '6px', fontSize: '12.5px' }}
                  onClick={handleSave}
                >
                  Set
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
