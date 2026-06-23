import React, { useState, useEffect } from 'react';
import { api } from '../../utils/api';
import CustomDropdown from '../common/CustomDropdown';
import RatButton from './RatButton';
import BrokerSymbolDropdown from './BrokerSymbolDropdown';
import FuturesSymbolDropdown from './FuturesSymbolDropdown';

const LOCAL_LOT_SIZES = {
  NIFTY: 65,
  BANKNIFTY: 30,
  FINNIFTY: 60,
  MIDCPNIFTY: 120,
  SENSEX: 20,
  BANKEX: 30,
  CRUDEOIL: 100,
  GOLD: 100
};

const DEFAULT_EXCHANGES = ['NSE', 'BSE', 'MCX'];

const DEFAULT_SYMBOLS = {
  NSE: ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY'],
  BSE: ['SENSEX', 'BANKEX'],
  MCX: ['CRUDEOIL', 'GOLD']
};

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
  orderType = 'ENTRY-ZONE',
  setOrderType,
  riskProtect = '%',
  setRiskProtect,
  riskProtectEnabled = false,
  setRiskProtectEnabled = () => { },
  entryZone = '%',
  setEntryZone = () => { },
  activeBroker = null,
  expiries = [],
  lotSize = 65,
  oneTouch = false,
  setOneTouch = () => { },
  callStrike = '',
  putStrike = '',
  funds = {},
  triggerToast = () => { },
  ratSettingsCall = null,
  setRatSettingsCall = () => { },
  ratSettingsPut = null,
  setRatSettingsPut = () => { }
}) {
  const exchangesList = DEFAULT_EXCHANGES;

  const [tempQty, setTempQty] = useState(qty);
  const [qtyMode, setQtyMode] = useState('LOT'); // 'LOT' or 'QTY'
  const [isFocused, setIsFocused] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      if (qtyMode === 'LOT') {
        const lots = Math.max(1, Math.round((parseInt(qty) || lotSize) / lotSize));
        setTempQty(String(lots));
      } else {
        setTempQty(qty);
      }
    }
  }, [qty, qtyMode, lotSize, isFocused]);



  const handleInputChange = (e) => {
    setTempQty(e.target.value);
  };

  const handleInputBlur = () => {
    setIsFocused(false);
    let parsed = parseInt(tempQty);
    if (qtyMode === 'LOT') {
      if (isNaN(parsed) || parsed < 1) {
        parsed = 1;
      }
      const newQty = parsed * lotSize;
      setQty(String(newQty));
      setTempQty(String(parsed));
    } else {
      if (isNaN(parsed) || parsed < lotSize) {
        parsed = lotSize;
      } else {
        parsed = Math.floor(parsed / lotSize) * lotSize;
      }
      setQty(String(parsed));
      setTempQty(String(parsed));
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleInputBlur();
    }
  };

  const handleMinus = () => {
    if (qtyMode === 'LOT') {
      const currentLots = parseInt(tempQty) || 1;
      const nextLots = Math.max(1, currentLots - 1);
      const newQty = nextLots * lotSize;
      setQty(String(newQty));
      setTempQty(String(nextLots));
    } else {
      const currentQty = parseInt(qty) || lotSize;
      const nextQty = Math.max(lotSize, currentQty - lotSize);
      setQty(String(nextQty));
      setTempQty(String(nextQty));
    }
  };

  const handlePlus = () => {
    if (qtyMode === 'LOT') {
      const currentLots = parseInt(tempQty) || 1;
      const nextLots = currentLots + 1;
      const newQty = nextLots * lotSize;
      setQty(String(newQty));
      setTempQty(String(nextLots));
    } else {
      const currentQty = parseInt(qty) || 0;
      const nextQty = currentQty + lotSize;
      setQty(String(nextQty));
      setTempQty(String(nextQty));
    }
  };

  // Auto-select correct default quantity whenever lot size changes
  useEffect(() => {
    const currentQty = parseInt(qty) || 0;
    if (currentQty === 0 || currentQty % lotSize !== 0) {
      setQty(String(lotSize));
    }
  }, [lotSize, qty, setQty]);

  const handleExchangeChange = (newExch) => {
    if (!newExch) return;
    setExchange(newExch);
    if (segment !== 'EQ') {
      // Coordinated update: change symbol to first matching symbol of new exchange instantly
      const symbols = DEFAULT_SYMBOLS[newExch?.toUpperCase().trim()] || DEFAULT_SYMBOLS['NSE'];
      setSymbol(symbols[0]);
    }
    setExpiry('');
  };

  const handleSymbolChange = (val) => {
    if (val) {
      setSymbol(val);
      setExpiry('');
    }
  };

  // Handler for futures dropdown — extract base underlying from full trading symbol
  const handleFuturesSymbolSelect = (fullSymbol, selectedExchange) => {
    if (!fullSymbol) return;
    // Extract underlying, e.g. "NIFTY" from "NIFTY-Jul2026-FUT"
    const underlying = fullSymbol.split('-')[0].trim();
    if (underlying) {
      // Switch exchange if needed (NSE vs BSE vs MCX)
      if (selectedExchange && selectedExchange !== exchange) {
        setExchange(selectedExchange);
      }
      setSymbol(underlying);
      setExpiry('');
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
    { value: 'ENTRY-ZONE', label: 'Entry Zone' },
    { value: 'LIMIT', label: 'Limit' },
    { value: 'SL', label: 'SL' }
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

  const expiryOptions = expiries.length === 0 ? [{ value: '', label: 'No Expiry' }] : expiries;

  return (
    <section className="top-controls" style={{ marginTop: '-9px', position: 'relative', zIndex: 1000 }}>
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

      {/* 2. Symbol — switches to FuturesSymbolDropdown when segment is FUTURES */}
      <div className="field">
        <label className="field-label">Symbol</label>
        <div className="field-control">
          {segment === 'FUTURES' ? (
            <FuturesSymbolDropdown
              value={symbol}
              onChange={handleFuturesSymbolSelect}
              exchange={exchange}
            />
          ) : (
            <BrokerSymbolDropdown
              value={symbol}
              onChange={handleSymbolChange}
              activeBroker={activeBroker}
              exchange={exchange}
              segment={segment}
            />
          )}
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
            placeholder="No Expiry"
          />
        </div>
      </div>

      {/* 4. Quantity */}
      <div className="field quantity-field" style={{ minWidth: '120px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-start',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '2px',
            width: '100%'
          }}
        >
          <span className="field-label" style={{ margin: 0, fontSize: qty.toString().length >= 6 ? '9.5px' : '11px' }}>
            {qtyMode === 'LOT'
              ? `Lot (${qty} Qty)`
              : `Qty (${Math.max(1, Math.round((parseInt(qty) || lotSize) / lotSize))} Lot${Math.max(1, Math.round((parseInt(qty) || lotSize) / lotSize)) > 1 ? 's' : ''})`}
          </span>
          <select
            value={qtyMode}
            onChange={(e) => setQtyMode(e.target.value)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--primary)',
              fontSize: '10px',
              fontWeight: 'bold',
              outline: 'none',
              cursor: 'pointer',
              textTransform: 'uppercase',
              padding: '0 4px'
            }}
          >
            <option value="LOT" style={{ backgroundColor: 'var(--bg-panel)', color: 'var(--text)' }}>LOT</option>
            <option value="QTY" style={{ backgroundColor: 'var(--bg-panel)', color: 'var(--text)' }}>QTY</option>
          </select>
        </div>
        <div
          className="field-control"
          style={{
            display: 'flex',
            alignItems: 'stretch',
            padding: 0,
            boxSizing: 'border-box',
            overflow: 'hidden',
            width: '100%',
            height: '30px'
          }}
        >
          {/* Custom Increment Box */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              height: '100%',
              padding: 0,
              boxSizing: 'border-box'
            }}
          >
            <button
              type="button"
              onClick={handleMinus}
              style={{
                background: 'none',
                border: 'none',
                width: '24px',
                height: '100%',
                flexShrink: 0,
                flexGrow: 0,
                cursor: 'pointer',
                color: 'var(--text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: 0.8,
                transition: 'all 0.15s ease',
                padding: 0,
                borderRadius: 0,
                outline: 'none'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = '1';
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = '0.8';
                e.currentTarget.style.background = 'none';
              }}
            >
              <i className="fa-solid fa-minus" style={{ fontSize: '12px' }}></i>
            </button>
            <input
              type="text"
              value={tempQty}
              onChange={handleInputChange}
              onFocus={() => setIsFocused(true)}
              onBlur={handleInputBlur}
              onKeyDown={handleKeyDown}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--text)',
                flex: 1,
                minWidth: 0,
                height: '100%',
                textAlign: 'center',
                fontWeight: 'bold',
                outline: 'none',
                fontSize: tempQty.length >= 6 ? '10.5px' : '13px',
                cursor: 'text',
                padding: 0
              }}
            />
            <button
              type="button"
              onClick={handlePlus}
              style={{
                background: 'none',
                border: 'none',
                width: '24px',
                height: '100%',
                flexShrink: 0,
                flexGrow: 0,
                cursor: 'pointer',
                color: 'var(--text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: 0.8,
                transition: 'all 0.15s ease',
                padding: 0,
                borderRadius: 0,
                outline: 'none'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = '1';
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = '0.8';
                e.currentTarget.style.background = 'none';
              }}
            >
              <i className="fa-solid fa-plus" style={{ fontSize: '12px' }}></i>
            </button>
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
      <div
        className="field"
        style={orderType !== 'ENTRY-ZONE' ? { opacity: 0.6, transition: 'all 0.2s ease' } : { transition: 'all 0.2s ease' }}
      >
        <label className="field-label">Entry Zone</label>
        <div
          className="field-control"
          style={{
            animation: (orderType === 'ENTRY-ZONE' && entryZone === '%') ? 'entryZoneBlink 1.2s infinite' : 'none'
          }}
        >
          <CustomDropdown
            value={entryZone}
            options={entryZoneOptions}
            onChange={setEntryZone}
            disabled={orderType !== 'ENTRY-ZONE'}
          />
        </div>
        <style>{`
          @keyframes entryZoneBlink {
            0%, 100% {
              border-color: var(--border);
              box-shadow: none;
            }
            50% {
              border-color: var(--primary);
              box-shadow: 0 0 8px var(--primary);
            }
          }
        `}</style>
      </div>

      {/* 8. Risk Protect */}
      <div className="field" style={{ position: 'relative', zIndex: showTooltip ? 99999 : 2 }}>
        <label className="field-label">Risk Protection</label>
        <div
          className="field-control"
          style={{
            display: 'flex',
            gap: '8px',
            alignItems: 'center',
            borderColor: (riskProtect !== '%' && riskProtectEnabled) ? 'var(--green)' : undefined,
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ flex: 1 }}>
            <CustomDropdown
              value={riskProtect}
              options={riskProtectOptions}
              onChange={setRiskProtect}
              triggerStyle={{
                opacity: (riskProtect !== '%' && !riskProtectEnabled) ? 0.6 : 1,
                transition: 'opacity 0.2s ease'
              }}
            />
          </div>
          {riskProtect !== '%' && (
            <div
              className="d-flex align-items-center gap-1.5"
              style={{
                userSelect: 'none',
                margin: 0,
                padding: 0,
                flexShrink: 0,
                position: 'relative'
              }}
            >
              {/* Toggle Switch */}
              <div
                onClick={() => setRiskProtectEnabled(!riskProtectEnabled)}
                style={{
                  position: 'relative',
                  display: 'inline-block',
                  width: '32px',
                  height: '18px',
                  cursor: 'pointer',
                  backgroundColor: riskProtectEnabled ? 'var(--green)' : 'var(--border)',
                  transition: 'background-color 0.2s ease, opacity 0.2s ease',
                  borderRadius: '18px',
                  border: '1px solid var(--border)',
                  boxSizing: 'border-box',
                  opacity: riskProtectEnabled ? 1 : 0.6
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    height: '12px',
                    width: '12px',
                    left: riskProtectEnabled ? '16px' : '2px',
                    bottom: '2px',
                    backgroundColor: '#ffffff',
                    transition: 'left 0.2s ease',
                    borderRadius: '50%',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.3)'
                  }}
                />
              </div>

              {/* Toggle Label */}
              <span
                onClick={() => setRiskProtectEnabled(!riskProtectEnabled)}
                style={{
                  cursor: 'pointer',
                  fontSize: '10px',
                  fontWeight: 'bold',
                  color: riskProtectEnabled ? 'var(--green)' : 'var(--text-muted)',
                  textTransform: 'uppercase',
                  lineHeight: 1,
                  opacity: riskProtectEnabled ? 1 : 0.6,
                  transition: 'opacity 0.2s ease'
                }}
              >
                {riskProtectEnabled ? 'ON' : 'OFF'}
              </span>

              {/* Info Icon with Custom Hover Tooltip Explanation */}
              <div
                className="position-relative d-inline-block"
                style={{ cursor: 'help' }}
                onMouseEnter={() => setShowTooltip(true)}
                onMouseLeave={() => setShowTooltip(false)}
              >
                <i
                  className="fa-solid fa-circle-info text-muted ms-1"
                  style={{ fontSize: '11px', opacity: 0.7 }}
                />
                {showTooltip && (
                  <div
                    className="shadow-lg"
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 8px)',
                      right: '-10px',
                      backgroundColor: '#1e293b',
                      color: '#ffffff',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1.5px solid var(--border, #475569)',
                      fontSize: '11.5px',
                      fontWeight: 'normal',
                      width: '230px',
                      whiteSpace: 'normal',
                      zIndex: 99999,
                      lineHeight: '1.4',
                      textAlign: 'left',
                      pointerEvents: 'none',
                      opacity: 1,
                      animation: 'fadeIn 0.15s ease'
                    }}
                  >
                    {/* Small Arrow Triangle */}
                    <div
                      style={{
                        position: 'absolute',
                        top: '-5px',
                        right: '12px',
                        width: '8px',
                        height: '8px',
                        backgroundColor: '#1e293b',
                        borderLeft: '1px solid var(--border, #475569)',
                        borderTop: '1px solid var(--border, #475569)',
                        transform: 'rotate(45deg)'
                      }}
                    />
                    <strong>ACTIVATE AUTO-EXIT:</strong> Safeguards your capital by automatically squaring off and closing all open positions when your cumulative MTM loss meets or exceeds this percentage.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="field" style={{ minWidth: 'fit-content', width: 'fit-content', marginLeft: '5px' }}>
        <RatButton
          symbol={symbol}
          callStrike={callStrike}
          putStrike={putStrike}
          funds={funds}
          storageKey="touchx_rat_settings"
          ratSettings={ratSettingsCall}
          onSettingsChange={(settings) => {
            setRatSettingsCall(settings);
            setRatSettingsPut(settings);
          }}
          triggerToast={triggerToast}
        />
      </div>

    </section>
  );
}

const MemoizedTopSelection = React.memo(TopSelection);
export { MemoizedTopSelection as TopSelection };
export default MemoizedTopSelection;
