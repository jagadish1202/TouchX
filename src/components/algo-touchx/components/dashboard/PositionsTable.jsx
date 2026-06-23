import React from 'react';

export default function PositionsTable({ positions }) {
  return (
    <div className="glass-panel" style={{ padding: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Active Open Positions</h3>
        <span className="badge badge-primary" style={{ animation: 'pulse-primary 2s infinite' }}>LIVE PRICING</span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table className="custom-table">
          <thead>
            <tr>
              <th>Instrument</th>
              <th>Type</th>
              <th>Qty</th>
              <th>Entry Price</th>
              <th>LTP</th>
              <th>PnL (INR)</th>
            </tr>
          </thead>
          <tbody>
            {positions.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                  No active open positions.
                </td>
              </tr>
            ) : (
              positions.map(pos => {
                const isProfit = pos.pnl >= 0;
                return (
                  <tr key={pos.id} style={{ transition: 'background-color 0.2s ease' }}>
                    <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{pos.symbol}</td>
                    <td>
                      <span className={`badge ${pos.type === 'BUY' ? 'badge-success' : 'badge-danger'}`} style={{ padding: '2px 8px', fontSize: '0.7rem' }}>
                        {pos.type}
                      </span>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 500 }}>{pos.qty}</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>₹{pos.entry.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', transition: 'color 0.3s ease' }}>
                      ₹{pos.ltp.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style={{
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 700,
                      color: isProfit ? 'var(--success)' : 'var(--danger)',
                      transition: 'color 0.3s ease'
                    }}>
                      {isProfit ? '+' : ''}₹{pos.pnl.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
