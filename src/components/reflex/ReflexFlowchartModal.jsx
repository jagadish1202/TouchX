import React, { useState } from 'react';
import CopyFlowSvg from './CopyFlowSvg';

export default function ReflexFlowchartModal({ isOpen, onClose }) {
  const [multiplier, setMultiplier] = useState(() => localStorage.getItem('multiplier_value') || '1x');

  if (!isOpen) return null;

  const handleMultiplierChange = (e) => {
    const val = e.target.value;
    setMultiplier(val);
    localStorage.setItem('multiplier_value', val);
  };

  return (
    <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(7, 9, 14, 0.7)', backdropFilter: 'blur(8px)' }}>
      <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '460px' }}>
        <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '20px', backgroundColor: 'var(--bg-white)', border: '1px solid var(--border)' }}>
          <div className="modal-header border-bottom-0 px-4 pt-3 pb-0 d-flex justify-content-between align-items-center">
            <h5 className="modal-title fw-bold text-dark fs-5" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              TouchX Strategy Roadmap
            </h5>
            <button 
              type="button" 
              className="btn border-0 p-0 text-secondary d-flex align-items-center justify-content-center" 
              onClick={onClose} 
              aria-label="Close"
              style={{ 
                fontSize: '1.25rem', 
                outline: 'none', 
                boxShadow: 'none',
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: 'rgba(var(--text-dark-rgb, 0,0,0), 0.05)',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'var(--primary)';
                e.currentTarget.style.backgroundColor = 'rgba(var(--primary-rgb, 0, 128, 128), 0.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'var(--text-medium)';
                e.currentTarget.style.backgroundColor = 'rgba(var(--text-dark-rgb, 0,0,0), 0.05)';
              }}
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div className="modal-body px-4 py-2 d-flex justify-content-center align-items-center">
            <div className="p-3 rounded-4 shadow-sm border w-100 d-flex justify-content-center" style={{ backgroundColor: 'var(--bg-white)', borderColor: 'var(--border)' }}>
              <CopyFlowSvg 
                multiplier={multiplier} 
                onMultiplierChange={handleMultiplierChange} 
                idPrefix="modal" 
                style={{ maxHeight: '55vh', width: '100%', height: 'auto', maxWidth: '340px' }}
              />
            </div>
          </div>
          <div className="modal-footer border-top-0 px-4 pb-3 pt-0">
            <button type="button" className="btn btn-teal px-4 w-100" onClick={onClose} style={{ borderRadius: '10px' }}>
              Close Roadmap
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
