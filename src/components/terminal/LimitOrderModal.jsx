import React, { useState, useEffect } from 'react';

const inputStyle = {
  backgroundColor: 'transparent',
  border: 'none',
  borderBottom: '1.5px solid var(--border)',
  borderRadius: 0,
  color: 'var(--text)',
  fontSize: '14px',
  fontWeight: '600',
  outline: 'none',
  width: '100%',
  padding: '4px 2px',
  transition: 'border-bottom-color 0.15s ease',
};

function TabGroup({ options, value, onChange, accentColor }) {
  return (
    <div style={{ display: 'flex', gap: '2px', background: 'var(--bg)', borderRadius: '6px', padding: '2px', border: '1px solid var(--border)', flexWrap: 'wrap' }}>
      {options.map(opt => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          style={{
            flex: '1 1 auto',
            padding: '3px 6px',
            fontSize: '11px',
            fontWeight: value === opt ? '700' : '400',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            background: value === opt ? (accentColor || 'var(--blue)') : 'transparent',
            color: value === opt ? '#fff' : 'var(--text-muted)',
            transition: 'all 0.15s ease',
            whiteSpace: 'nowrap',
          }}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

function LimitOrderModal({
  strike = '',
  symbol = '',
  expiry = '',
  ltp = 0,
  side = 'BUY',
  defaultQty = 1,
  align = 'left',       // 'left' | 'right' — only used in anchored mode
  centered = false,     // true → centred full-screen overlay; false → anchored below button
  onClose = () => { },
  onConfirm = () => { },
}) {
  const currentLtp = parseFloat(ltp) || 0;

  const [product, setProduct] = useState('Intraday');
  const [tradeSide, setTradeSide] = useState(side);
  const [orderSubType, setOrderSubType] = useState('Limit');
  const [qty, setQty] = useState(String(defaultQty));
  const [price, setPrice] = useState(currentLtp > 0 ? String(currentLtp.toFixed(2)) : '');

  useEffect(() => {
    if (currentLtp > 0 && !price) {
      setPrice(String(currentLtp.toFixed(2)));
    }
  }, [currentLtp]);

  const instrumentLabel = strike
    ? `${symbol}-${expiry}-${strike}`.toUpperCase().replace(/\s+/g, '-')
    : symbol;

  const isBuy = tradeSide === 'BUY';
  const accentColor = isBuy ? 'var(--blue)' : 'var(--red)';

  const handleSubmit = (e) => {
    e.preventDefault();
    const parsedQty = parseInt(qty, 10) || 1;
    const parsedPrice = parseFloat(price) || currentLtp;
    onConfirm(tradeSide, orderSubType, parsedQty, parsedPrice);
  };

  const showPriceInput = orderSubType === 'Limit' || orderSubType === 'SL-L';

  /* ─── Shared card content ─── */
  const cardContent = (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        width: centered ? '340px' : '290px',
        backgroundColor: 'var(--bg-panel)',
        border: `1.5px solid ${isBuy ? '#1565c0' : '#c62828'}`,
        borderRadius: '12px',
        boxShadow: centered
          ? '0 24px 60px rgba(0,0,0,0.65)'
          : 'var(--shadow)',
        overflow: 'hidden',
        /* centered mode: nothing extra; anchored mode: absolute positioning */
        ...(centered ? {} : {
          position: 'absolute',
          top: 'calc(100% + 8px)',
          left: align === 'left' ? 0 : 'auto',
          right: align === 'right' ? 0 : 'auto',
          zIndex: 1060,
        }),
      }}
    >
      {/* Header */}
      <div style={{
        padding: centered ? '12px 16px' : '8px 12px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid var(--border)',
        background: `linear-gradient(135deg, ${isBuy ? 'rgba(21,101,192,0.14)' : 'rgba(198,40,40,0.14)'}, transparent)`,
      }}>
        <div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>
            {isBuy ? '▲ BUY' : '▼ SELL'}
          </div>
          <div style={{ fontSize: centered ? '13px' : '12px', fontWeight: '700', color: 'var(--text)', letterSpacing: '0.02em' }}>
            {instrumentLabel}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>LTP</div>
            <div style={{ fontSize: '14px', fontWeight: '700', color: 'var(--green)' }}>
              {currentLtp > 0 ? `₹${currentLtp.toFixed(2)}` : '—'}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '2px', display: 'flex', alignItems: 'center', borderRadius: '4px' }}
          >
            <i className="fa-solid fa-xmark" style={{ fontSize: '15px' }} />
          </button>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} style={{ padding: centered ? '14px 16px' : '10px 12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>

        {/* Product */}
        <div>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Product</div>
          <TabGroup options={['Margin', 'Intraday']} value={product} onChange={setProduct} accentColor="var(--blue)" />
        </div>

        {/* Side */}
        <div>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Side</div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button type="button" onClick={() => setTradeSide('BUY')} style={{ flex: 1, padding: '6px', fontSize: '12px', fontWeight: '700', border: 'none', borderRadius: '6px', cursor: 'pointer', background: tradeSide === 'BUY' ? '#1565c0' : 'var(--bg-soft)', color: tradeSide === 'BUY' ? '#fff' : 'var(--text-muted)', transition: 'all 0.15s ease' }}>BUY</button>
            <button type="button" onClick={() => setTradeSide('SELL')} style={{ flex: 1, padding: '6px', fontSize: '12px', fontWeight: '700', border: 'none', borderRadius: '6px', cursor: 'pointer', background: tradeSide === 'SELL' ? '#c62828' : 'var(--bg-soft)', color: tradeSide === 'SELL' ? '#fff' : 'var(--text-muted)', transition: 'all 0.15s ease' }}>SELL</button>
          </div>
        </div>

        {/* Order Type */}
        <div>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Order Type</div>
          <TabGroup options={['Limit', 'Market Protection', 'SL-L', 'SL-M']} value={orderSubType} onChange={setOrderSubType} accentColor={accentColor} />
        </div>

        {/* Qty & Price */}
        <div style={{ display: 'grid', gridTemplateColumns: showPriceInput ? '1fr 1fr' : '1fr', gap: '12px' }}>
          {/* Qty */}
          <div>
            <label style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '4px' }}>
              Qty <span style={{ color: 'var(--text-muted)', fontSize: '9px' }}>(Lot: 1)</span>
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <button type="button" onClick={() => setQty(v => String(Math.max(1, (parseInt(v, 10) || 1) - 1)))} style={{ width: '24px', height: '24px', border: '1px solid var(--border)', borderRadius: '4px', background: 'var(--bg-soft)', color: 'var(--text)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: '14px' }}>−</button>
              <input type="number" min="1" step="1" value={qty} onChange={(e) => setQty(e.target.value)} style={{ ...inputStyle, textAlign: 'center' }} onFocus={(e) => (e.target.style.borderBottomColor = 'var(--green)')} onBlur={(e) => (e.target.style.borderBottomColor = 'var(--border)')} required />
              <button type="button" onClick={() => setQty(v => String((parseInt(v, 10) || 1) + 1))} style={{ width: '24px', height: '24px', border: '1px solid var(--border)', borderRadius: '4px', background: 'var(--bg-soft)', color: 'var(--text)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: '14px' }}>+</button>
            </div>
          </div>

          {/* Price */}
          {showPriceInput && (
            <div>
              <label style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '4px' }}>
                Price <span style={{ color: 'var(--text-muted)', fontSize: '9px' }}>(Tick: 0.05)</span>
              </label>
              <input type="number" min="0" step="0.05" value={price} onChange={(e) => setPrice(e.target.value)} style={{ ...inputStyle, textAlign: 'right' }} onFocus={(e) => (e.target.style.borderBottomColor = 'var(--green)')} onBlur={(e) => (e.target.style.borderBottomColor = 'var(--border)')} required={showPriceInput} />
            </div>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          style={{
            width: '100%',
            padding: centered ? '10px' : '8px',
            fontSize: centered ? '14px' : '13px',
            fontWeight: '700',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            background: isBuy
              ? 'linear-gradient(135deg, #1565c0, #1976d2)'
              : 'linear-gradient(135deg, #c62828, #e53935)',
            color: '#fff',
            boxShadow: isBuy
              ? '0 4px 14px rgba(21,101,192,0.35)'
              : '0 4px 14px rgba(198,40,40,0.35)',
            letterSpacing: '0.03em',
            transition: 'all 0.2s ease',
          }}
        >
          {tradeSide === 'BUY' ? '▲ Place Buy Order' : '▼ Place Sell Order'}
        </button>

        {/* Disclaimer */}
        <div style={{
          fontSize: '10px',
          color: 'var(--text-muted)',
          background: 'rgba(255,193,7,0.08)',
          border: '1px solid rgba(255,193,7,0.25)',
          borderRadius: '6px',
          padding: '6px 8px',
          lineHeight: 1.5,
        }}>
          ⚠ When a limit order is pending, Positions won't auto-update after execution. Click the{' '}
          <strong style={{ color: 'var(--text)' }}>refresh</strong> button near the Funds tab to update.
        </div>
      </form>
    </div>
  );

  /* ─── Centered mode: dimmed full-screen overlay ─── */
  if (centered) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 2000,
          background: 'rgba(0,0,0,0.72)',
          backdropFilter: 'blur(3px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: 'fadeIn 0.15s ease',
        }}
        onClick={onClose}
      >
        {/* Prevent click-through to backdrop */}
        <div onClick={(e) => e.stopPropagation()}>
          {cardContent}
        </div>
      </div>
    );
  }

  /* ─── Anchored mode: transparent backdrop + absolute card ─── */
  return (
    <>
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 1055, background: 'transparent' }}
        onClick={onClose}
      />
      {cardContent}
    </>
  );
}

export default React.memo(LimitOrderModal);
