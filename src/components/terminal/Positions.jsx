import React, {
  useState,
  useEffect
} from 'react';

function Positions({
  positions = [],
  onRefresh,
  onExitPosition,
  onAddMoreQuantity,
  portalFontSize = 14
}) {
  const [activeModal, setActiveModal] = useState(null); // 'SL' | 'TARGET' | 'AMOUNT' | null
  const [selectedPosition, setSelectedPosition] = useState(null);
  const [inputValue, setInputValue] = useState('');

  const [livePositions, setLivePositions] = useState([]);

  useEffect(() => {
    setLivePositions(positions);
  }, [positions]);

  const openModal = (type, position) => {
    setSelectedPosition(position);
    setActiveModal(type);
    if (type === 'SL') {
      setInputValue(((position.avgPrice || 0) * 0.95).toFixed(2));
    } else if (type === 'TARGET') {
      setInputValue(((position.avgPrice || 0) * 1.1).toFixed(2));
    } else {
      setInputValue(((position.qty || 0) * (position.avgPrice || 0)).toFixed(2));
    }
  };

  const handleApplyLimits = () => {
    alert(`Limit set: Applied ${activeModal} of ₹${inputValue} on ${selectedPosition?.symbol} successfully.`);
    setActiveModal(null);
  };

  const paddingVal = portalFontSize <= 12 ? '4px' : portalFontSize >= 15 ? '8px' : '5px';
  const paddingHorizontalVal = portalFontSize <= 12 ? '4px' : portalFontSize >= 15 ? '8px' : '6px';
  const cellStyle = { 
    paddingTop: paddingVal, 
    paddingBottom: paddingVal, 
    paddingLeft: paddingHorizontalVal, 
    paddingRight: paddingHorizontalVal 
  };

  return (
    <div>
      <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
        <table className="table table-hover align-middle mb-0 text-start" style={{ fontSize: `${portalFontSize}px`, color: 'var(--text)', minWidth: '1800px', whiteSpace: 'nowrap' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              <th className="text-center" style={{ width: '40px', ...cellStyle }}>
                <input type="checkbox" className="form-check-input" style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }} />
              </th>
              <th className="" style={cellStyle}>Symbol Name</th>
              <th className="text-center" style={cellStyle}>S</th>
              <th className="text-end" style={cellStyle}>Net Qty</th>
              <th className="text-end" style={cellStyle}>Avg Price</th>
              <th className="text-end" style={cellStyle}>LTP</th>
              {/* <th className="text-end" style={cellStyle}>SL</th>
              <th className="text-center" style={cellStyle}>Set SL</th>
              <th className="text-end" style={cellStyle}>Target</th>
              <th className="text-center" style={cellStyle}>Set Target</th> */}
              <th className="text-end" style={cellStyle}>Trade Amount</th>
              {/* <th className="text-center" style={cellStyle}>Set Trade Amount</th> */}
              <th className="text-end" style={cellStyle}>R. P&L</th>
              <th className="text-end" style={cellStyle}>UR. P&L</th>
              <th className="text-end" style={cellStyle}>P&L</th>
              <th className="text-center" style={cellStyle}>Action</th>
              <th className="text-end" style={cellStyle}>Buying Price</th>
              <th className="text-end" style={cellStyle}>Buying Quantity</th>
              <th className="text-end" style={cellStyle}>Selling Price</th>
              <th className="text-end" style={cellStyle}>Selling Quantity</th>
              <th className="text-center" style={cellStyle}>Product</th>
            </tr>
          </thead>
          <tbody>
            {livePositions.map((pos) => {
              const tradeAmount = (pos.qty || 0) * (pos.avgPrice || 0);
              const pnlColor = pos.pnl > 0 ? 'var(--green)' : pos.pnl < 0 ? 'var(--red)' : 'var(--text)';

              // Buying/Selling Price and Quantity Calculations based on Type (BUY/SELL)
              const buyingPrice = pos.buyAvg !== undefined ? pos.buyAvg : (pos.type === 'BUY' ? pos.avgPrice : 0);
              const buyingQty = pos.buyQty !== undefined ? pos.buyQty : (pos.type === 'BUY' ? pos.qty : 0);
              const sellingPrice = pos.sellAvg !== undefined ? pos.sellAvg : (pos.type === 'SELL' ? pos.avgPrice : 0);
              const sellingQty = pos.sellQty !== undefined ? pos.sellQty : (pos.type === 'SELL' ? pos.qty : 0);

              return (
                <tr key={pos.id} style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                  <td className="text-center" style={cellStyle}>
                    <input type="checkbox" className="form-check-input" style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }} />
                  </td>
                  <td className="fw-bold" style={{ color: 'var(--text)', ...cellStyle }}>
                    {pos.symbol}
                  </td>
                  <td className="text-center" style={cellStyle}>
                    <span
                      className="fw-bold"
                      style={{ color: pos.type === 'BUY' ? 'var(--green)' : 'var(--red)' }}
                    >
                      {pos.type}
                    </span>
                  </td>
                  <td className="text-end fw-semibold" style={cellStyle}>{pos.qty}</td>
                  <td className="text-end" style={cellStyle}>₹{(pos.avgPrice || 0).toFixed(2)}</td>
                  <td className="text-end fw-medium" style={cellStyle}>₹{(pos.currentPrice !== undefined && pos.currentPrice !== null ? pos.currentPrice : (pos.avgPrice || 0)).toFixed(2)}</td>
                  <td className="text-end" style={cellStyle}>₹{tradeAmount.toFixed(2)}</td>
                  <td className="text-end text-muted" style={{ color: 'var(--text-muted)', ...cellStyle }}>
                    ₹{(pos.realizedPnl || 0.00).toFixed(2)}
                  </td>
                  <td className="text-end fw-semibold" style={{ color: (pos.unrealizedPnl || 0) > 0 ? 'var(--green)' : (pos.unrealizedPnl || 0) < 0 ? 'var(--red)' : 'var(--text)', ...cellStyle }}>
                    ₹{(pos.unrealizedPnl || 0.00).toFixed(2)}
                  </td>
                  <td className="text-end fw-bold" style={{ color: ((pos.realizedPnl || 0) + (pos.unrealizedPnl || 0)) > 0 ? 'var(--green)' : ((pos.realizedPnl || 0) + (pos.unrealizedPnl || 0)) < 0 ? 'var(--red)' : 'var(--text)', ...cellStyle }}>
                    ₹{((pos.realizedPnl || 0.00) + (pos.unrealizedPnl || 0.00)).toFixed(2)}
                  </td>
                  <td className="text-center" style={cellStyle}>
                    <div className="d-flex align-items-center justify-content-center gap-1">
                      <button
                        onClick={() => onAddMoreQuantity(pos.id)}
                        className="btn py-0.5 px-2 fw-bold transition-all"
                        style={{
                          fontSize: `${portalFontSize - 1}px`,
                          color: 'var(--green)',
                          border: 'none',
                          backgroundColor: 'transparent',
                          borderRadius: '4px',
                          transition: 'all 0.15s ease'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = 'rgba(16, 185, 129, 0.08)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }}
                      >
                        +Buy
                      </button>
                      <button
                        onClick={() => onExitPosition(pos.id, pos.symbol)}
                        className="btn py-0.5 px-2 fw-bold transition-all"
                        style={{
                          fontSize: `${portalFontSize - 1}px`,
                          color: 'var(--red)',
                          border: 'none',
                          backgroundColor: 'transparent',
                          borderRadius: '4px',
                          transition: 'all 0.15s ease'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }}
                      >
                        Exit
                      </button>
                    </div>
                  </td>
                  <td className="text-end fw-semibold text-muted" style={{ color: 'var(--text-muted)', ...cellStyle }}>
                    {buyingPrice > 0 ? `₹${buyingPrice.toFixed(2)}` : '₹0.00'}
                  </td>
                  <td className="text-end fw-semibold text-muted" style={{ color: 'var(--text-muted)', ...cellStyle }}>{buyingQty}</td>
                  <td className="text-end fw-semibold text-muted" style={{ color: 'var(--text-muted)', ...cellStyle }}>
                    {sellingPrice > 0 ? `₹${sellingPrice.toFixed(2)}` : '₹0.00'}
                  </td>
                  <td className="text-end fw-semibold text-muted" style={{ color: 'var(--text-muted)', ...cellStyle }}>{sellingQty}</td>
                  <td className="text-center fw-bold text-secondary" style={{ fontSize: `${portalFontSize - 3}px`, color: 'var(--text-muted)', ...cellStyle, textTransform: 'uppercase' }}>
                    {pos.product || 'MIS'}
                  </td>
                </tr>
              );
            })}
            {Array.from({ length: Math.max(0, 10 - livePositions.length) }).map((_, index) => (
              <tr key={`empty-${index}`} style={{ borderBottom: '1px solid var(--border)', height: '35px' }}>
                <td className="text-center" style={cellStyle}>
                  <input type="checkbox" className="form-check-input" disabled style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)', opacity: 0.15, pointerEvents: 'none' }} />
                </td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
                <td style={cellStyle}>&nbsp;</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Dynamic Schedule/Parameters Limit Modal Portal */}
        {activeModal && (
          <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(4px)', zIndex: 1100 }}>
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content" style={{ backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text)' }}>
                <div className="modal-header border-bottom-0">
                  <h5 className="modal-title fw-bold">Set {activeModal === 'SL' ? 'Stop Loss' : activeModal === 'TARGET' ? 'Target Price' : 'Trade Amount'}</h5>
                  <button type="button" className="btn-close btn-close-white" style={{ filter: 'invert(1)' }} onClick={() => setActiveModal(null)}></button>
                </div>
                <div className="modal-body">
                  <p className="small text-muted">Configuring parameters for: <strong className="text-white">{selectedPosition?.symbol}</strong></p>
                  <div className="form-group mb-3">
                    <label className="form-label small text-muted">Target Value (₹)</label>
                    <input
                      type="number"
                      className="form-control bg-dark border-secondary text-white"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      placeholder="Enter value..."
                      style={{ backgroundColor: 'var(--bg) !important', color: 'var(--text) !important' }}
                    />
                  </div>
                </div>
                <div className="modal-footer border-top-0">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActiveModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    style={{ backgroundColor: 'var(--green)', borderColor: 'var(--green)' }}
                    onClick={handleApplyLimits}
                  >
                    Apply Limits
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default React.memo(Positions);

