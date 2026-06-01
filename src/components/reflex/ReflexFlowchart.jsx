import React, { useState } from 'react';
import CopyFlowSvg from './CopyFlowSvg';

export default function ReflexFlowchart({ onOpenModal }) {
  const [multiplier, setMultiplier] = useState(() => {
    return localStorage.getItem('multiplier_value') || '1x';
  });

  const handleMultiplierChange = (e) => {
    const val = e.target.value;
    setMultiplier(val);
    localStorage.setItem('multiplier_value', val);
  };

  return (
    <div 
      className="card border-0 p-4 h-100" 
      style={{ 
        backgroundColor: 'var(--bg-white)', 
        borderRadius: '16px',
        boxShadow: '0 4px 15px rgba(0,0,0,0.02)',
        border: '1px solid var(--border)'
      }}
    >
      <div className="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-2">
        <h4 className="fw-bold mb-0 text-dark" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
          Reflex Pipeline Flow
        </h4>
        <div className="d-flex align-items-center gap-2">
          <label className="small text-muted fw-semibold mb-0" htmlFor="multiplier-select">Multiplier:</label>
          <select 
            id="multiplier-select"
            className="form-select py-1 px-3 border-secondary bg-white text-dark small"
            style={{ width: '90px', borderRadius: '8px', fontSize: '0.85rem' }}
            value={multiplier}
            onChange={handleMultiplierChange}
          >
            <option value="0.5x">0.5x</option>
            <option value="1x">1x</option>
            <option value="1.5x">1.5x</option>
            <option value="2x">2x</option>
            <option value="3x">3x</option>
            <option value="4x">4x</option>
            <option value="5x">5x</option>
          </select>
          <button 
            className="btn btn-outline-secondary btn-sm px-2.5 d-flex align-items-center justify-content-center"
            onClick={onOpenModal}
            title="Expand Fullscreen"
            style={{ borderRadius: '8px', height: '31px' }}
          >
            <i className="fa-solid fa-expand"></i>
          </button>
        </div>
      </div>

      {/* SVG Copy Trading Flowchart */}
      <div className="d-flex justify-content-center py-4 bg-light rounded-4 mb-4 position-relative" style={{ border: '1px dashed var(--border)' }}>
        {/* Active Multiplier Badge */}
        <span 
          className="text-secondary small d-inline-flex align-items-center gap-1.5 px-3 py-1.5 position-absolute"
          style={{ 
            border: '1.5px solid var(--border)', 
            borderRadius: '20px',
            backgroundColor: 'var(--bg-white)',
            top: '12px',
            left: '12px',
            zIndex: 2
          }}
        >
          Active Multiplier: <strong style={{ color: 'var(--primary)' }}>{multiplier}</strong>
        </span>

        <CopyFlowSvg multiplier={multiplier} idPrefix="main" />
      </div>
    </div>
  );
}
