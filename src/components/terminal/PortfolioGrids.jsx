import React from 'react';

export default function PortfolioGrids({ 
  activeTab, 
  setActiveTab, 
  positions, 
  orders, 
  holdings, 
  totalPnL 
}) {
  return (
    <div className="card border-0" style={{ backgroundColor: '#ffffff', borderRadius: '16px', boxShadow: '0 4px 15px rgba(0,0,0,0.02)', border: '1px solid #f1f5f9' }}>
      <div className="card-header border-bottom border-light p-0" style={{ backgroundColor: 'transparent' }}>
        <ul className="nav nav-tabs border-0" role="tablist">
          <li className="nav-item">
            <button 
              onClick={() => setActiveTab('POSITIONS')}
              className={`nav-link border-0 fw-semibold rounded-0 py-3 px-4 ${activeTab === 'POSITIONS' ? 'active text-primary border-bottom border-2 border-primary bg-light bg-opacity-25' : 'text-secondary'}`}
              style={{ fontFamily: 'Space Grotesk, sans-serif' }}
            >
              Positions ({positions.length})
            </button>
          </li>
          <li className="nav-item">
            <button 
              onClick={() => setActiveTab('ORDERS')}
              className={`nav-link border-0 fw-semibold rounded-0 py-3 px-4 ${activeTab === 'ORDERS' ? 'active text-primary border-bottom border-2 border-primary bg-light bg-opacity-25' : 'text-secondary'}`}
              style={{ fontFamily: 'Space Grotesk, sans-serif' }}
            >
              Order Book ({orders.length})
            </button>
          </li>
          <li className="nav-item">
            <button 
              onClick={() => setActiveTab('HOLDINGS')}
              className={`nav-link border-0 fw-semibold rounded-0 py-3 px-4 ${activeTab === 'HOLDINGS' ? 'active text-primary border-bottom border-2 border-primary bg-light bg-opacity-25' : 'text-secondary'}`}
              style={{ fontFamily: 'Space Grotesk, sans-serif' }}
            >
              Holdings ({holdings.length})
            </button>
          </li>
        </ul>
      </div>

      <div className="p-4">
        {activeTab === 'POSITIONS' && (
          <div>
            {positions.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-muted mb-0 small">No active open positions. Submit a buy/sell trade from the order console.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0" style={{ color: '#0f172a' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #f1f5f9', color: '#64748b' }}>
                      <th className="fw-semibold small">Instrument</th>
                      <th className="fw-semibold small">Type</th>
                      <th className="fw-semibold small">Qty</th>
                      <th className="fw-semibold small">Avg Price</th>
                      <th className="fw-semibold small">Current Price</th>
                      <th className="fw-semibold small text-end">P&L</th>
                    </tr>
                  </thead>
                  <tbody>
                    {positions.map(pos => (
                      <tr key={pos.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td><strong className="text-dark">{pos.symbol}</strong> <span className="small text-muted">{pos.exchange}</span></td>
                        <td>
                          <span className={`badge ${pos.type === 'BUY' ? 'bg-success bg-opacity-15 text-success' : 'bg-danger bg-opacity-15 text-danger'}`}>{pos.type}</span>
                        </td>
                        <td className="fw-semibold">{pos.qty}</td>
                        <td>₹{pos.avgPrice.toFixed(2)}</td>
                        <td>₹{pos.currentPrice.toFixed(2)}</td>
                        <td className={`text-end fw-bold ${pos.pnl >= 0 ? 'text-success' : 'text-danger'}`}>
                          ₹{pos.pnl.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-0">
                      <td colSpan="5" className="fw-bold text-dark text-end">Total Unrealized P&L:</td>
                      <td className={`text-end fw-bold fs-6 ${totalPnL >= 0 ? 'text-success' : 'text-danger'}`}>
                        ₹{totalPnL.toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'ORDERS' && (
          <div>
            {orders.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-muted mb-0 small">No recent orders mapped in the session book.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0" style={{ color: '#0f172a' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #f1f5f9', color: '#64748b' }}>
                      <th className="fw-semibold small">Time</th>
                      <th className="fw-semibold small">Instrument</th>
                      <th className="fw-semibold small">Type</th>
                      <th className="fw-semibold small">Parameters</th>
                      <th className="fw-semibold small">Qty</th>
                      <th className="fw-semibold small">Price</th>
                      <th className="fw-semibold small">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map(o => (
                      <tr key={o.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td className="text-muted small">{o.time}</td>
                        <td><strong className="text-dark">{o.symbol}</strong> <span className="small text-muted">{o.exchange}</span></td>
                        <td>
                          <span className={`badge ${o.type === 'BUY' ? 'bg-success bg-opacity-15 text-success' : 'bg-danger bg-opacity-15 text-danger'}`}>{o.type}</span>
                        </td>
                        <td><span className="badge bg-secondary text-white">{o.orderType}</span></td>
                        <td className="fw-semibold">{o.qty}</td>
                        <td>₹{o.price.toFixed(2)}</td>
                        <td>
                          {o.status === 'COMPLETE' ? (
                            <span className="badge bg-success bg-opacity-15 text-success border border-success border-opacity-10 px-2.5 py-1">COMPLETE</span>
                          ) : (
                            <span className="badge bg-warning bg-opacity-15 text-warning border border-warning border-opacity-10 px-2.5 py-1">PENDING</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'HOLDINGS' && (
          <div>
            <div className="table-responsive">
              <table className="table align-middle mb-0" style={{ color: '#0f172a' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #f1f5f9', color: '#64748b' }}>
                    <th className="fw-semibold small">Instrument</th>
                    <th className="fw-semibold small">Qty</th>
                    <th className="fw-semibold small">Avg Price</th>
                    <th className="fw-semibold small">LTP</th>
                    <th className="fw-semibold small text-end">Profit / Loss</th>
                  </tr>
                </thead>
                <tbody>
                  {holdings.map(h => (
                    <tr key={h.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td><strong className="text-dark">{h.symbol}</strong> <span className="small text-muted">{h.exchange}</span></td>
                      <td className="fw-semibold">{h.qty}</td>
                      <td>₹{h.avgPrice.toFixed(2)}</td>
                      <td>₹{h.currentPrice.toFixed(2)}</td>
                      <td className={`text-end fw-bold ${h.pnl >= 0 ? 'text-success' : 'text-danger'}`}>
                        ₹{h.pnl.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
