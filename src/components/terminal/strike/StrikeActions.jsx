import React, { useState, useEffect } from 'react';
import RatOrderSetup from '../RatOrderSetup';

export default function StrikeActions({
  type = 'CE',
  strike,
  ltp,
  qty,
  lotSize,
  funds,
  onPlaceOrder,
  onExit,
  ratSettings,
  setRatSettings,
  triggerToast,
  segment = 'OPTIONS'
}) {
  const [exitMenuOpen, setExitMenuOpen] = useState(false);
  const [isRatOrderModalOpen, setIsRatOrderModalOpen] = useState(false);
  const [ratAction, setRatAction] = useState('BUY');

  const isCE = type === 'CE';

  useEffect(() => {
    if (!exitMenuOpen) return;

    const handleOutsideClick = (event) => {
      if (!event.target.closest('.side-dropdown-wrapper')) {
        setExitMenuOpen(false);
      }
    };

    // Use capture phase or timeout to avoid immediately executing on the opening click
    document.addEventListener('click', handleOutsideClick);
    return () => {
      document.removeEventListener('click', handleOutsideClick);
    };
  }, [exitMenuOpen]);

  const handlePlaceRatOrder = (settings) => {
    const entryPrice = settings.limit || settings.slLimit;
    const isSLLimit = !!settings.slLimit;
    const orderType = isSLLimit ? 'SL' : 'LIMIT';
    const txType = segment === 'FUTURES' ? ratAction : 'BUY';
    onPlaceOrder(strike, txType, entryPrice, {
      qty: settings.qty,
      orderType: orderType,
      sl: settings.sl,
      slTrigger: settings.slTrigger,
      target: settings.target,
      slLimit: settings.slLimit,
      slValue: settings.sl
    });
    setIsRatOrderModalOpen(false);
  };

  if (segment === 'FUTURES') {
    return (
      <>
        {/* Row 1: Buy */}
        <div className="action-row" style={{ position: 'relative', justifyContent: 'flex-start' }}>
          <button 
            className="btn-buy" 
            style={{ marginTop: '2px' }} 
            onClick={() => {
              if (ratSettings) {
                setRatAction('BUY');
                setIsRatOrderModalOpen(true);
              } else {
                onPlaceOrder(strike, 'BUY', ltp);
              }
            }}
          >
            Buy
          </button>
          {!ratSettings && (
            <div className="side-dropdown-wrapper">
              <button 
                className="side-dropdown-btn" 
                onClick={() => onPlaceOrder(strike, 'BUY-LIMIT', ltp)}
              >
                ▼
              </button>
            </div>
          )}
          {isRatOrderModalOpen && ratAction === 'BUY' && (
            <RatOrderSetup
              align="left"
              strike={strike}
              ltp={ltp}
              qty={qty}
              lotSize={lotSize}
              riskReward={ratSettings?.riskReward || 2}
              lossPercentage={ratSettings?.lossPercentage || 1}
              funds={funds}
              onClose={() => setIsRatOrderModalOpen(false)}
              onConfirm={handlePlaceRatOrder}
              triggerToast={triggerToast}
            />
          )}
        </div>

        {/* Row 2: Sell */}
        <div className="action-row" style={{ position: 'relative', justifyContent: 'flex-start' }}>
          <button 
            className="btn-exit" 
            style={{ marginTop: '2px' }} 
            onClick={() => {
              if (ratSettings) {
                setRatAction('SELL');
                setIsRatOrderModalOpen(true);
              } else {
                onPlaceOrder(strike, 'SELL', ltp);
              }
            }}
          >
            Sell
          </button>
          {!ratSettings && (
            <div className="side-dropdown-wrapper">
              <button 
                className="side-dropdown-btn" 
                onClick={() => onPlaceOrder(strike, 'SELL-LIMIT', ltp)}
              >
                ▼
              </button>
            </div>
          )}
          {isRatOrderModalOpen && ratAction === 'SELL' && (
            <RatOrderSetup
              align="left"
              strike={strike}
              ltp={ltp}
              qty={qty}
              lotSize={lotSize}
              riskReward={ratSettings?.riskReward || 2}
              lossPercentage={ratSettings?.lossPercentage || 1}
              funds={funds}
              onClose={() => setIsRatOrderModalOpen(false)}
              onConfirm={handlePlaceRatOrder}
              triggerToast={triggerToast}
            />
          )}
        </div>
      </>
    );
  }

  return (
    <>
      {/* Buy/Sell Row */}
      <div className="action-row" style={{ position: 'relative', justifyContent: isCE ? 'flex-start' : 'flex-end' }}>
        {!isCE && !ratSettings && (
          <div className="side-dropdown-wrapper" style={{ order: 1 }}>
            <button 
              className="side-dropdown-btn" 
              onClick={() => onPlaceOrder(strike, segment === 'FUTURES' ? 'SELL-LIMIT' : 'BUY-LIMIT', ltp)}
            >
              ▼
            </button>
          </div>
        )}
        <button 
          className={segment === 'FUTURES' && !isCE ? "btn-exit" : "btn-buy"} 
          style={{ 
            marginTop: '2px', 
            ...(isCE ? {} : { order: 2 }) 
          }} 
          onClick={() => {
            if (ratSettings) {
              setIsRatOrderModalOpen(true);
            } else {
              onPlaceOrder(strike, (segment === 'FUTURES' && !isCE) ? 'SELL' : 'BUY', ltp);
            }
          }}
        >
          {segment === 'FUTURES' ? (isCE ? 'Buy' : 'Sell') : (isCE ? 'Buy Call' : 'Buy Put')}
        </button>
        {isCE && !ratSettings && (
          <div className="side-dropdown-wrapper">
            <button 
              className="side-dropdown-btn" 
              onClick={() => onPlaceOrder(strike, 'BUY-LIMIT', ltp)}
            >
              ▼
            </button>
          </div>
        )}
        {isRatOrderModalOpen && (
          <RatOrderSetup
            align={isCE ? 'left' : 'right'}
            strike={strike}
            ltp={ltp}
            qty={qty}
            lotSize={lotSize}
            riskReward={ratSettings?.riskReward || 2}
            lossPercentage={ratSettings?.lossPercentage || 1}
            funds={funds}
            onClose={() => setIsRatOrderModalOpen(false)}
            onConfirm={handlePlaceRatOrder}
            triggerToast={triggerToast}
          />
        )}
      </div>

      {/* Exit Row */}
      {segment !== 'FUTURES' && (
        <div className="action-row" style={{ justifyContent: isCE ? 'flex-start' : 'flex-end' }}>
          {!isCE && (
            <div className="side-dropdown-wrapper" style={{ order: 1 }}>
              <button className="side-dropdown-btn" onClick={() => setExitMenuOpen(!exitMenuOpen)}>▼</button>
              {exitMenuOpen && (
                <div className="side-dropdown-menu show" style={{ display: 'block', zIndex: 1050, left: 0, right: 'auto' }}>
                  <div className="side-dropdown-item" onClick={() => { onExit(strike, 25); setExitMenuOpen(false); }}>Exit 25%</div>
                  <div className="side-dropdown-item" onClick={() => { onExit(strike, 50); setExitMenuOpen(false); }}>Exit 50%</div>
                  <div className="side-dropdown-item" onClick={() => { onExit(strike, 75); setExitMenuOpen(false); }}>Exit 75%</div>
                  <div className="side-dropdown-item" onClick={() => { onExit(strike, 100); setExitMenuOpen(false); }}>Exit 100%</div>
                </div>
              )}
            </div>
          )}
          <button 
            className="btn-exit" 
            style={isCE ? {} : { order: 2 }} 
            onClick={() => onExit(strike, 100)}
          >
            Exit
          </button>
          {isCE && (
            <div className="side-dropdown-wrapper">
              <button className="side-dropdown-btn" onClick={() => setExitMenuOpen(!exitMenuOpen)}>▼</button>
              {exitMenuOpen && (
                <div className="side-dropdown-menu show" style={{ display: 'block', zIndex: 1050 }}>
                  <div className="side-dropdown-item" onClick={() => { onExit(strike, 25); setExitMenuOpen(false); }}>Exit 25%</div>
                  <div className="side-dropdown-item" onClick={() => { onExit(strike, 50); setExitMenuOpen(false); }}>Exit 50%</div>
                  <div className="side-dropdown-item" onClick={() => { onExit(strike, 75); setExitMenuOpen(false); }}>Exit 75%</div>
                  <div className="side-dropdown-item" onClick={() => { onExit(strike, 100); setExitMenuOpen(false); }}>Exit 100%</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
