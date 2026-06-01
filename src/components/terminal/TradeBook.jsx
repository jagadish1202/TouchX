import React from 'react';

function TradeBook({ trades = [], portalFontSize = 14 }) {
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
            <th className="" style={cellStyle}>Trade ID</th>
            <th className="" style={cellStyle}>Symbol Name</th>
            <th className="" style={cellStyle}>Side</th>
            <th className="text-end" style={cellStyle}>Qty</th>
            <th className="text-end" style={cellStyle}>Avg Price</th>
            <th className="text-end" style={cellStyle}>Total Amount</th>
            <th className="text-center" style={cellStyle}>Execution Time</th>
          </tr>
        </thead>
        <tbody>
          {trades.map((t) => (
            <tr key={t.id} style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
              <td className="text-center" style={cellStyle}>
                <input type="checkbox" className="form-check-input" style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }} />
              </td>
              <td className="text-secondary" style={{ fontFamily: 'monospace', color: 'var(--text-muted)', ...cellStyle }}>{t.id}</td>
              <td className="fw-bold" style={{ color: 'var(--text)', ...cellStyle }}>{t.symbol}</td>
              <td style={cellStyle}>
                <span 
                  className="fw-bold" 
                  style={{ color: t.type === 'BUY' ? 'var(--green)' : 'var(--red)' }}
                >
                  {t.type}
                </span>
              </td>
              <td className="text-end fw-semibold" style={cellStyle}>{t.qty}</td>
              <td className="text-end" style={cellStyle}>₹{t.price.toFixed(2)}</td>
              <td className="text-end fw-semibold" style={cellStyle}>₹{(t.qty * t.price).toFixed(2)}</td>
              <td className="text-center text-secondary" style={{ color: 'var(--text-muted)', ...cellStyle }}>{t.time}</td>
            </tr>
          ))}
          {Array.from({ length: Math.max(0, 10 - trades.length) }).map((_, index) => (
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
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default React.memo(TradeBook);

