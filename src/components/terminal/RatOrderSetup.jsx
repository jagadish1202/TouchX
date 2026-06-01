import React, { useState, useEffect } from 'react';

function RatOrderSetup({ 
  strike = '', 
  ltp = 0, 
  onClose = () => {}, 
  onConfirm = () => {},
  align = 'left'
}) {
  const currentLtp = parseFloat(ltp) || 0;

  // Initialize states as empty so they start completely blank
  const [ratOrderLimit, setRatOrderLimit] = useState('');
  const [ratOrderSL, setRatOrderSL] = useState('');
  const [ratOrderSLTrigger, setRatOrderSLTrigger] = useState('');
  const [ratOrderSLLimit, setRatOrderSLLimit] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm({
      limit: parseFloat(ratOrderLimit) || 0,
      sl: parseFloat(ratOrderSL) || 0,
      slTrigger: parseFloat(ratOrderSLTrigger) || 0,
      slLimit: parseFloat(ratOrderSLLimit) || 0
    });
  };

  return (
    <>
      {/* Click outside to close */}
      <div 
        style={{ 
          position: 'fixed', 
          top: 0, 
          left: 0, 
          width: '100vw', 
          height: '100vh', 
          zIndex: 1050, 
          background: 'transparent' 
        }} 
        onClick={onClose} 
      />
      
      {/* Absolute positioned card anchored directly beneath the buy button */}
      <div 
        onClick={(e) => e.stopPropagation()} 
        style={{ 
          position: 'absolute', 
          top: 'calc(100% + 6px)', 
          left: align === 'left' ? '0px' : 'auto', 
          right: align === 'right' ? '0px' : 'auto',
          width: '260px', 
          zIndex: 1060, 
          backgroundColor: 'var(--bg-panel)', 
          border: '1.5px solid #2e7d32', 
          borderRadius: '8px', 
          boxShadow: 'var(--shadow)',
          boxSizing: 'border-box'
        }}
      >
        <div className="rat-modal-header" style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', background: 'linear-gradient(135deg, rgba(46, 125, 80, 0.08), rgba(46, 125, 80, 0.01))' }}>
          <h6 className="rat-modal-title mb-0 d-flex align-items-center gap-1.5" style={{ color: 'var(--text)', fontSize: '12px', fontWeight: 'bold', margin: 0 }}>
            <i className="fa-solid fa-shield-halved" style={{ color: '#2e7d32' }}></i>
            RAT ORDER CONFIRM
          </h6>
          <button className="rat-modal-close" onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}>
            <i className="fa-solid fa-xmark" style={{ fontSize: '13px' }}></i>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="rat-modal-body p-2.5">
          <div className="row g-2 mb-3">
            <div className="col-6">
              <label className="mb-1 d-block fw-semibold" style={{ color: 'var(--text-muted)', fontSize: '11.5px' }}>
                Limit (Entry Price)
              </label>
              <input
                type="number"
                step="0.05"
                className="fw-bold text-center"
                style={{ 
                  backgroundColor: 'transparent', 
                  border: 'none', 
                  borderBottom: '1.5px solid var(--border)', 
                  borderRadius: '0px', 
                  color: 'var(--text)', 
                  height: '36px', 
                  fontSize: '13.5px',
                  outline: 'none',
                  width: '100%',
                  transition: 'border-bottom-color 0.15s ease'
                }}
                onMouseEnter={(e) => e.target.style.borderBottomColor = 'var(--text)'}
                onMouseLeave={(e) => e.target.style.borderBottomColor = 'var(--border)'}
                onFocus={(e) => e.target.style.borderBottomColor = 'var(--green)'}
                onBlur={(e) => e.target.style.borderBottomColor = 'var(--border)'}
                value={ratOrderLimit}
                onChange={(e) => setRatOrderLimit(e.target.value)}
                required
              />
            </div>
            <div className="col-6">
              <label className="mb-1 d-block fw-semibold" style={{ color: 'var(--text-muted)', fontSize: '11.5px' }}>
                SL Limit
              </label>
              <input
                type="number"
                step="0.05"
                className="fw-bold text-center"
                style={{ 
                  backgroundColor: 'transparent', 
                  border: 'none', 
                  borderBottom: '1.5px solid var(--border)', 
                  borderRadius: '0px', 
                  color: 'var(--text)', 
                  height: '36px', 
                  fontSize: '13.5px',
                  outline: 'none',
                  width: '100%',
                  transition: 'border-bottom-color 0.15s ease'
                }}
                onMouseEnter={(e) => e.target.style.borderBottomColor = 'var(--text)'}
                onMouseLeave={(e) => e.target.style.borderBottomColor = 'var(--border)'}
                onFocus={(e) => e.target.style.borderBottomColor = 'var(--green)'}
                onBlur={(e) => e.target.style.borderBottomColor = 'var(--border)'}
                value={ratOrderSLLimit}
                onChange={(e) => setRatOrderSLLimit(e.target.value)}
                required
              />
            </div>
            <div className="col-6">
              <label className="mb-1 d-block fw-semibold" style={{ color: 'var(--text-muted)', fontSize: '11.5px' }}>
                SL
              </label>
              <input
                type="number"
                step="0.05"
                className="fw-bold text-center"
                style={{ 
                  backgroundColor: 'transparent', 
                  border: 'none', 
                  borderBottom: '1.5px solid var(--border)', 
                  borderRadius: '0px', 
                  color: 'var(--text)', 
                  height: '36px', 
                  fontSize: '13.5px',
                  outline: 'none',
                  width: '100%',
                  transition: 'border-bottom-color 0.15s ease'
                }}
                onMouseEnter={(e) => e.target.style.borderBottomColor = 'var(--text)'}
                onMouseLeave={(e) => e.target.style.borderBottomColor = 'var(--border)'}
                onFocus={(e) => e.target.style.borderBottomColor = 'var(--green)'}
                onBlur={(e) => e.target.style.borderBottomColor = 'var(--border)'}
                value={ratOrderSL}
                onChange={(e) => setRatOrderSL(e.target.value)}
                required
              />
            </div>
            <div className="col-6">
              <label className="mb-1 d-block fw-semibold" style={{ color: 'var(--text-muted)', fontSize: '11.5px' }}>
                SL Trigger
              </label>
              <input
                type="number"
                step="0.05"
                className="fw-bold text-center"
                style={{ 
                  backgroundColor: 'transparent', 
                  border: 'none', 
                  borderBottom: '1.5px solid var(--border)', 
                  borderRadius: '0px', 
                  color: 'var(--text)', 
                  height: '36px', 
                  fontSize: '13.5px',
                  outline: 'none',
                  width: '100%',
                  transition: 'border-bottom-color 0.15s ease'
                }}
                onMouseEnter={(e) => e.target.style.borderBottomColor = 'var(--text)'}
                onMouseLeave={(e) => e.target.style.borderBottomColor = 'var(--border)'}
                onFocus={(e) => e.target.style.borderBottomColor = 'var(--green)'}
                onBlur={(e) => e.target.style.borderBottomColor = 'var(--border)'}
                value={ratOrderSLTrigger}
                onChange={(e) => setRatOrderSLTrigger(e.target.value)}
                required
              />
            </div>
          </div>
          <button
            type="submit"
            className="btn w-100 fw-bold py-2 mt-2 d-flex align-items-center justify-content-center gap-2"
            style={{
              backgroundColor: '#2e7d32',
              borderColor: '#2e7d32',
              color: '#ffffff',
              borderRadius: '8px',
              fontSize: '14px',
              boxShadow: '0 4px 12px rgba(46, 125, 50, 0.25)',
              transition: 'all 0.25s ease',
              height: '38px'
            }}
          >
            <i className="fa-solid fa-cart-shopping"></i> Place RAT Protected Order
          </button>
        </form>
      </div>
    </>
  );
}

export default React.memo(RatOrderSetup);

