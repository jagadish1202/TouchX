import React from 'react';

function Holdings({ holdings = [], portalFontSize = 14 }) {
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
      <table className="table table-hover align-middle mb-0 text-start" style={{ fontSize: `${portalFontSize}px`, color: 'var(--text)', minWidth: '1000px', whiteSpace: 'nowrap' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid var(--border)' }}>
            <th className="text-center" style={{ width: '40px', ...cellStyle }}>
              <input type="checkbox" className="form-check-input" style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }} />
            </th>
            <th className="" style={cellStyle}>Symbol Name</th>
            <th className="text-end" style={cellStyle}>Quantity</th>
            <th className="text-end" style={cellStyle}>Avg Price</th>
            <th className="text-end" style={cellStyle}>LTP</th>
            <th className="text-end" style={cellStyle}>Current Value</th>
            <th className="text-end" style={cellStyle}>Profit / Loss</th>
          </tr>
        </thead>
        <tbody>
          {holdings.map((h) => {
            const currentVal = h.qty * h.currentPrice;
            const pnlColor = h.pnl >= 0 ? 'var(--green)' : 'var(--red)';

            return (
              <tr key={h.id} style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                <td className="text-center" style={cellStyle}>
                  <input type="checkbox" className="form-check-input" style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }} />
                </td>
                <td className="fw-bold" style={{ color: 'var(--text)', ...cellStyle }}>{h.symbol}</td>
                <td className="text-end fw-semibold" style={cellStyle}>{h.qty}</td>
                <td className="text-end" style={cellStyle}>₹{h.avgPrice.toFixed(2)}</td>
                <td className="text-end fw-medium" style={{ color: 'var(--text)', ...cellStyle }}>₹{h.currentPrice.toFixed(2)}</td>
                <td className="text-end fw-semibold" style={cellStyle}>₹{currentVal.toFixed(2)}</td>
                <td className="text-end fw-bold" style={{ color: pnlColor, ...cellStyle }}>
                  ₹{h.pnl.toFixed(2)}
                </td>
              </tr>
            );
          })}
          {Array.from({ length: Math.max(0, 10 - holdings.length) }).map((_, index) => (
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
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default React.memo(Holdings);

