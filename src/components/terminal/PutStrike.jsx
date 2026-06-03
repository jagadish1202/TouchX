
import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../utils/api';
import { isIndianMarketOpen, getDeterministicValue, getClosingOptionLtp, getClosingStrikesList, getClosingTimeValues, getClosingOptionHighLow } from '../../utils/market';
import RatCalculator from './RatCalculator';
import RatOrderSetup from './RatOrderSetup';
import LimitOrderModal from './LimitOrderModal';

function PutStrike({
  symbol = 'SENSEX',
  expiry = '',
  onPlaceOrder,
  onExit,
  activeBroker = null,
  optionChain = null,
  isOptionChainLoading = false,
  underlyingLtp = null,
  underlyingHigh = null,
  underlyingLow = null,
  strike = '',
  onChangeStrike = () => { },
  liveLtp = 0,
  funds = {},
  onPlaceCustomOrder = null,
  triggerToast = () => { },
  orderType = 'ENTRY-ZONE',
  segment = 'OPTIONS'
}) {
  const [strikesList, setStrikesList] = useState([]);
  const [ltp, setLtp] = useState(0);
  const [high, setHigh] = useState(0);
  const [low, setLow] = useState(0);
  const [isRatModalOpen, setIsRatModalOpen] = useState(false);
  const [ratSettings, setRatSettings] = useState(() => {
    const saved = localStorage.getItem('touchx_rat_settings_put');
    return saved ? JSON.parse(saved) : null;
  });
  const [isRatOrderModalOpen, setIsRatOrderModalOpen] = useState(false);
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
  const [isCenteredLimitOpen, setIsCenteredLimitOpen] = useState(false);

  const handlePlaceRatOrder = (settings) => {
    console.log('=== RAT PROTECTED ORDER INITIATED ===', {
      symbol,
      strike,
      limitPrice: settings.limit,
      stopLossTarget: settings.sl,
      stopLossTrigger: settings.slTrigger,
      stopLossLimit: settings.slLimit,
      timestamp: new Date().toISOString()
    });
    onPlaceOrder(strike, 'BUY', settings.limit);
    triggerToast(`RAT Protected Order placed: Limit ₹${settings.limit}, SL ₹${settings.sl}`, 'success');
    setIsRatOrderModalOpen(false);
  };
  const [depth, setDepth] = useState([
    { bid: '—', price: '—', ask: '—' },
    { bid: '—', price: '—', ask: '—' },
    { bid: '—', price: '—', ask: '—' },
    { bid: '—', price: '—', ask: '—' },
    { bid: '—', price: '—', ask: '—' }
  ]);

  // Dropdown states
  const [buyMenuOpen, setBuyMenuOpen] = useState(false);
  const [exitMenuOpen, setExitMenuOpen] = useState(false);

  const prevSymbolRef = useRef(symbol);
  const prevExpiryRef = useRef(expiry);
  const prevStrikeRef = useRef(strike);
  const prevUnderlyingHighRef = useRef(underlyingHigh);
  const prevUnderlyingLowRef = useRef(underlyingLow);

  const isDhanActive = activeBroker &&
    (activeBroker.brokerName?.toLowerCase() === 'dhan' ||
      activeBroker.brokerName?.toLowerCase() === 'mock' ||
      activeBroker.access_token === 'mock' ||
      !activeBroker.access_token ||
      activeBroker.access_token.length < 10) &&
    activeBroker.status === 'active';

  // Store option chain in Ref to prevent high-frequency dependency triggers
  const optionChainRef = useRef(optionChain);
  useEffect(() => {
    optionChainRef.current = optionChain;
  }, [optionChain]);

  // 1. Structural Option Chain & Strikes List setup hook (Low Frequency)
  useEffect(() => {
    const symbolChanged = prevSymbolRef.current !== symbol;
    const expiryChanged = prevExpiryRef.current !== expiry;
    prevSymbolRef.current = symbol;
    prevExpiryRef.current = expiry;

    const hasOptionChain = isDhanActive && optionChain && optionChain.oc && optionChain.oc.length > 0;

    if (!hasOptionChain) {
      setStrikesList([]);
      onChangeStrike('');
      setLtp(0);
      setHigh(0);
      setLow(0);
      setDepth([
        { bid: '—', price: '—', ask: '—' },
        { bid: '—', price: '—', ask: '—' },
        { bid: '—', price: '—', ask: '—' },
        { bid: '—', price: '—', ask: '—' },
        { bid: '—', price: '—', ask: '—' }
      ]);
      return;
    }

    if (optionChain) {
      const ocData = optionChain.oc || [];
      if (ocData.length > 0) {
        const underlyingValue = underlyingLtp || optionChain.underlying_value || 0;

        // Find 10 nearest strikes to the running live value (underlyingValue)
        const sortedByCloseness = [...ocData].sort((a, b) =>
          Math.abs(a.strike_price - underlyingValue) - Math.abs(b.strike_price - underlyingValue)
        );
        const nearest10 = sortedByCloseness.slice(0, 10);

        // Sort ascending by strike price
        nearest10.sort((a, b) => a.strike_price - b.strike_price);

        const dynamicStrikes = nearest10.map(item => `${item.strike_price} PE`);
        setStrikesList(prev => {
          if (prev && prev.length === dynamicStrikes.length && prev[0] === dynamicStrikes[0]) {
            return prev;
          }
          return dynamicStrikes;
        });

        // Auto-select ATM strike on symbol/expiry mismatch, first load, or parent change
        let currentStrike = strike;
        if (symbolChanged || expiryChanged || !dynamicStrikes.includes(strike)) {
          const underlyingValue = optionChain.underlying_value || underlyingLtp || 0;
          const atmItem = ocData.reduce((prev, curr) => {
            return Math.abs(curr.strike_price - underlyingValue) < Math.abs(prev.strike_price - underlyingValue) ? curr : prev;
          }, nearest10[0]);

          currentStrike = `${atmItem.strike_price} PE`;
          onChangeStrike(currentStrike);
        }
      }
    }
  }, [symbol, expiry, isDhanActive, optionChain, underlyingLtp]);

  // 2. Real-time Price and Depth calculator hook (High Frequency)
  useEffect(() => {
    if (!isDhanActive || !strike) return;

    const currentOptionChain = optionChainRef.current;
    if (!currentOptionChain) return;

    const ocData = currentOptionChain.oc || [];
    if (ocData.length === 0) return;

    const currentStrikePrice = parseFloat(strike.split(' ')[0]);
    const selectedContract = ocData.find(item => item.strike_price === currentStrikePrice);

    // Calculate contract LTP with robust fallback
    const contractLtp = liveLtp || selectedContract?.pe?.ltp || getClosingOptionLtp(symbol, strike);
    setLtp(contractLtp);

    // Initialize High / Low for this contract if strike, symbol, expiry, or underlying high/low changed
    const strikeChanged = prevStrikeRef.current !== strike;
    const underlyingHighChanged = prevUnderlyingHighRef.current !== underlyingHigh;
    const underlyingLowChanged = prevUnderlyingLowRef.current !== underlyingLow;

    prevStrikeRef.current = strike;
    prevUnderlyingHighRef.current = underlyingHigh;
    prevUnderlyingLowRef.current = underlyingLow;

    if (strikeChanged || underlyingHighChanged || underlyingLowChanged || high === 0 || low === 0) {
      const dailyLimits = getClosingOptionHighLow(symbol, strike, underlyingHigh, underlyingLow);
      setHigh(dailyLimits.high);
      setLow(dailyLimits.low);
    } else {
      // Upgrade session High / Low as new LTP ticks arrive
      if (contractLtp > 0) {
        setHigh(prev => (prev <= 0 || contractLtp > prev) ? contractLtp : prev);
        setLow(prev => (prev <= 0 || contractLtp < prev) ? contractLtp : prev);
      }
    }

    // Generate realistic depth data using LTP
    const tick = 0.05;
    const newDepth = [];
    for (let i = 0; i < 5; i++) {
      const isAsk = i < 2;
      const isBid = i > 2;
      let priceLevel = contractLtp;
      let bidQty = '—';
      let askQty = '—';

      const seedVal = symbol + strike + i + expiry;
      const qty = 50 + (getDeterministicValue(seedVal, 303, 15) * 50);

      if (isAsk) {
        priceLevel = contractLtp + (2 - i) * tick;
        askQty = qty;
      } else if (isBid) {
        priceLevel = contractLtp - (i - 2) * tick;
        bidQty = qty;
      } else {
        priceLevel = contractLtp;
        bidQty = 50 + (getDeterministicValue(seedVal, 404, 15) * 50);
        askQty = 50 + (getDeterministicValue(seedVal, 505, 15) * 50);
      }

      newDepth.push({
        bid: bidQty,
        price: priceLevel > 0 ? parseFloat(priceLevel.toFixed(2)) : '—',
        ask: askQty
      });
    }
    setDepth(newDepth);
  }, [symbol, expiry, strike, underlyingHigh, underlyingLow, liveLtp]);

  // High/Low are coordinated live inside the primary option chain orchestrator hook above

  const range = high - low;
  const positionPercent = range > 0 ? Math.min(100, Math.max(0, ((ltp - low) / range) * 100)) : 0;

  return (
    <>
      <aside className="panel">
        <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'stretch', gap: '6px', width: '100%', marginBottom: '0px' }}>
          <div className="strike-box" style={{ padding: '6px 0 0px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '95px', flexShrink: 0, margin: 0, boxSizing: 'border-box' }}>
            <button
              className={`rat-btn ${ratSettings ? 'active' : ''}`}
              onClick={() => {
                if (!ratSettings) {
                  setIsRatModalOpen(true);
                } else {
                  setRatSettings(null);
                  localStorage.removeItem('touchx_rat_settings_put');
                  triggerToast('RAT deactivated successfully!', 'info');
                }
              }}
              title={ratSettings ? `RAT Active: ${ratSettings.lossPercentage}% Loss, 1:${ratSettings.riskReward} R:R` : "Open Risk Assist Technique (RAT)"}
              style={{
                height: 'auto',
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                padding: '15px 3px',
                margin: 0
              }}
            >
              <i className="fa-solid fa-shield-halved"></i> <span style={{ fontWeight: 'bold' }}>RAT</span>
            </button>
          </div>
          <div className="strike-box" style={{ padding: '6px 0 0px 0', flexGrow: 1, minWidth: 0, margin: 0, boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0px', width: '100%', alignItems: 'flex-end' }}>
              <div className="strike-label strike-small" style={{ margin: 0, padding: '0 2px', justifyContent: 'flex-end' }}>
                PUT STRIKE
              </div>
              <select
                className="strike-select"
                value={segment === 'OPTIONS' ? strike : '-'}
                onChange={(e) => segment === 'OPTIONS' && onChangeStrike(e.target.value)}
                disabled={segment !== 'OPTIONS'}
                style={{ width: '100%', minHeight: '32px', opacity: segment !== 'OPTIONS' ? 0.5 : 1 }}
              >
                {segment !== 'OPTIONS' ? (
                  <option value="-">-</option>
                ) : strikesList.length === 0 ? (
                  <option value="">No Strike</option>
                ) : (
                  strikesList.map(st => (
                    <option key={st} value={st}>{st}</option>
                  ))
                )}
              </select>
              {/* LTP shown directly below the strike select */}
              <div style={{ textAlign: 'right', fontSize: '14px', fontWeight: '700', color: 'var(--green)', marginTop: '1px', paddingRight: '2px', lineHeight: 1.2 }}>
                LTP : {segment !== 'OPTIONS' ? '—' : ltp > 0 ? `₹${ltp.toFixed(2)}` : '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Buttons & Depth table */}
        <div className="strike-box put-action-area" style={{ marginTop: '0px' }}>

          {/* Vertical LTP Bar (Left Flank for PE) */}
          <div className="vertical-bar" style={{ marginTop: '35px' }}>
            <span className="bar-high" style={{ marginRight: '-45px' }}>H: {high > 0 ? high.toFixed(1) : '—'}</span>
            <div className="bar-line" style={{ marginRight: '-45px' }}>
              {high > 0 && (
                <div
                  className="bar-marker"
                  style={{ bottom: `${positionPercent}%`, transition: 'bottom 0.2s linear' }}
                />
              )}
            </div>
            <span className="bar-low" style={{ marginRight: '-45px' }}>L: {low > 0 ? low.toFixed(1) : '—'}</span>
          </div>

          <div className="put-buttons">

            {/* Buy Put Action Row */}
            <div className="action-row" style={{ justifyContent: 'flex-end', width: 'max-content', position: 'relative' }}>
              <button className="btn-buy" onClick={() => {
                if (orderType === 'LIMIT') {
                  setIsCenteredLimitOpen(true);
                } else if (ratSettings) {
                  setIsRatOrderModalOpen(true);
                } else {
                  console.log('PUT BUY BUTTON CLICKED:', { strike, ltp, timestamp: new Date().toISOString() });
                  onPlaceOrder(strike, 'BUY', ltp);
                }
              }}>
                Buy Put
              </button>
              {!ratSettings && (
                <div className="side-dropdown-wrapper">
                  <button className="side-dropdown-btn" onClick={() => setBuyMenuOpen(!buyMenuOpen)}>▼</button>
                  {buyMenuOpen && (
                    <div className="side-dropdown-menu show" style={{ display: 'block', zIndex: 1050 }}>
                      <div className="side-dropdown-item" onClick={(e) => {
                        console.log('PUT BUY-LIMIT MENU CLICKED:', { strike, ltp, timestamp: new Date().toISOString() });
                        setBuyMenuOpen(false);
                        setIsCenteredLimitOpen(true);
                      }}>Place Limit Order</div>
                      <div className="side-dropdown-item" onClick={(e) => {
                        console.log('PUT BUY-BASKET MENU CLICKED:', { strike, ltp, timestamp: new Date().toISOString() });
                        onPlaceOrder(strike, 'BUY-BASKET', ltp);
                        setBuyMenuOpen(false);
                      }}>Add to Basket</div>
                    </div>
                  )}
                </div>
              )}
              {isRatOrderModalOpen && (
                <RatOrderSetup
                  align="right"
                  strike={strike}
                  ltp={ltp}
                  onClose={() => setIsRatOrderModalOpen(false)}
                  onConfirm={handlePlaceRatOrder}
                />
              )}
              {isLimitModalOpen && (
                <LimitOrderModal
                  align="right"
                  strike={strike}
                  symbol={symbol}
                  expiry={expiry}
                  ltp={ltp}
                  side="BUY"
                  onClose={() => setIsLimitModalOpen(false)}
                  onConfirm={(tradeSide, subType, qty, price) => {
                    console.log('PUT LIMIT ORDER CONFIRMED:', { strike, tradeSide, subType, qty, price, timestamp: new Date().toISOString() });
                    onPlaceOrder(strike, tradeSide === 'BUY' ? 'BUY-LIMIT' : 'SELL-LIMIT', price);
                    triggerToast(`Limit ${tradeSide} order placed at ₹${price} (Qty: ${qty})`, 'success');
                    setIsLimitModalOpen(false);
                  }}
                />
              )}
            </div>

            {/* Exit Action Row */}
            <div className="action-row" style={{ justifyContent: 'flex-end', width: 'max-content' }}>
              <button className="btn-exit" onClick={() => onExit(strike)}>
                Exit
              </button>
              <div className="side-dropdown-wrapper">
                <button className="side-dropdown-btn" onClick={() => setExitMenuOpen(!exitMenuOpen)}>▼</button>
                {exitMenuOpen && (
                  <div className="side-dropdown-menu show" style={{ display: 'block', zIndex: 1050 }}>
                    <div className="side-dropdown-item" onClick={() => { onExit(strike); setExitMenuOpen(false); }}>Exit Full</div>
                    <div className="side-dropdown-item" onClick={() => { onExit(strike); setExitMenuOpen(false); }}>Exit 50%</div>
                    <div className="side-dropdown-item" onClick={() => { onExit(strike); setExitMenuOpen(false); }}>Exit Market</div>
                  </div>
                )}
              </div>
            </div>

            {/* 5-Level Depth Table */}
            <div className="depth-table">
              <div className="depth-level depth-level-header">
                <div className="depth-label">Bid</div>
                <div className="depth-label">Price</div>
                <div className="depth-label">Ask</div>
              </div>
              {depth.map((row, idx) => (
                <div className="depth-level" data-level={5 - idx} key={idx}>
                  <div className="depth-qty" style={{ color: 'var(--green)' }}>{row.bid}</div>
                  <div className="depth-price-val">
                    {typeof row.price === 'number' ? row.price.toFixed(2) : row.price}
                  </div>
                  <div className="depth-qty" style={{ color: 'var(--red)' }}>{row.ask}</div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </aside>

      {isRatModalOpen && (
        <div className="rat-modal-overlay" onClick={() => setIsRatModalOpen(false)}>
          <div className="rat-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="rat-modal-header">
              <h5 className="rat-modal-title">
                <i className="fa-solid fa-shield-halved"></i>
                Risk Assist Technique (RAT) — {symbol} {strike}
              </h5>
              <button className="rat-modal-close" onClick={() => setIsRatModalOpen(false)}>
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="rat-modal-body">
              <RatCalculator
                funds={funds}
                initialLossPercentage={ratSettings ? ratSettings.lossPercentage : 1.0}
                initialRiskReward={ratSettings ? ratSettings.riskReward : 2}
                onClose={(lossPct, rrRatio) => {
                  if (lossPct !== undefined && rrRatio !== undefined) {
                    const newSettings = { lossPercentage: lossPct, riskReward: rrRatio };
                    setRatSettings(newSettings);
                    localStorage.setItem('touchx_rat_settings_put', JSON.stringify(newSettings));
                    triggerToast(`RAT activated successfully: Loss ${lossPct}%, R:R 1:${rrRatio}`, 'success');
                  }
                  setIsRatModalOpen(false);
                }}
              />
            </div>
          </div>
        </div>
      )}
      {isCenteredLimitOpen && (
        <LimitOrderModal
          centered
          strike={strike}
          symbol={symbol}
          expiry={expiry}
          ltp={ltp}
          side="BUY"
          onClose={() => setIsCenteredLimitOpen(false)}
          onConfirm={(tradeSide, subType, qty, price) => {
            console.log('PUT CENTERED LIMIT ORDER CONFIRMED:', { strike, tradeSide, subType, qty, price, timestamp: new Date().toISOString() });
            onPlaceOrder(strike, tradeSide === 'BUY' ? 'BUY-LIMIT' : 'SELL-LIMIT', price);
            triggerToast(`Limit ${tradeSide} order placed at ₹${price} (Qty: ${qty})`, 'success');
            setIsCenteredLimitOpen(false);
          }}
        />
      )}
    </>
  );
}

export default React.memo(PutStrike, (prevProps, nextProps) => {
  return (
    prevProps.symbol === nextProps.symbol &&
    prevProps.expiry === nextProps.expiry &&
    prevProps.strike === nextProps.strike &&
    prevProps.liveLtp === nextProps.liveLtp &&
    prevProps.underlyingLtp === nextProps.underlyingLtp &&
    prevProps.underlyingHigh === nextProps.underlyingHigh &&
    prevProps.underlyingLow === nextProps.underlyingLow &&
    prevProps.isOptionChainLoading === nextProps.isOptionChainLoading &&
    JSON.stringify(prevProps.funds) === JSON.stringify(nextProps.funds) &&
    prevProps.optionChain?.underlying_value === nextProps.optionChain?.underlying_value &&
    prevProps.optionChain?.oc?.length === nextProps.optionChain?.oc?.length &&
    prevProps.orderType === nextProps.orderType &&
    prevProps.segment === nextProps.segment
  );
});
