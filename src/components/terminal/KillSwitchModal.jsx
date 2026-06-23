import React from 'react';
import { createPortal } from 'react-dom';

export default function KillSwitchModal({
  isOpen,
  onClose,
  onConfirm,
  theme = 'dark'
}) {
  if (!isOpen) return null;

  return createPortal(
    <div className={`terminal-view theme-${theme}`} style={{ display: 'contents' }}>
      <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0, 0, 0, 0.45)', zIndex: 1100000 }}>
        <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '380px' }}>
          <div className="modal-content" style={{ backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text)', boxShadow: '0 10px 25px rgba(0,0,0,0.5)' }}>
            <div className="modal-header border-bottom-0 pb-1 pt-3">
              <h5 className="modal-title fw-bold d-flex align-items-center gap-2" style={{ color: 'var(--red, #ef5350)', fontSize: '16px' }}>
                <i className="fa-solid fa-triangle-exclamation"></i>
                Kill Switch Confirmation
              </h5>
              <button
                type="button"
                className={`btn-close ${theme === 'light' ? '' : 'btn-close-white'}`}
                style={{ opacity: 0.8, transform: 'scale(0.8)' }}
                onClick={onClose}
              ></button>
            </div>
            <div className="modal-body py-2">
              <div
                className="p-3 mb-3"
                style={{
                  backgroundColor: 'rgba(239, 83, 80, 0.08)',
                  border: '1px solid rgba(239, 83, 80, 0.25)',
                  borderRadius: '6px',
                  color: 'var(--text)'
                }}
              >
                <div className="fw-bold mb-2" style={{ fontSize: '13.5px', color: 'var(--red, #ef5350)' }}>
                  Are you sure you want to proceed?
                </div>
                <p className="mb-0" style={{ fontSize: '12.5px', lineHeight: '1.5', opacity: 0.9 }}>
                  Activating the **KILL SWITCH** will instantly:
                  <ul className="mt-1.5 mb-2 pl-3" style={{ listStyleType: 'disc' }}>
                    <li>Cancel all pending orders.</li>
                    <li>Exit and close all active open positions.</li>
                  </ul>
                  <strong style={{ color: 'var(--red, #ef5350)' }}>
                    Crucial: Enabling this will completely disable trading for the rest of the day. You will not be able to place any new orders.
                  </strong>
                </p>
              </div>
            </div>
            <div className="modal-footer border-top-0 pt-1 pb-3 d-flex justify-content-end gap-2">
              <button
                type="button"
                className="btn btn-secondary btn-sm px-3 py-1.5"
                style={{
                  borderRadius: '6px',
                  backgroundColor: 'transparent',
                  border: '1px solid var(--border)',
                  color: 'var(--text)',
                  fontSize: '12.5px',
                  fontWeight: '600'
                }}
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm px-3 py-1.5 fw-bold"
                style={{
                  backgroundColor: 'var(--red, #ef5350)',
                  borderColor: 'var(--red, #ef5350)',
                  color: '#ffffff',
                  borderRadius: '6px',
                  fontSize: '12.5px'
                }}
                onClick={onConfirm}
              >
                Activate Kill Switch
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
