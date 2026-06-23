import React from 'react';

export default function TransactionsTable({ transactions }) {
  return (
    <div className="glass-panel" style={{ padding: '24px' }}>
      <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '20px' }}>Recent Transactions</h3>

      <div style={{ overflowX: 'auto' }}>
        <table className="custom-table">
          <thead>
            <tr>
              <th>Tx ID</th>
              <th>Type</th>
              <th>Amount (INR)</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {transactions.length === 0 ? (
              <tr>
                <td colSpan="5" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                  No recent transactions.
                </td>
              </tr>
            ) : (
              transactions.map(tx => (
                <tr key={tx.id}>
                  <td style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>{tx.id}</td>
                  <td>{tx.type}</td>
                  <td style={{
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 700,
                    color: tx.amount >= 0 ? 'var(--success)' : 'var(--danger)'
                  }}>
                    {tx.amount >= 0 ? '+' : ''}₹{tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                  <td>
                    <span className="badge badge-success" style={{ padding: '2px 8px', fontSize: '0.7rem' }}>
                      {tx.status}
                    </span>
                  </td>
                  <td>{tx.date}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
