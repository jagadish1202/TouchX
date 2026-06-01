import React, { useState, useEffect } from 'react';

const LOCAL_LOT_SIZES = {
  NIFTY: 65,
  BANKNIFTY: 30,
  FINNIFTY: 60,
  MIDCPNIFTY: 120,
  SENSEX: 20,
  BANKEX: 30
};

function RiskAssist({ funds = {}, symbol = 'NIFTY', onPlaceOrder, initialEntryPrice = '' }) {
  // Available Capital derived from funds.
  // Only show fallback demo capital (₹1,00,000) when no funds object has been loaded at all.
  // If funds ARE loaded but token is expired (values are 0), show 0 - never fake numbers.
  const hasFundsLoaded = funds && (funds.available !== undefined || funds.cash !== undefined);
  const capitalAmount = hasFundsLoaded
    ? Number(funds?.available ?? funds?.cash ?? 0)
    : 100000;
  const isDemoCapital = !hasFundsLoaded;

  // State parameters - Initialize empty to avoid showing default values directly
  const [lossPercentage, setLossPercentage] = useState(1.0); // Default 1%
  const [entryPrice, setEntryPrice] = useState(initialEntryPrice);
  const [slPremium, setSlPremium] = useState('');
  const [riskReward, setRiskReward] = useState(2); // Recommended 1:2
  const [isManualEntry, setIsManualEntry] = useState(false);

  // Synchronize initialEntryPrice (LTP updates) if not edited manually by the trader
  useEffect(() => {
    if (initialEntryPrice && !isManualEntry) {
      setEntryPrice(initialEntryPrice.toString());
    }
  }, [initialEntryPrice, isManualEntry]);

  // Validate presence of user entries
  const hasValues = entryPrice !== '' && slPremium !== '' && !isNaN(parseFloat(entryPrice)) && !isNaN(parseFloat(slPremium));
  const numericEntry = parseFloat(entryPrice) || 0;
  const numericSl = parseFloat(slPremium) || 0;

  // Calculations
  const acceptLossAmount = (capitalAmount * lossPercentage) / 100;

  const baseSymbol = symbol.split(' ')[0].toUpperCase();
  const lotSize = LOCAL_LOT_SIZES[baseSymbol] || LOCAL_LOT_SIZES[symbol.toUpperCase()] || 1;

  // Safe SL Point calculation
  const slPoint = hasValues ? Math.max(0, numericEntry - numericSl) : 0;
  const isSlInvalid = hasValues && (numericSl >= numericEntry || numericSl <= 0 || numericEntry <= 0);

  // Quantity sizing (rounded down based on lot size)
  let qtyRaw = 0;
  let qty = 0;
  if (hasValues && !isSlInvalid && slPoint > 0) {
    qtyRaw = acceptLossAmount / slPoint;
    qty = Math.floor(qtyRaw / lotSize) * lotSize;
  }

  // Calculated outputs
  const targetPoint = slPoint * riskReward;
  const targetPremium = numericEntry + targetPoint;
  const investment = numericEntry * qty;
  const lossAmount = slPoint * qty;
  const profit = qty * targetPoint;
  const lotsCount = qty / lotSize;

  // Formatting utility
  const formatINR = (val) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(val);
  };

  return (
    <div className="pt-0 pb-2 animate__animated animate__fadeIn">
      {/* Global Validation Warning */}
      {isSlInvalid && (
        <div className="d-flex align-items-center gap-2 py-2 px-3 mb-3" style={{ borderRadius: '8px', fontSize: '13.5px', backgroundColor: 'rgba(214, 108, 108, 0.15)', color: 'var(--red)', border: '1px solid var(--red)' }}>
          <i className="fa-solid fa-triangle-exclamation fs-5" style={{ color: 'var(--red)' }}></i>
          <div>
            <strong>Invalid Price Configuration:</strong> Stop Loss premium must be positive and strictly less than the Entry Price.
          </div>
        </div>
      )}

      <div className="row g-2">

        {/* Right Side: Output Dashboard & Visualizer */}
        <div className="col-12 col-lg-6 d-flex flex-column gap-2">
          <div 
            className="p-2.5 h-100 d-flex flex-column justify-content-between" 
            style={{ 
              backgroundColor: 'var(--bg)', 
              border: '1px solid var(--border)', 
              borderRadius: '12px',
              boxShadow: 'var(--shadow)',
              background: 'linear-gradient(135deg, var(--bg) 0%, rgba(0, 128, 128, 0.015) 100%)'
            }}
          >
            <div>
              <div className="d-flex align-items-center justify-content-between pb-1.5 mb-2" style={{ borderBottom: '1px solid var(--border)' }}>
                <h6 className="fw-bold m-0 d-flex align-items-center gap-2" style={{ color: 'var(--text)', letterSpacing: '0.2px' }}>
                  <i className="fa-solid fa-chart-pie" style={{ color: '#FFD700' }}></i>
                  Calculated Strategy Outcomes
                </h6>
                <span className="badge fw-bold" style={{ color: 'var(--text)', fontSize: '11px', border: '1px solid var(--border)', backgroundColor: 'var(--bg-soft)' }}>
                  {symbol} (Lot: {lotSize})
                </span>
              </div>

              {/* Quantity Spotlight Card */}
              <div 
                className="text-center p-2 mb-2 d-flex flex-column align-items-center justify-content-center" 
                style={{ 
                  backgroundColor: 'var(--bg-soft)', 
                  border: '1px dashed var(--border)', 
                  borderRadius: '12px',
                  minHeight: '70px'
                }}
              >
                <span className="fw-semibold" style={{ color: 'var(--text-muted)', fontSize: '11.5px', letterSpacing: '0.5px' }}>
                  RECOMMENDED QTY SIZE
                </span>
                
                {!hasValues ? (
                  <span className="mt-1 fw-medium" style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                    Awaiting price inputs...
                  </span>
                ) : isSlInvalid ? (
                  <span className="fw-bold fs-3 text-danger my-1">-</span>
                ) : qty === 0 ? (
                  <div className="d-flex flex-column align-items-center gap-1 mt-1">
                    <span className="fw-bold fs-3 text-warning">0 Shares</span>
                    <span className="px-2 text-center" style={{ color: 'var(--text-muted)', fontSize: '11.0px', maxWidth: '280px' }}>
                      Risk exceeds acceptable loss of {formatINR(acceptLossAmount)}. Adjust Stop Loss or increase risk parameters.
                    </span>
                  </div>
                ) : (
                  <div className="d-flex flex-column align-items-center">
                    <span className="fw-bold" style={{ fontSize: '28px', color: 'var(--green)', lineHeight: '1.2' }}>
                      {qty} Qty
                    </span>
                    <span className="badge mt-1 fw-bold border-0 px-2 py-0.5" style={{ fontSize: '11.5px', borderRadius: '6px', backgroundColor: 'var(--green)', color: '#ffffff' }}>
                      {lotsCount} Lot{lotsCount > 1 ? 's' : ''}
                    </span>
                  </div>
                )}
              </div>

              {/* Key Trading Metrics Grid */}
              <div className="row g-2 mb-2">
                <div className="col-6">
                  <div className="p-1.5 border rounded-3" style={{ backgroundColor: 'var(--bg-soft)', borderColor: 'var(--border)' }}>
                    <small className="d-block" style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '500' }}>INVESTMENT REQUIRED</small>
                    <span className="fw-bold" style={{ color: 'var(--text)', fontSize: '13.5px' }}>
                      {!hasValues || isSlInvalid || qty === 0 ? '-' : formatINR(investment)}
                    </span>
                  </div>
                </div>

                <div className="col-6">
                  <div className="p-1.5 border rounded-3" style={{ backgroundColor: 'var(--bg-soft)', borderColor: 'var(--border)' }}>
                    <small className="d-block" style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '500' }}>TARGET PREMIUM</small>
                    <span className="fw-bold" style={{ color: 'var(--green)', fontSize: '13.5px' }}>
                      {!hasValues || isSlInvalid ? '-' : formatINR(targetPremium)}
                    </span>
                  </div>
                </div>

                <div className="col-6">
                  <div className="p-1.5 border rounded-3" style={{ backgroundColor: 'var(--bg-soft)', borderColor: 'var(--border)' }}>
                    <small className="d-block" style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '500' }}>LOSS AMOUNT</small>
                    <span className="fw-bold" style={{ color: 'var(--red)', fontSize: '13.5px' }}>
                      {!hasValues || isSlInvalid || qty === 0 ? '-' : formatINR(lossAmount)}
                    </span>
                    {hasValues && qty > 0 && (
                      <span className="d-block" style={{ color: 'var(--text-muted)', fontSize: '9.5px', marginTop: '1px' }}>
                        ({((lossAmount / capitalAmount) * 100).toFixed(2)}% of Capital)
                      </span>
                    )}
                  </div>
                </div>

                <div className="col-6">
                  <div className="p-1.5 border rounded-3" style={{ backgroundColor: 'var(--bg-soft)', borderColor: 'var(--border)' }}>
                    <small className="d-block" style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '500' }}>PROFIT AMOUNT</small>
                    <span className="fw-bold" style={{ color: 'var(--green)', fontSize: '13.5px' }}>
                      {!hasValues || isSlInvalid || qty === 0 ? '-' : formatINR(profit)}
                    </span>
                    {hasValues && qty > 0 && (
                      <span className="d-block" style={{ color: 'var(--text-muted)', fontSize: '9.5px', marginTop: '1px' }}>
                        ({((profit / capitalAmount) * 100).toFixed(2)}% of Capital)
                      </span>
                    )}
                  </div>
                </div>

                <div className="col-6">
                  <div className="p-1.5 border rounded-3" style={{ backgroundColor: 'var(--bg-soft)', borderColor: 'var(--border)' }}>
                    <small className="d-block" style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '500' }}>SL POINT</small>
                    <span className="fw-bold" style={{ color: 'var(--red)', fontSize: '13.5px' }}>
                      {!hasValues || isSlInvalid ? '-' : `${slPoint.toFixed(2)}`}
                    </span>
                  </div>
                </div>

                <div className="col-6">
                  <div className="p-1.5 border rounded-3" style={{ backgroundColor: 'var(--bg-soft)', borderColor: 'var(--border)' }}>
                    <small className="d-block" style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '500' }}>TARGET POINT</small>
                    <span className="fw-bold" style={{ color: 'var(--green)', fontSize: '13.5px' }}>
                      {!hasValues || isSlInvalid ? '-' : `${targetPoint.toFixed(2)}`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Buy Order Action Button */}
              <button
                onClick={() => onPlaceOrder && onPlaceOrder(symbol, 'BUY', qty, numericEntry)}
                disabled={!hasValues || qty <= 0 || isSlInvalid}
                className="btn btn-success w-100 fw-bold py-1.5 mt-2 d-flex align-items-center justify-content-center gap-2"
                style={{
                  backgroundColor: '#2e7d32', // Rich premium green
                  borderColor: '#2e7d32',
                  color: '#ffffff',
                  borderRadius: '10px',
                  fontSize: '14px',
                  boxShadow: (!hasValues || qty <= 0 || isSlInvalid) ? 'none' : '0 4px 12px rgba(46, 125, 50, 0.25)',
                  transition: 'all 0.25s ease'
                }}
              >
                <i className="fa-solid fa-cart-shopping"></i>
                Buy Order
              </button>
            </div>

            {/* Asymmetrical Risk/Reward Visual Gauge */}
            {hasValues && !isSlInvalid && qty > 0 && (
              <div className="mt-2 pt-2 animate__animated animate__fadeIn" style={{ borderTop: '1px solid var(--border)' }}>
                <div className="d-flex justify-content-between mb-1" style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                  <span>RISK VISUALIZATION (1:{riskReward})</span>
                  <span className="fw-bold" style={{ color: 'var(--green)' }}>Ratio Checked</span>
                </div>
                
                {/* Visual Bar */}
                <div className="d-flex" style={{ height: '24px', borderRadius: '6px', overflow: 'hidden' }}>
                  {/* Stop Loss Segment */}
                  <div 
                    className="d-flex align-items-center justify-content-center fw-bold"
                    style={{ 
                      width: `${100 / (1 + riskReward)}%`, 
                      backgroundColor: 'rgba(214, 108, 108, 0.15)', 
                      color: 'var(--red)',
                      borderRight: '2px solid var(--red)',
                      fontSize: '10.5px'
                    }}
                    title={`Stop Loss Premium: ₹${numericSl}`}
                  >
                    SL (₹{numericSl.toFixed(1)})
                  </div>
                  
                  {/* Take Profit Segment */}
                  <div 
                    className="d-flex align-items-center justify-content-center fw-bold flex-grow-1"
                    style={{ 
                      backgroundColor: 'rgba(12, 169, 117, 0.15)', 
                      color: 'var(--green)',
                      fontSize: '10.5px'
                    }}
                    title={`Target Premium: ₹${targetPremium.toFixed(1)}`}
                  >
                    Target (₹{targetPremium.toFixed(1)})
                  </div>
                </div>

                <div className="d-flex justify-content-between mt-1 text-muted" style={{ fontSize: '11.5px' }}>
                  <span style={{ color: 'var(--red)' }}>Max Risk: -{formatINR(lossAmount)}</span>
                  <span className="fw-bold" style={{ color: 'var(--text)' }}>Entry: ₹{numericEntry.toFixed(2)}</span>
                  <span style={{ color: 'var(--green)' }}>Max Reward: +{formatINR(profit)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
        
        {/* Left Side: Inputs Panel */}
        <div className="col-12 col-lg-6 d-flex flex-column gap-2">
          {/* Readonly Capital Card */}
          <div 
            className="py-1 px-3" 
            style={{ 
              backgroundColor: 'var(--bg)', 
              border: '1px solid var(--border)', 
              borderRadius: '12px',
              boxShadow: 'var(--shadow)',
              maxWidth: '66.6%'
            }}
          >
            <div className="d-flex align-items-center justify-content-between">
              <div>
                <span className="d-block" style={{ color: 'var(--text-muted)', fontSize: '12px', fontWeight: '500' }}>
                  CAPITAL AMOUNT
                </span>
                <span className="fw-bold fs-4" style={{ color: 'var(--text)', letterSpacing: '-0.5px' }}>
                  {formatINR(capitalAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Core Configuration Panel */}
          <div 
            className="p-2.5 d-flex flex-column gap-2" 
            style={{ 
              backgroundColor: 'var(--bg)', 
              border: '1px solid var(--border)', 
              borderRadius: '12px',
              boxShadow: 'var(--shadow)'
            }}
          >

            {/* Accept Loss Input Section */}
            <div>
              <div className="d-flex align-items-center justify-content-between mb-1.5">
                <label className="fw-semibold m-0" style={{ color: 'var(--text)', fontSize: '13px' }}>
                  Acceptable Loss
                </label>
              </div>

              {/* Side-by-side Interactive Fields */}
              <div className="row g-2 animate__animated animate__fadeIn">
                {/* Percentage Selector */}
                <div className="col-4">
                  <label className="mb-1 d-block" style={{ color: 'var(--text-muted)', fontSize: '11.5px', fontWeight: '500' }}>
                    Risk Percentage
                  </label>
                  <select
                    className="form-select fw-semibold"
                    style={{ 
                      fontSize: '13.5px', 
                      backgroundColor: 'var(--bg-soft)', 
                      border: '1px solid var(--border)',
                      color: 'var(--text)',
                      cursor: 'pointer' 
                    }}
                    value={lossPercentage}
                    onChange={(e) => setLossPercentage(parseFloat(e.target.value))}
                  >
                    {[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((pct) => (
                      <option key={pct} value={pct}>
                        {pct}%
                      </option>
                    ))}
                  </select>
                </div>

                {/* Absolute Rupee Value */}
                <div className="col-4">
                  <label className="mb-1 d-block" style={{ color: 'var(--text-muted)', fontSize: '11.5px', fontWeight: '500' }}>
                    Risk Value (INR)
                  </label>
                  <div className="input-group">
                    <span className="input-group-text py-1 px-2" style={{ fontSize: '12.5px', backgroundColor: 'var(--bg-soft)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}>₹</span>
                    <input
                      type="text"
                      className="form-control fw-semibold"
                      style={{ 
                        fontSize: '13.5px', 
                        backgroundColor: 'var(--bg-soft)', 
                        border: '1px dashed var(--border)',
                        color: 'var(--text-muted)'
                      }}
                      disabled
                      value={Math.round((capitalAmount * lossPercentage) / 100).toLocaleString('en-IN')}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Entry Price & SL Premium Side-by-Side */}
            <div className="row g-2">
              <div className="col-4">
                <label className="fw-semibold mb-1" style={{ color: 'var(--text)', fontSize: '13px' }}>
                  Entry Price
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  placeholder="Enter Price"
                  className="form-control"
                  style={{ 
                    fontSize: '13.5px',
                    backgroundColor: 'var(--bg-soft)',
                    border: '1px solid var(--border)',
                    color: 'var(--text)'
                  }}
                  value={entryPrice}
                  onChange={(e) => {
                    setEntryPrice(e.target.value);
                    setIsManualEntry(true);
                  }}
                />
              </div>

              <div className="col-4">
                <label className="fw-semibold mb-1" style={{ color: 'var(--text)', fontSize: '13px' }}>
                  Stop Loss Premium
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  placeholder="Enter Stop Loss"
                  className="form-control"
                  style={{ 
                    fontSize: '13.5px',
                    backgroundColor: 'var(--bg-soft)',
                    border: '1px solid var(--border)',
                    color: 'var(--text)'
                  }}
                  value={slPremium}
                  onChange={(e) => setSlPremium(e.target.value)}
                />
              </div>
            </div>

            {/* SL Points Context Helper */}
            {hasValues && !isSlInvalid && slPoint > 0 && (
              <div className="p-2 d-flex align-items-center justify-content-between" style={{ backgroundColor: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }}>
                <span style={{ color: 'var(--text-muted)' }}><i className="fa-solid fa-arrows-left-right me-1" style={{ color: '#FFD700' }}></i> SL Point Offset:</span>
                <span className="fw-bold" style={{ color: 'var(--text)' }}>{slPoint.toFixed(2)} Points</span>
              </div>
            )}

            {/* Risk-Reward Selector */}
            <div>
              <label className="fw-semibold mb-1.5 d-block" style={{ color: 'var(--text)', fontSize: '13px' }}>
                Risk Reward (R:R)Ratio
              </label>
              <div className="d-flex gap-2" style={{ maxWidth: '66.6%' }}>
                {[1, 2, 3].map((ratio) => (
                  <button
                    type="button"
                    key={ratio}
                    onClick={() => setRiskReward(ratio)}
                    className="btn flex-fill py-1.5 position-relative"
                    style={{
                      backgroundColor: riskReward === ratio ? '#FFD700' : 'var(--bg-soft)',
                      color: riskReward === ratio ? '#000000' : 'var(--text)',
                      border: riskReward === ratio ? '1px solid #FFD700' : '1px solid var(--border)',
                      borderRadius: '10px',
                      fontWeight: '700',
                      fontSize: '13px',
                      transition: 'all 0.2s cubic-bezier(0.25, 0.8, 0.25, 1)',
                      boxShadow: riskReward === ratio ? '0 4px 10px rgba(255, 215, 0, 0.2)' : 'none'
                    }}
                  >
                    1:{ratio}
                    {ratio === 2 && (
                      <span 
                        className="position-absolute badge rounded-pill"
                        style={{
                          top: '-10px',
                          left: '50%',
                          transform: 'translate(-50%, -50%)',
                          fontSize: '8px',
                          fontWeight: '800',
                          backgroundColor: riskReward === 2 ? '#FFD700' : 'var(--bg-soft)',
                          color: riskReward === 2 ? '#000000' : 'var(--text-muted)',
                          border: '1.5px solid var(--border)',
                          letterSpacing: '0.2px',
                          textTransform: 'uppercase'
                        }}
                      >
                        Recommended
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(RiskAssist);

