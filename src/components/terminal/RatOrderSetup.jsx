import React, { useState, useEffect } from 'react';

function RatOrderSetup({
  strike = '',
  ltp = 0,
  qty = 30,
  lotSize = 1,
  riskReward = 2,
  lossPercentage = 1,
  funds = {},
  onClose = () => { },
  onConfirm = () => { },
  align = 'left',
  triggerToast = () => { }
}) {
  const currentLtp = parseFloat(ltp) || 0;

  // Derive available capital from funds
  const hasFundsLoaded = funds && !funds._initial && (funds.available !== undefined || funds.cash !== undefined);
  const capitalAmount = hasFundsLoaded
    ? Number(funds?.available ?? funds?.cash ?? 0)
    : 100000;
  const riskValueINR = Math.round((capitalAmount * lossPercentage) / 100);

  // Initialize states
  const [ratOrderQty, setRatOrderQty] = useState('');
  const [ratOrderTarget, setRatOrderTarget] = useState('');
  const [ratOrderLimit, setRatOrderLimit] = useState('');
  const [ratOrderSLLimit, setRatOrderSLLimit] = useState('');
  const [ratOrderSL, setRatOrderSL] = useState('');
  const [ratOrderSLTrigger, setRatOrderSLTrigger] = useState('');
  const [activeField, setActiveField] = useState('limit');

  const handleLimitChange = (val) => {
    setRatOrderLimit(val);
    setActiveField('limit');
    setRatOrderSLLimit('');
    setRatOrderSLTrigger('');
  };

  const handleSLLimitChange = (val) => {
    setRatOrderSLLimit(val);
    setActiveField('sl_limit');
    setRatOrderLimit('');
  };

  // Automatically calculate Qty and Target when entryPrice or Stop Loss changes
  useEffect(() => {
    const entryPrice = parseFloat(ratOrderLimit) || parseFloat(ratOrderSLLimit) || 0;
    const slVal = parseFloat(ratOrderSL) || 0;
    const currentLotSize = parseInt(lotSize) || 1;

    if (entryPrice > 0 && slVal > 0 && entryPrice > slVal) {
      // 1. Calculate Stop Loss Points Offset
      const slPoint = entryPrice - slVal;

      // 2. Calculate Quantity (Risk Amount / SL Point, rounded down to Lot Size)
      const qtyRaw = riskValueINR / slPoint;
      const calculatedQty = Math.floor(qtyRaw / currentLotSize) * currentLotSize;
      setRatOrderQty(calculatedQty > 0 ? calculatedQty : 0);

      // 3. Calculate Target Price (Entry Price + SL Point * R:R ratio)
      const targetPoint = slPoint * riskReward;
      const targetPrice = entryPrice + targetPoint;
      setRatOrderTarget(parseFloat(targetPrice.toFixed(2)));
    } else {
      setRatOrderQty('');
      setRatOrderTarget('');
    }
  }, [ratOrderLimit, ratOrderSLLimit, ratOrderSL, currentLtp, riskValueINR, riskReward, lotSize]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!ratOrderLimit && !ratOrderSLLimit) {
      triggerToast('Please enter either Limit (Entry Price) or SL Limit.', 'error');
      return;
    }
    if (activeField === 'sl_limit') {
      const slLimitVal = parseFloat(ratOrderSLLimit) || 0;
      const slTriggerVal = parseFloat(ratOrderSLTrigger) || 0;
      if (slTriggerVal >= slLimitVal) {
        triggerToast('SL Trigger must be lesser than the SL Limit.', 'error');
        return;
      }
      const diff = parseFloat((slLimitVal - slTriggerVal).toFixed(2));
      if (diff > 0.05) {
        triggerToast('The difference between SL Limit and SL Trigger must be maximum 0.05.', 'error');
        return;
      }
    }
    const finalQty = parseInt(ratOrderQty) || 0;
    if (finalQty <= 0) {
      triggerToast('Calculated quantity is 0 or invalid. Please check your Stop Loss price and Capital.', 'error');
      return;
    }
    onConfirm({
      qty: finalQty,
      limit: parseFloat(ratOrderLimit) || 0,
      sl: parseFloat(ratOrderSL) || 0,
      slTrigger: parseFloat(ratOrderSLTrigger) || 0,
      slLimit: parseFloat(ratOrderSLLimit) || 0,
      target: parseFloat(ratOrderTarget) || 0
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
          width: '270px',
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

          {/* Row 1: Quantity and Target */}
          <div className="row g-2 mb-2">
            <div className="col-6">
              <label className="mb-0.5 d-block fw-semibold" style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                Quantity (Qty)
              </label>
              <input
                type="text"
                className="fw-bold text-center form-control"
                style={{
                  backgroundColor: 'var(--bg-soft)',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  color: 'var(--text)',
                  height: '36px',
                  fontSize: '13px',
                  outline: 'none',
                  width: '100%',
                  cursor: 'not-allowed',
                  filter: 'blur(0.4px)',
                  opacity: 0.8,
                  transition: 'filter 0.25s ease, opacity 0.25s ease'
                }}
                value={ratOrderQty !== '' ? `${ratOrderQty} (${ratOrderQty / lotSize} Lots)` : '-'}
                readOnly
              />
            </div>
            <div className="col-6">
              <label className="mb-0.5 d-block fw-semibold" style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                Target Price
              </label>
              <input
                type="text"
                className="fw-bold text-center form-control"
                style={{
                  backgroundColor: 'var(--bg-soft)',
                  border: '1px solid #2e7d32',
                  borderRadius: '6px',
                  color: 'var(--green)',
                  height: '36px',
                  fontSize: '13px',
                  outline: 'none',
                  width: '100%',
                  cursor: 'not-allowed',
                  filter: 'blur(0.4px)',
                  opacity: 0.8,
                  transition: 'filter 0.25s ease, opacity 0.25s ease'
                }}
                value={ratOrderTarget !== '' ? `₹${ratOrderTarget}` : '-'}
                readOnly
              />
            </div>
          </div>

          {/* Row 2: Limit and SL Limit */}
          <div className="row g-2 mb-2">
            <div className="col-6" style={{
              opacity: activeField === 'sl_limit' ? 0.6 : 1,
              transition: 'all 0.25s ease'
            }}>
              <label className="mb-0.5 d-block fw-semibold" style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                Limit (Entry Price)
              </label>
              <input
                type="number"
                step="0.05"
                className="fw-bold text-center form-control"
                style={{
                  backgroundColor: activeField === 'sl_limit' ? 'var(--bg-soft)' : 'transparent',
                  border: 'none',
                  borderBottom: '1.5px solid var(--border)',
                  borderRadius: '0px',
                  color: 'var(--text)',
                  height: '36px',
                  fontSize: '13px',
                  outline: 'none',
                  width: '100%',
                  filter: activeField === 'sl_limit' ? 'blur(0.4px)' : 'none',
                  opacity: activeField === 'sl_limit' ? 0.8 : 1,
                  transition: 'filter 0.25s ease, opacity 0.25s ease'
                }}
                value={ratOrderLimit}
                onChange={(e) => handleLimitChange(e.target.value)}
                onFocus={() => {
                  if (activeField !== 'limit') {
                    handleLimitChange(ratOrderLimit || '');
                  }
                }}
                readOnly={activeField === 'sl_limit'}
                required={activeField === 'limit'}
              />
            </div>
            <div className="col-6" style={{
              opacity: activeField === 'limit' ? 0.6 : 1,
              transition: 'all 0.25s ease'
            }}>
              <label className="mb-0.5 d-block fw-semibold" style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                SL Limit
              </label>
              <input
                type="number"
                step="0.05"
                className="fw-bold text-center form-control"
                style={{
                  backgroundColor: activeField === 'limit' ? 'var(--bg-soft)' : 'transparent',
                  border: 'none',
                  borderBottom: '1.5px solid var(--border)',
                  borderRadius: '0px',
                  color: 'var(--text)',
                  height: '36px',
                  fontSize: '13px',
                  outline: 'none',
                  width: '100%',
                  filter: activeField === 'limit' ? 'blur(0.4px)' : 'none',
                  opacity: activeField === 'limit' ? 0.8 : 1,
                  transition: 'filter 0.25s ease, opacity 0.25s ease'
                }}
                value={ratOrderSLLimit}
                onChange={(e) => handleSLLimitChange(e.target.value)}
                onFocus={() => {
                  if (activeField !== 'sl_limit') {
                    handleSLLimitChange(ratOrderSLLimit || '');
                  }
                }}
                readOnly={activeField === 'limit'}
                required={activeField === 'sl_limit'}
              />
            </div>
          </div>

          {/* Row 3: Stop Loss and Stop Loss Trigger */}
          <div className="row g-2 mb-3">
            <div className="col-6">
              <label className="mb-0.5 d-block fw-semibold" style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                Stop Loss (SL)
              </label>
              <input
                type="number"
                step="0.05"
                className="fw-bold text-center form-control"
                style={{
                  backgroundColor: 'transparent',
                  border: 'none',
                  borderBottom: '1.5px solid var(--border)',
                  borderRadius: '0px',
                  color: 'var(--text)',
                  height: '36px',
                  fontSize: '13px',
                  outline: 'none',
                  width: '100%'
                }}
                value={ratOrderSL}
                onChange={(e) => setRatOrderSL(e.target.value)}
                required
              />
            </div>
            <div className="col-6" style={{
              opacity: activeField === 'limit' ? 0.6 : 1,
              transition: 'all 0.25s ease'
            }}>
              <label className="mb-0.5 d-block fw-semibold" style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                SL Trigger
              </label>
              <input
                type="number"
                step="0.05"
                className="fw-bold text-center form-control"
                style={{
                  backgroundColor: activeField === 'limit' ? 'var(--bg-soft)' : 'transparent',
                  border: 'none',
                  borderBottom: '1.5px solid var(--border)',
                  borderRadius: '0px',
                  color: 'var(--text)',
                  height: '36px',
                  fontSize: '13px',
                  outline: 'none',
                  width: '100%',
                  filter: activeField === 'limit' ? 'blur(0.4px)' : 'none',
                  opacity: activeField === 'limit' ? 0.8 : 1,
                  transition: 'filter 0.25s ease, opacity 0.25s ease'
                }}
                value={ratOrderSLTrigger}
                onChange={(e) => {
                  setRatOrderSLTrigger(e.target.value);
                  setActiveField('sl_limit');
                  setRatOrderLimit('');
                }}
                onFocus={() => {
                  if (activeField !== 'sl_limit') {
                    handleSLLimitChange(ratOrderSLLimit || '');
                  }
                }}
                readOnly={activeField === 'limit'}
                required={activeField === 'sl_limit'}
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
