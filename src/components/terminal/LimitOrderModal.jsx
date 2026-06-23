import React, { useState, useEffect, useRef } from 'react';

export default function LimitOrderModal({
  isOpen,
  onClose,
  onConfirm,
  symbol,
  strikeName,
  expiry,
  ltp,
  defaultQty = 30,
  defaultPrice = '',
  lotSize = 1,
  defaultTransactionType = 'BUY',
  defaultOrderType = 'LIMIT',
  defaultEntryZone = '%',
  defaultProductType = 'MARGIN'
}) {
  const [qty, setQty] = useState(defaultQty);
  const [qtyMode, setQtyMode] = useState('QTY'); // 'LOT' or 'QTY'
  const [inputQty, setInputQty] = useState(String(defaultQty));
  const [price, setPrice] = useState(defaultPrice || '');
  const [triggerPrice, setTriggerPrice] = useState('');
  const [productType, setProductType] = useState(defaultProductType); // MARGIN or INTRADAY
  const [transactionType, setTransactionType] = useState(defaultTransactionType); // BUY or SELL
  const [modalOrderType, setModalOrderType] = useState(defaultOrderType); // LIMIT, ENTRY ZONE, SL-L
  const [modalEntryZone, setModalEntryZone] = useState(defaultEntryZone);
  const [isAmo, setIsAmo] = useState(false);
  const [keepOpen, setKeepOpen] = useState(false);

  const hasInitializedRef = useRef(false);

  // Sync state only when modal is opened
  useEffect(() => {
    if (isOpen) {
      if (!hasInitializedRef.current) {
        setQty(defaultQty);
        setPrice(defaultPrice || '');
        setTransactionType(defaultTransactionType);
        setModalEntryZone(defaultEntryZone || '%');
        setProductType(defaultProductType || 'MARGIN');

        let initialModalOrderType = 'LIMIT';
        if (defaultOrderType === 'SL' || defaultOrderType === 'SL-L') {
          initialModalOrderType = 'SL-L';
        } else if (defaultOrderType === 'ENTRY-ZONE' || defaultOrderType === 'ENTRY ZONE') {
          initialModalOrderType = 'ENTRY ZONE';
        }
        setModalOrderType(initialModalOrderType);

        if (initialModalOrderType === 'SL-L') {
          setTriggerPrice(ltp || '');
        } else {
          setTriggerPrice('');
        }

        const initialMode = lotSize > 1 ? 'LOT' : 'QTY';
        setQtyMode(initialMode);
        if (initialMode === 'LOT') {
          setInputQty(String(Math.max(1, Math.round(defaultQty / lotSize))));
        } else {
          setInputQty(String(defaultQty));
        }
        hasInitializedRef.current = true;
      }
    } else {
      hasInitializedRef.current = false;
    }
  }, [isOpen, defaultQty, defaultPrice, ltp, defaultTransactionType, defaultOrderType, defaultEntryZone, lotSize, defaultProductType]);

  if (!isOpen) return null;

  // Format title like: BUY: BANKNIFTY-30-JUN-26-54000-CE
  const formatModalTitle = () => {
    let formattedExpiry = expiry;
    if (expiry) {
      try {
        const parts = expiry.split('-');
        if (parts.length === 3) {
          let day = parts[0];
          let month = parts[1];
          let year = parts[2];
          if (day.length === 4) {
            // ISO format YYYY-MM-DD
            const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
            const monthIdx = parseInt(parts[1], 10) - 1;
            day = parts[2];
            month = months[monthIdx] || parts[1];
            year = parts[0].substring(2);
          }
          formattedExpiry = `${day}-${month.toUpperCase()}-${year}`;
        }
      } catch (e) {
        formattedExpiry = expiry.toUpperCase();
      }
    }
    const cleanStrike = strikeName ? (typeof strikeName === 'string' ? strikeName.replace(' ', '-') : String(strikeName)) : '';
    const cleanSymbol = symbol ? String(symbol) : '';
    return `${transactionType.toUpperCase()}: ${cleanSymbol.toUpperCase()}-${formattedExpiry.toUpperCase()}-${cleanStrike.toUpperCase()}`;
  };

  const handleQtyChange = (val) => {
    setInputQty(val);
    if (val === '') {
      setQty(0);
      return;
    }
    const parsed = parseInt(val);
    if (!isNaN(parsed)) {
      const cleanVal = Math.max(0, parsed);
      if (qtyMode === 'LOT') {
        setQty(cleanVal * lotSize);
      } else {
        setQty(cleanVal);
      }
    }
  };

  const handleQtyBlur = () => {
    let parsed = parseInt(inputQty);
    if (isNaN(parsed) || parsed <= 0) {
      parsed = 1;
    }
    if (qtyMode === 'LOT') {
      const finalQty = parsed * lotSize;
      setQty(finalQty);
      setInputQty(String(parsed));
    } else {
      const rounded = Math.max(lotSize, Math.round(parsed / lotSize) * lotSize);
      setQty(rounded);
      setInputQty(String(rounded));
    }
  };

  const handleQtyModeChange = (newMode) => {
    if (newMode === qtyMode) return;
    setQtyMode(newMode);
    if (newMode === 'LOT') {
      const lots = Math.max(1, Math.round(qty / lotSize));
      setInputQty(String(lots));
      setQty(lots * lotSize);
    } else {
      setInputQty(String(qty));
    }
  };

  const handleIncrementQty = () => {
    if (qtyMode === 'LOT') {
      const currentLots = Math.max(0, Math.round(qty / lotSize));
      const nextLots = currentLots + 1;
      setQty(nextLots * lotSize);
      setInputQty(String(nextLots));
    } else {
      const currentQty = qty;
      const nextQty = currentQty + lotSize;
      setQty(nextQty);
      setInputQty(String(nextQty));
    }
  };

  const handleDecrementQty = () => {
    if (qtyMode === 'LOT') {
      const currentLots = Math.max(0, Math.round(qty / lotSize));
      const nextLots = Math.max(1, currentLots - 1);
      setQty(nextLots * lotSize);
      setInputQty(String(nextLots));
    } else {
      const currentQty = qty;
      const nextQty = Math.max(lotSize, currentQty - lotSize);
      setQty(nextQty);
      setInputQty(String(nextQty));
    }
  };

  const handlePriceChange = (val) => {
    setPrice(val);
  };

  const handleTriggerPriceChange = (val) => {
    setTriggerPrice(val);
  };

  const handleIncrementPrice = () => {
    setPrice(prev => {
      const current = parseFloat(prev) || parseFloat(ltp) || 0;
      return parseFloat((current + 0.05).toFixed(2));
    });
  };

  const handleDecrementPrice = () => {
    setPrice(prev => {
      const current = parseFloat(prev) || parseFloat(ltp) || 0;
      return parseFloat(Math.max(0, current - 0.05).toFixed(2));
    });
  };

  const handleIncrementTriggerPrice = () => {
    setTriggerPrice(prev => {
      const current = parseFloat(prev) || parseFloat(ltp) || 0;
      return parseFloat((current + 0.05).toFixed(2));
    });
  };

  const handleDecrementTriggerPrice = () => {
    setTriggerPrice(prev => {
      const current = parseFloat(prev) || parseFloat(ltp) || 0;
      return parseFloat(Math.max(0, current - 0.05).toFixed(2));
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const resolvedOrderType = modalOrderType === 'SL-L' ? 'SL' : (modalOrderType === 'ENTRY ZONE' ? 'ENTRY-ZONE' : modalOrderType);
    const resolvedEntryZone = modalOrderType === 'ENTRY ZONE' ? modalEntryZone : null;

    if (resolvedOrderType === 'ENTRY-ZONE' && (!resolvedEntryZone || resolvedEntryZone === '%')) {
      alert('Please select a valid Entry Zone percentage.');
      return;
    }

    onConfirm({
      quantity: qty,
      price: parseFloat(price) || 0.0,
      triggerPrice: modalOrderType === 'SL-L' ? parseFloat(triggerPrice) || 0.0 : 0.0,
      transactionType,
      productType,
      orderType: resolvedOrderType,
      entryZone: resolvedEntryZone,
      isAmo,
      keepOpen
    });
  };

  return (
    <div className="limit-order-overlay" onClick={onClose}>
      <div
        className={`limit-order-modal-box ${transactionType === 'BUY' ? 'buy-mode' : 'sell-mode'}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="limit-order-header">
          <span className="limit-order-title">
            <span className={`limit-order-pulse-dot ${transactionType.toLowerCase()}`}></span>
            {formatModalTitle()}
          </span>
          <button type="button" onClick={onClose} className="limit-order-close" aria-label="Close">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="limit-order-body">
          {/* Overview Strip */}
          <div className="limit-order-overview">
            <div className="limit-order-overview-item">
              <span className="label">Last Traded Price</span>
              <span
                className="value"
                style={{
                  color: transactionType === 'BUY' ? 'var(--green)' : 'var(--red)',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  textDecorationStyle: 'dotted'
                }}
                onClick={() => {
                  if (ltp) {
                    const priceStr = parseFloat(ltp).toFixed(2);
                    setPrice(priceStr);
                    if (modalOrderType === 'SL-L') {
                      setTriggerPrice(priceStr);
                    }
                  }
                }}
                title="Click to copy to Price fields"
              >
                {ltp ? `₹${parseFloat(ltp).toFixed(2)}` : '—'}
              </span>
            </div>
            <div className="limit-order-overview-item">
              <span className="label">Qty</span>
              <span className="value">{lotSize}</span>
            </div>
            <div className="limit-order-overview-item">
              <span className="label">Selected Qty</span>
              <span className="value" style={{ color: 'var(--primary, var(--green))' }}>
                {qty} {lotSize > 1 ? `(${Math.round(qty / lotSize)} Lot${Math.round(qty / lotSize) > 1 ? 's' : ''})` : ''}
              </span>
            </div>
            <div className="limit-order-overview-item">
              <span className="label">Instrument</span>
              <span className="value" style={{ fontSize: '13.5px' }}>{symbol}</span>
            </div>
          </div>

          {/* Product and Transaction Type Row */}
          <div className="modal-form-row">
            {/* Product Mode Toggle */}
            <div className="segmented-control-wrapper">
              <span className="segmented-control-label">Product Mode</span>
              <div className="segmented-control">
                <button
                  type="button"
                  onClick={() => setProductType('MARGIN')}
                  className={`segment ${productType === 'MARGIN' ? 'active' : ''}`}
                >
                  MARGIN
                </button>
                <button
                  type="button"
                  onClick={() => setProductType('INTRADAY')}
                  className={`segment ${productType === 'INTRADAY' ? 'active' : ''}`}
                >
                  INTRADAY
                </button>
              </div>
            </div>
          </div>

          {/* Order Type Selector */}
          <div className="modal-form-row">
            <div className="segmented-control-wrapper">
              <span className="segmented-control-label">Order Type</span>
              <div className="segmented-control">
                {['LIMIT', 'ENTRY ZONE', 'SL-L'].map((typeOption) => (
                  <button
                    key={typeOption}
                    type="button"
                    onClick={() => setModalOrderType(typeOption)}
                    className={`segment ${modalOrderType === typeOption ? 'active' : ''}`}
                  >
                    {typeOption}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quantity and Price Inputs Row */}
          <div className="modal-form-row">
            {/* Quantity Input Group */}
            <div className="premium-input-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '18px' }}>
                <span className="premium-input-label" style={{ margin: 0 }}>
                  {qtyMode === 'LOT' ? `Lot Size: ${lotSize}` : 'Quantity'}
                </span>
                {lotSize > 1 && (
                  <select
                    value={qtyMode}
                    onChange={(e) => handleQtyModeChange(e.target.value)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--primary, var(--green))',
                      fontSize: '10px',
                      fontWeight: 'bold',
                      outline: 'none',
                      cursor: 'pointer',
                      textTransform: 'uppercase',
                      fontFamily: 'inherit',
                      padding: '0 4px'
                    }}
                  >
                    <option value="LOT" style={{ backgroundColor: 'var(--bg-panel, #151921)', color: 'var(--text, #fff)' }}>LOT</option>
                    <option value="QTY" style={{ backgroundColor: 'var(--bg-panel, #151921)', color: 'var(--text, #fff)' }}>QTY</option>
                  </select>
                )}
              </div>
              <div className="premium-input-box">
                <button type="button" onClick={handleDecrementQty} className="premium-stepper-btn" aria-label="Decrement quantity">
                  <i className="fa-solid fa-minus"></i>
                </button>
                <input
                  type="text"
                  value={inputQty}
                  onChange={(e) => handleQtyChange(e.target.value)}
                  onBlur={handleQtyBlur}
                  className="premium-stepper-input"
                  style={{ textAlign: 'center' }}
                />
                <button type="button" onClick={handleIncrementQty} className="premium-stepper-btn" aria-label="Increment quantity">
                  <i className="fa-solid fa-plus"></i>
                </button>
              </div>
              {lotSize > 1 && qty > 0 && (
                <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', marginTop: '4px' }}>
                  {qtyMode === 'LOT' ? `= ${qty} Shares` : `= ${Math.round(qty / lotSize)} Lot${Math.round(qty / lotSize) > 1 ? 's' : ''}`}
                </div>
              )}
            </div>

            {/* Required Investment Box (Side-by-side) */}
            <div className="premium-input-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '18px' }}>
                <span className="premium-input-label" style={{ margin: 0 }}>Req. Inv.</span>
              </div>
              <div className="premium-input-box" style={{ backgroundColor: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '10px', height: '42px', display: 'flex', alignItems: 'center', padding: '0 14px' }}>
                <span style={{ fontSize: '13.5px', color: 'var(--green)', fontWeight: 700 }}>
                  ₹{(qty * (parseFloat(price) || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Price Input Group (Visible for LIMIT, ENTRY ZONE and SL-L) */}
            {(modalOrderType === 'LIMIT' || modalOrderType === 'ENTRY ZONE' || modalOrderType === 'SL-L') && (
              <div className="premium-input-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '18px' }}>
                  <span className="premium-input-label" style={{ margin: 0 }}>Price (Tick: 0.05)</span>
                </div>
                <div className="premium-input-box">
                  <input
                    type="number"
                    step="0.05"
                    value={price}
                    onChange={(e) => handlePriceChange(e.target.value)}
                    className="premium-stepper-input"
                    required
                    style={{ textAlign: 'left', paddingLeft: '14px' }}
                  />
                  <div className="premium-vertical-steppers">
                    <button
                      type="button"
                      onClick={handleIncrementPrice}
                      className="premium-vertical-btn"
                      aria-label="Increase price"
                    >
                      <i className="fa-solid fa-chevron-up"></i>
                    </button>
                    <button
                      type="button"
                      onClick={handleDecrementPrice}
                      className="premium-vertical-btn"
                      aria-label="Decrease price"
                    >
                      <i className="fa-solid fa-chevron-down"></i>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Entry Zone Selection Group (Visible for ENTRY ZONE) */}
            {modalOrderType === 'ENTRY ZONE' && (
              <div className="premium-input-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '18px' }}>
                  <span className="premium-input-label" style={{ margin: 0 }}>Entry Zone</span>
                </div>
                <div className="premium-input-box" style={{ height: '42px', position: 'relative' }}>
                  <select
                    value={modalEntryZone}
                    onChange={(e) => setModalEntryZone(e.target.value)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text, #fff)',
                      fontSize: '13px',
                      fontWeight: 'bold',
                      outline: 'none',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      padding: '0 14px',
                      width: '100%',
                      height: '100%',
                      appearance: 'none',
                      WebkitAppearance: 'none'
                    }}
                    required
                  >
                    <option value="%" style={{ backgroundColor: 'var(--bg-panel, #151921)', color: 'var(--text, #fff)' }}>% (None)</option>
                    {Array.from({ length: 20 }).map((_, idx) => {
                      const numVal = (idx + 1) * 0.25;
                      const label = `${numVal.toFixed(2)}%`;
                      return (
                        <option key={numVal} value={label} style={{ backgroundColor: 'var(--bg-panel, #151921)', color: 'var(--text, #fff)' }}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                  <div style={{
                    position: 'absolute',
                    right: '14px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    pointerEvents: 'none',
                    color: 'var(--text-muted)'
                  }}>
                    <i className="fa-solid fa-chevron-down" style={{ fontSize: '12px' }}></i>
                  </div>
                </div>
              </div>
            )}

            {/* Trigger Price Group (Visible for SL-L) */}
            {modalOrderType === 'SL-L' && (
              <div className="premium-input-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '18px' }}>
                  <span className="premium-input-label" style={{ margin: 0 }}>Trigger Price</span>
                </div>
                <div className="premium-input-box">
                  <input
                    type="number"
                    step="0.05"
                    value={triggerPrice}
                    onChange={(e) => handleTriggerPriceChange(e.target.value)}
                    className="premium-stepper-input"
                    required
                    style={{ textAlign: 'left', paddingLeft: '14px' }}
                  />
                  <div className="premium-vertical-steppers">
                    <button
                      type="button"
                      onClick={handleIncrementTriggerPrice}
                      className="premium-vertical-btn"
                      aria-label="Increase trigger price"
                    >
                      <i className="fa-solid fa-chevron-up"></i>
                    </button>
                    <button
                      type="button"
                      onClick={handleDecrementTriggerPrice}
                      className="premium-vertical-btn"
                      aria-label="Decrease trigger price"
                    >
                      <i className="fa-solid fa-chevron-down"></i>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Checkbox Options */}
          <div className="checkbox-list-container">
            {/* <div
              onClick={() => setIsAmo(!isAmo)}
              className={`custom-checkbox-wrapper ${isAmo ? 'checked' : ''}`}
            >
              <div className="custom-checkbox-box">
                {isAmo && <i className="fa-solid fa-check"></i>}
              </div>
              <span className="custom-checkbox-text">After Market Order (AMO)</span>
            </div> */}

            <div
              onClick={() => setKeepOpen(!keepOpen)}
              className={`custom-checkbox-wrapper ${keepOpen ? 'checked' : ''}`}
            >
              <div className="custom-checkbox-box">
                {keepOpen && <i className="fa-solid fa-check"></i>}
              </div>
              <span className="custom-checkbox-text">Keep order window open after submission</span>
            </div>
          </div>

          {/* Disclaimer Alert */}
          <div className="premium-disclaimer-box">
            <i className="fa-solid fa-circle-info"></i>
            <span>
              When a limit order is pending, Positions won't auto-update after execution. Click the refresh button near the Funds tab to update.
            </span>
          </div>

          {/* Footer Actions */}
          <div className="premium-modal-footer">
            <button type="button" onClick={onClose} className="premium-footer-btn cancel">
              CANCEL
            </button>
            <button type="submit" className="premium-footer-btn submit">
              {transactionType === 'BUY' ? 'PLACE BUY ORDER' : 'PLACE SELL ORDER'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
