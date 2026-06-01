import React, { useState } from 'react';

function RatCalculator({ 
  funds = {}, 
  initialLossPercentage = 1.0, 
  initialRiskReward = 2, 
  onClose = () => {} 
}) {
  // Available Capital derived from funds.
  const hasFundsLoaded = funds && (funds.available !== undefined || funds.cash !== undefined);
  const capitalAmount = hasFundsLoaded
    ? Number(funds?.available ?? funds?.cash ?? 0)
    : 100000;

  // States
  const [lossPercentage, setLossPercentage] = useState(initialLossPercentage);
  const [riskReward, setRiskReward] = useState(initialRiskReward);

  // Calculations
  const riskValueINR = Math.round((capitalAmount * lossPercentage) / 100);

  return (
    <div className="pt-0 pb-1 animate__animated animate__fadeIn">
      <div 
        className="p-3 d-flex flex-column gap-3" 
        style={{ 
          backgroundColor: 'var(--bg)', 
          border: '1px solid var(--border)', 
          borderRadius: '12px',
          boxShadow: 'var(--shadow)',
          width: '100%'
        }}
      >
        {/* 1. Accept Loss Input Section */}
        <div>
          <label className="fw-semibold mb-2 d-block" style={{ color: 'var(--text)', fontSize: '14px' }}>
            Acceptable Loss
          </label>

          <div className="row g-2 align-items-end">
            {/* Percentage Selector */}
            <div className="col-6">
              <label className="mb-1 d-block" style={{ color: 'var(--text-muted)', fontSize: '11.5px', fontWeight: '500' }}>
                Risk Percentage
              </label>
              <select
                className="form-select fw-semibold"
                style={{ 
                  fontSize: '13.5px', 
                  backgroundColor: 'var(--bg-soft)', 
                  border: 'none',
                  borderBottom: '1.5px solid var(--border)',
                  color: 'var(--text)',
                  cursor: 'pointer',
                  height: '36px',
                  borderRadius: '8px',
                  padding: '2px 10px',
                  width: '100%',
                  outline: 'none',
                  transition: 'border-color 0.15s ease, border-bottom-color 0.15s ease'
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
            <div className="col-6">
              <label className="mb-1 d-block" style={{ color: 'var(--text-muted)', fontSize: '11.5px', fontWeight: '500' }}>
                Risk Value (INR)
              </label>
              <div className="input-group">
                <span className="input-group-text py-1 px-2.5" style={{ fontSize: '13.5px', backgroundColor: 'var(--bg-soft)', border: '1px solid var(--border)', color: 'var(--text-muted)', borderTopLeftRadius: '8px', borderBottomLeftRadius: '8px', height: '36px' }}>₹</span>
                <input
                  type="text"
                  className="form-control fw-semibold text-center"
                  style={{ 
                    fontSize: '13.5px', 
                    backgroundColor: 'var(--bg-soft)', 
                    border: '1px dashed var(--border)',
                    color: 'var(--text-muted)',
                    borderTopRightRadius: '8px',
                    borderBottomRightRadius: '8px',
                    height: '36px'
                  }}
                  disabled
                  value={riskValueINR.toLocaleString('en-IN')}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 2. Risk-Reward Selector */}
        <div>
          <label className="fw-semibold mb-2 d-block" style={{ color: 'var(--text)', fontSize: '14px' }}>
            Risk Reward (R:R) Ratio
          </label>
          <div className="d-flex gap-2">
            {[1, 2, 3].map((ratio) => (
              <button
                type="button"
                key={ratio}
                onClick={() => setRiskReward(ratio)}
                className="btn flex-fill py-2 position-relative"
                style={{
                  backgroundColor: riskReward === ratio ? '#FFD700' : 'var(--bg-soft)',
                  color: riskReward === ratio ? '#000000' : 'var(--text)',
                  border: riskReward === ratio ? '1px solid #FFD700' : '1px solid var(--border)',
                  borderRadius: '8px',
                  fontWeight: '700',
                  fontSize: '13.5px',
                  transition: 'all 0.2s cubic-bezier(0.25, 0.8, 0.25, 1)',
                  boxShadow: riskReward === ratio ? '0 4px 10px rgba(255, 215, 0, 0.2)' : 'none',
                  height: '38px'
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

        {/* 3. OK Action Button */}
        <button
          onClick={() => onClose(lossPercentage, riskReward)}
          className="btn w-100 fw-bold py-2 mt-1 d-flex align-items-center justify-content-center"
          style={{
            backgroundColor: '#2e7d32', // Premium green
            borderColor: '#2e7d32',
            color: '#ffffff',
            borderRadius: '8px',
            fontSize: '14px',
            boxShadow: '0 4px 12px rgba(46, 125, 50, 0.25)',
            transition: 'all 0.25s ease',
            height: '38px'
          }}
        >
          OK
        </button>
      </div>
    </div>
  );
}

export default React.memo(RatCalculator);

