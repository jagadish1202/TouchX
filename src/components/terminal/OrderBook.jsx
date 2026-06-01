import React from 'react';

function OrderBook({ orders = [], onRefresh, portalFontSize = 14 }) {
  const paddingVal = portalFontSize <= 12 ? '4px' : portalFontSize >= 15 ? '8px' : '5px';
  const paddingHorizontalVal = portalFontSize <= 12 ? '4px' : portalFontSize >= 15 ? '8px' : '6px';
  const cellStyle = { 
    paddingTop: paddingVal, 
    paddingBottom: paddingVal, 
    paddingLeft: paddingHorizontalVal, 
    paddingRight: paddingHorizontalVal 
  };

  return (
    <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
      <table className="table table-hover align-middle mb-0 text-start" style={{ fontSize: `${portalFontSize}px`, color: 'var(--text)', minWidth: '1200px', whiteSpace: 'nowrap' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid var(--border)' }}>
            <th className="text-center" style={{ width: '40px', ...cellStyle }}>
              <input type="checkbox" className="form-check-input" style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }} />
            </th>
            <th className="" style={cellStyle}>Symbol Name</th>
            <th className="" style={cellStyle}>Segment</th>
            <th className="" style={cellStyle}>Product</th>
            <th className="" style={cellStyle}>Type</th>
            <th className="text-end" style={cellStyle}>Qty</th>
            <th className="text-end" style={cellStyle}>Price</th>
            <th className="text-end" style={cellStyle}>LTP</th>
            <th className="text-center" style={cellStyle}>Status</th>
            <th className="text-center" style={cellStyle}>Time</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
              <td className="text-center" style={cellStyle}>
                <input type="checkbox" className="form-check-input" style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }} />
              </td>
              <td className="fw-bold" style={{ color: 'var(--text)', ...cellStyle }}>{o.symbol}</td>
              <td style={cellStyle}>{o.exchange}</td>
              <td style={cellStyle}>
                <span 
                  className="badge border" 
                  style={{ 
                    backgroundColor: 'var(--bg-soft)', 
                    color: 'var(--text)', 
                    borderColor: 'var(--border)' 
                  }}
                >
                  {o.product || 'Margin'}
                </span>
              </td>
              <td style={cellStyle}>
                <span 
                  className="fw-bold" 
                  style={{ color: o.type === 'BUY' ? 'var(--green)' : 'var(--red)' }}
                >
                  {o.type}
                </span>
              </td>
              <td className="text-end fw-semibold" style={cellStyle}>{o.qty}</td>
              <td className="text-end" style={cellStyle}>₹{o.price.toFixed(2)}</td>
              <td className="text-end" style={cellStyle}>₹{o.price.toFixed(2)}</td>
              <td className="text-center" style={cellStyle}>
                <span 
                  className="badge" 
                  style={{
                    backgroundColor: o.status === 'COMPLETE' ? 'rgba(12, 169, 117, 0.15)' : 'rgba(255, 138, 101, 0.15)',
                    color: o.status === 'COMPLETE' ? 'var(--green)' : '#ff8a65',
                    border: o.status === 'COMPLETE' ? '1px solid var(--green)' : '1px solid #ff8a65'
                  }}
                >
                  {o.status}
                </span>
              </td>
              <td className="text-center text-secondary" style={{ color: 'var(--text-muted)', ...cellStyle }}>{o.time}</td>
            </tr>
          ))}
          {Array.from({ length: Math.max(0, 10 - orders.length) }).map((_, index) => (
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
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default React.memo(OrderBook);
