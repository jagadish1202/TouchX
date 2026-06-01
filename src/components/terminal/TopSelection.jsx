import React, { useState, useEffect } from 'react';
import { api } from '../../utils/api';

const LOCAL_LOT_SIZES = {
  NIFTY: 65,
  BANKNIFTY: 30,
  FINNIFTY: 60,
  MIDCPNIFTY: 120,
  SENSEX: 20,
  BANKEX: 30
};

const DEFAULT_EXCHANGES = ['NSE', 'BSE'];

const DEFAULT_SYMBOLS = {
  NSE: ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY'],
  BSE: ['SENSEX', 'BANKEX']
};

// A beautiful premium styled custom dropdown replacement for native select
function CustomDropdown({ value, options, onChange, placeholder = 'Select...' }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = React.useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, [isOpen]);

  const normalizedOptions = options.map(opt => {
    if (typeof opt === 'object' && opt !== null) {
      return opt;
    }
    return { value: String(opt), label: String(opt) };
  });

  const selectedOption = normalizedOptions.find(opt => opt.value === value);
  const displayLabel = selectedOption ? selectedOption.label : (value || placeholder);

  return (
    <div 
      ref={containerRef} 
      className="custom-dropdown-container" 
      style={{ 
        position: 'relative', 
        width: '100%',
        userSelect: 'none'
      }}
    >
      <div 
        className="custom-dropdown-trigger" 
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
          width: '100%',
          height: '24px',
          color: 'var(--text)',
          fontSize: '14px',
          fontWeight: 'normal',
          boxSizing: 'border-box'
        }}
      >
        <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
          {displayLabel}
        </span>
        <span style={{ fontSize: '9px', marginLeft: '6px', opacity: 0.6 }}>▼</span>
      </div>

      {isOpen && (
        <div 
          className="custom-dropdown-menu"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: '0',
            backgroundColor: 'var(--bg-panel)',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
            zIndex: 9999,
            maxHeight: '240px',
            overflowY: 'auto',
            minWidth: '100%',
            width: 'max-content',
            maxWidth: '220px',
            boxSizing: 'border-box',
            padding: '4px 0'
          }}
        >
          {normalizedOptions.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <div 
                key={opt.value}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`custom-dropdown-item ${isSelected ? 'selected' : ''}`}
                style={{
                  padding: '6px 12px',
                  cursor: 'pointer',
                  fontSize: '13px',
                  color: isSelected ? 'var(--green)' : 'var(--text)',
                  backgroundColor: isSelected ? 'var(--bg-soft)' : 'transparent',
                  textAlign: 'left',
                  transition: 'all 0.12s ease',
                  fontWeight: isSelected ? 'bold' : 'normal'
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) {
                    e.currentTarget.style.backgroundColor = 'var(--bg-soft)';
                    e.currentTarget.style.color = 'var(--text)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
              >
                {opt.label}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TopSelection({
  exchange = 'NSE',
  setExchange,
  symbol = 'NIFTY',
  setSymbol,
  expiry = '',
  setExpiry,
  qty = '65',
  setQty,
  segment = 'OPTIONS',
  setSegment,
  product = 'MARGIN',
  setProduct,
  orderType = 'ENTRY-PROTECT',
  setOrderType,
  riskProtect = '%',
  setRiskProtect,
  entryZone = '%',
  setEntryZone = () => {},
  activeBroker = null,
  expiries = []
}) {
  const exchangesList = DEFAULT_EXCHANGES;
  const symbolsList = DEFAULT_SYMBOLS[exchange?.toUpperCase().trim()] || DEFAULT_SYMBOLS['NSE'];

  // Dynamic lot size and quantity options fetched from Dhan scrip master via backend
  const [dynamicQtyOptions, setDynamicQtyOptions] = useState(null);
  const [dynamicLotSize, setDynamicLotSize] = useState(null);

  const [tempQty, setTempQty] = useState(qty);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  useEffect(() => {
    setTempQty(qty);
  }, [qty]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutsideClick = () => setDropdownOpen(false);
    const t = setTimeout(() => {
      document.addEventListener('click', handleOutsideClick);
    }, 10);
    return () => {
      clearTimeout(t);
      document.removeEventListener('click', handleOutsideClick);
    };
  }, [dropdownOpen]);


  useEffect(() => {
    let active = true;
    const fetchQtyOptions = async () => {
      try {
        const res = await api.get(`/api/v1/brokers/instruments/qty-options?exchange=${exchange}&symbol=${symbol}`);
        if (active && res.success && res.qty_options) {
          setDynamicQtyOptions(res.qty_options);
          setDynamicLotSize(res.lot_size || 1);
        }
      } catch (err) {
        console.warn('Failed to fetch dynamic quantity options:', err);
      }
    };

    if (exchange && symbol) {
      fetchQtyOptions();
    }
    return () => { active = false; };
  }, [exchange, symbol]);

  const lotSize = LOCAL_LOT_SIZES[symbol.toUpperCase()] || dynamicLotSize || 1;

  const lotMultipliers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  const fallbackQtyOptions = lotMultipliers.map(mult => ({
    value: String(mult * lotSize),
    label: `${mult} Lot${mult > 1 ? 's' : ''} (${mult * lotSize})`
  }));

  const qtyOptions = fallbackQtyOptions;

  const handleInputChange = (e) => {
    setTempQty(e.target.value);
  };

  const handleInputBlur = () => {
    let parsed = parseInt(tempQty);
    if (isNaN(parsed) || parsed < lotSize) {
      parsed = lotSize;
    } else {
      parsed = Math.floor(parsed / lotSize) * lotSize;
    }
    setQty(String(parsed));
    setTempQty(String(parsed));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleInputBlur();
    }
  };

  const handleMinus = () => {
    let current = parseInt(qty) || lotSize;
    let nextVal = current - lotSize;
    if (nextVal < lotSize) nextVal = lotSize;
    setQty(String(nextVal));
    setTempQty(String(nextVal));
  };

  const handlePlus = () => {
    let current = parseInt(qty) || 0;
    let nextVal = current + lotSize;
    setQty(String(nextVal));
    setTempQty(String(nextVal));
  };

  // Auto-select correct default quantity whenever symbol or dynamic lot size changes
  useEffect(() => {
    const size =
      LOCAL_LOT_SIZES[symbol.toUpperCase()] ||
      dynamicLotSize ||
      1;

    setQty(String(size));
  }, [symbol, setQty, dynamicLotSize]);

  const handleExchangeChange = (newExch) => {
    if (!newExch) return;
    setExchange(newExch);
    // Coordinated update: change symbol to first matching symbol of new exchange instantly
    const symbols = DEFAULT_SYMBOLS[newExch?.toUpperCase().trim()] || DEFAULT_SYMBOLS['NSE'];
    setSymbol(symbols[0]);
  };

  const handleSymbolChange = (val) => {
    if (val) {
      setSymbol(val);
    }
  };

  const segmentOptions = [
    { value: 'OPTIONS', label: 'Options' },
    { value: 'FUTURES', label: 'Futures' },
    { value: 'EQ', label: 'Equity' }
  ];

  const productOptions = [
    { value: 'MARGIN', label: 'Margin' },
    { value: 'INTRADAY', label: 'Intraday' }
  ];

  const orderTypeOptions = [
    { value: 'ENTRY-PROTECT', label: 'Entry Protect' },
    { value: 'LIMIT', label: 'Limit' },
    { value: 'SL', label: 'SL' },
    { value: 'SL-M', label: 'SL-M' }
  ];

  const entryZoneOptions = [
    { value: '%', label: '%' },
    ...Array.from({ length: 20 }).map((_, idx) => {
      const numVal = (idx + 1) * 0.25;
      const label = `${numVal}%`;
      return { value: label, label };
    })
  ];

  const riskProtectOptions = [
    { value: '%', label: '%' },
    { value: '1', label: '1%' },
    { value: '2', label: '2%' },
    { value: '3', label: '3%' },
    { value: '4', label: '4%' },
    { value: '5', label: '5%' }
  ];

  const expiryOptions = expiries.length === 0 ? [{ value: '', label: 'No Expiry Data' }] : expiries;

  return (
    <section className="top-controls" style={{marginTop: '-3px'}}>
      {/* 1. Exchange */}
      <div className="field">
        <label className="field-label">Exchange</label>
        <div className="field-control">
          <CustomDropdown 
            value={exchange} 
            options={exchangesList} 
            onChange={handleExchangeChange} 
          />
        </div>
      </div>

      {/* 2. Symbol */}
      <div className="field">
        <label className="field-label">Symbol</label>
        <div className="field-control">
          <CustomDropdown 
            value={symbol} 
            options={symbolsList} 
            onChange={handleSymbolChange} 
          />
        </div>
      </div>

      {/* 3. Expiry */}
      <div className="field">
        <label className="field-label">Expiry Date</label>
        <div className="field-control">
          <CustomDropdown 
            value={expiry} 
            options={expiryOptions} 
            onChange={setExpiry} 
            placeholder="No Expiry Data"
          />
        </div>
      </div>

      {/* 4. Quantity */}
      <div className="field quantity-field" style={{ minWidth: '185px' }}>
        <label className="field-label">
          Qty (In Lot: {Math.max(1, Math.floor((parseInt(qty) || lotSize) / lotSize))})
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {/* Custom Increment Box */}
          <div 
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'space-between',
              backgroundColor: 'transparent', 
              border: 'none', 
              borderBottom: '1.5px solid var(--border)', 
              borderRadius: '0px', 
              padding: '2px 0px',
              height: '30px',
              width: '120px',
              boxSizing: 'border-box'
            }}
          >
            <button 
              type="button" 
              onClick={handleMinus} 
              style={{ 
                background: 'none', 
                border: 'none', 
                padding: 0, 
                cursor: 'pointer', 
                color: 'var(--text)', 
                display: 'flex', 
                alignItems: 'center' 
              }}
            >
              <i className="fa-solid fa-circle-minus" style={{ fontSize: '15px' }}></i>
            </button>
            <input 
              type="text" 
              value={tempQty} 
              onChange={handleInputChange} 
              onBlur={handleInputBlur}
              onKeyDown={handleKeyDown}
              style={{ 
                border: 'none', 
                background: 'transparent', 
                color: 'var(--text)', 
                width: '50px', 
                textAlign: 'center', 
                fontWeight: 'bold', 
                outline: 'none',
                fontSize: '13px'
              }} 
            />
            <button 
              type="button" 
              onClick={handlePlus} 
              style={{ 
                background: 'none', 
                border: 'none', 
                padding: 0, 
                cursor: 'pointer', 
                color: 'var(--text)', 
                display: 'flex', 
                alignItems: 'center' 
              }}
            >
              <i className="fa-solid fa-circle-plus" style={{ fontSize: '15px' }}></i>
            </button>
          </div>

          {/* Preset Options Dropdown Menu */}
          <div style={{ position: 'relative' }}>
            <button 
              type="button" 
              onClick={(e) => {
                e.stopPropagation();
                setDropdownOpen(!dropdownOpen);
              }} 
              style={{ 
                backgroundColor: 'transparent', 
                color: 'var(--text)', 
                border: 'none', 
                borderBottom: '1.5px solid var(--border)', 
                borderRadius: '0px', 
                padding: '4px 6px', 
                fontSize: '12px', 
                fontWeight: 'bold', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '4px',
                height: '30px',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => e.currentTarget.style.filter = 'brightness(1.1)'}
              onMouseLeave={(e) => e.currentTarget.style.filter = 'none'}
            >
              Qty <span style={{ fontSize: '9px' }}>▼</span>
            </button>

            {dropdownOpen && (
              <div 
                style={{ 
                  position: 'absolute', 
                  top: 'calc(100% + 4px)', 
                  right: 0, 
                  backgroundColor: 'var(--bg-panel)', 
                  border: '1.5px solid var(--border)', 
                  borderRadius: '8px', 
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)', 
                  zIndex: 1000, 
                  maxHeight: '220px', 
                  overflowY: 'auto', 
                  width: '145px',
                  boxSizing: 'border-box'
                }}
              >
                {qtyOptions.map(option => (
                  <div 
                    key={option.value} 
                    onClick={() => {
                      setQty(option.value);
                      setTempQty(option.value);
                      setDropdownOpen(false);
                    }} 
                    style={{ 
                      padding: '8px 12px', 
                      cursor: 'pointer', 
                      fontSize: '12px', 
                      color: 'var(--text)',
                      borderBottom: '1px solid var(--border)',
                      textAlign: 'left',
                      transition: 'background-color 0.15s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-soft)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    {option.label}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 5. Segment */}
      <div className="field">
        <label className="field-label">Segment</label>
        <div className="field-control">
          <CustomDropdown 
            value={segment} 
            options={segmentOptions} 
            onChange={setSegment} 
          />
        </div>
      </div>

      {/* 6. Product */}
      <div className="field">
        <label className="field-label">Product</label>
        <div className="field-control">
          <CustomDropdown 
            value={product} 
            options={productOptions} 
            onChange={setProduct} 
          />
        </div>
      </div>

      {/* 7. Order Type */}
      <div className="field">
        <label className="field-label">Order Type</label>
        <div className="field-control">
          <CustomDropdown 
            value={orderType} 
            options={orderTypeOptions} 
            onChange={setOrderType} 
          />
        </div>
      </div>

      {/* Entry Zone */}
      <div className="field">
        <label className="field-label">Entry Zone</label>
        <div className="field-control">
          <CustomDropdown 
            value={entryZone} 
            options={entryZoneOptions} 
            onChange={setEntryZone} 
          />
        </div>
      </div>

      {/* 8. Risk Protect */}
      <div className="field">
        <label className="field-label">Entry Protection</label>
        <div className="field-control">
          <CustomDropdown 
            value={riskProtect} 
            options={riskProtectOptions} 
            onChange={setRiskProtect} 
          />
        </div>
      </div>
    </section>
  );
}

const MemoizedTopSelection = React.memo(TopSelection);
export { MemoizedTopSelection as TopSelection };
export default MemoizedTopSelection;
