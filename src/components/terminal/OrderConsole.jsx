import React from 'react';

export default function OrderConsole({
  brokers,
  selectedBrokerId,
  setSelectedBrokerId,
  transactionType,
  setTransactionType,
  orderType,
  setOrderType,
  quantity,
  setQuantity,
  price,
  setPrice,
  triggerPrice,
  setTriggerPrice,
  selectedSymbol,
  onSubmit
}) {
  const activeBroker = brokers.find(b => b.id === selectedBrokerId);
  const totalMargin = (orderType === 'MARKET' ? selectedSymbol.ltp : parseFloat(price || 0)) * parseInt(quantity || 0);

  return (
    <div className="card border-0 p-4" style={{ backgroundColor: '#ffffff', borderRadius: '16px', boxShadow: '0 4px 15px rgba(0,0,0,0.02)', border: '1px solid #f1f5f9' }}>
      <div className="d-flex align-items-center mb-3 pb-3 border-bottom border-light">
        <i className="fa-solid fa-cash-register me-2" style={{ color: '#008080' }}></i>
        <span className="fw-bold text-dark fs-6" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Execution Console</span>
      </div>

      <form onSubmit={onSubmit}>
        {/* Active Broker Channel Selector */}
        <div className="mb-3">
          <label className="form-label small text-secondary fw-semibold">Target Broker Channel</label>
          {brokers.length === 0 ? (
            <div className="alert alert-danger border-0 small p-2 mb-0" style={{ borderRadius: '8px' }}>
              No active linked brokers. Please connect a broker first.
            </div>
          ) : (
            <select 
              className="form-select"
              style={{ backgroundColor: '#f8fafc', color: '#0f172a', border: '1.5px solid #cbd5e1' }}
              value={selectedBrokerId}
              onChange={(e) => setSelectedBrokerId(e.target.value)}
              required
            >
              <option value="">-- Choose Connected Broker --</option>
              {brokers.map(b => (
                <option key={b.id} value={b.id} disabled={b.status !== 'active'}>
                  {b.brokerName} ({b.accountTag || 'Default'}) {b.status === 'active' ? '✅' : '❌ Session Expired'}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* BUY / SELL Switch */}
        <div className="mb-3">
          <label className="form-label small text-secondary fw-semibold d-block">Transaction Type</label>
          <div className="btn-group w-100" role="group">
            <button 
              type="button" 
              onClick={() => setTransactionType('BUY')}
              className={`btn w-50 py-2.5 fw-bold`}
              style={{
                backgroundColor: transactionType === 'BUY' ? '#008080' : '#f8fafc',
                color: transactionType === 'BUY' ? '#ffffff' : '#008080',
                border: '1.5px solid #cbd5e1',
                borderRadius: '8px 0 0 8px'
              }}
            >
              BUY
            </button>
            <button 
              type="button" 
              onClick={() => setTransactionType('SELL')}
              className={`btn w-50 py-2.5 fw-bold`}
              style={{
                backgroundColor: transactionType === 'SELL' ? '#ff3860' : '#f8fafc',
                color: transactionType === 'SELL' ? '#ffffff' : '#ff3860',
                border: '1.5px solid #cbd5e1',
                borderRadius: '0 8px 8px 0'
              }}
            >
              SELL
            </button>
          </div>
        </div>

        {/* Order Type Select */}
        <div className="mb-3">
          <label className="form-label small text-secondary fw-semibold">Order Parameters</label>
          <select 
            className="form-select"
            style={{ backgroundColor: '#f8fafc', color: '#0f172a', border: '1.5px solid #cbd5e1' }}
            value={orderType}
            onChange={(e) => setOrderType(e.target.value)}
          >
            <option value="MARKET">Market Execution (LTP)</option>
            <option value="LIMIT">Limit Placement</option>
            <option value="SL">Stop Loss (SL)</option>
            <option value="SL-M">Stop Loss Market (SL-M)</option>
          </select>
        </div>

        {/* Quantity */}
        <div className="mb-3">
          <label className="form-label small text-secondary fw-semibold">Quantity</label>
          <input 
            type="number" 
            className="form-control"
            style={{ backgroundColor: '#f8fafc', color: '#0f172a', border: '1.5px solid #cbd5e1' }}
            min="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            required
          />
        </div>

        {/* Price (Visible/Mutable depending on Type) */}
        {orderType !== 'MARKET' && orderType !== 'SL-M' && (
          <div className="mb-3">
            <label className="form-label small text-secondary fw-semibold">Limit Price</label>
            <input 
              type="number" 
              step="0.05"
              className="form-control"
              style={{ backgroundColor: '#f8fafc', color: '#0f172a', border: '1.5px solid #cbd5e1' }}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
          </div>
        )}

        {/* Trigger Price (Visible depending on SL/SL-M) */}
        {(orderType === 'SL' || orderType === 'SL-M') && (
          <div className="mb-3">
            <label className="form-label small text-secondary fw-semibold">Trigger Price</label>
            <input 
              type="number" 
              step="0.05"
              className="form-control"
              style={{ backgroundColor: '#f8fafc', color: '#0f172a', border: '1.5px solid #cbd5e1' }}
              value={triggerPrice}
              onChange={(e) => setTriggerPrice(e.target.value)}
              required
            />
          </div>
        )}

        {/* Unified Capital Cost Display */}
        <div className="p-3 rounded mb-4" style={{ backgroundColor: '#f8fafc', border: '1px solid #cbd5e1' }}>
          <div className="d-flex justify-content-between mb-1.5 small text-secondary">
            <span>Est. Margin Required:</span>
            <span className="text-dark fw-bold">₹{(totalMargin || 0).toFixed(2)}</span>
          </div>
          <div className="d-flex justify-content-between small text-secondary">
            <span>Brokerage Fees:</span>
            <span className="text-success fw-bold">Free (₹0.00)</span>
          </div>
        </div>

        {/* Submit Action */}
        <button 
          type="submit" 
          className="btn w-100 py-3 fw-bold d-flex align-items-center justify-content-center gap-2 text-white border-0"
          style={{ 
            backgroundColor: transactionType === 'BUY' ? '#008080' : '#ff3860',
            borderRadius: '10px',
            boxShadow: '0 4px 10px rgba(0,0,0,0.05)'
          }}
          disabled={brokers.length === 0 || !activeBroker}
        >
          <i className="fa-solid fa-arrow-right-arrow-left"></i>
          <span>Execute {transactionType} Route</span>
        </button>
      </form>
    </div>
  );
}
