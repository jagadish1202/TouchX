import React from 'react';

export default function TickerStatusBar({ tickerPrices }) {
  return (
    <section style={{
      borderTop: '1px solid var(--border-color)',
      borderBottom: '1px solid var(--border-color)',
      background: 'rgba(15, 23, 42, 0.02)',
      padding: '16px 0',
      overflow: 'hidden',
      position: 'relative',
      zIndex: 5
    }}>
      <div style={{
        display: 'flex',
        whiteSpace: 'nowrap',
        width: 'max-content',
        animation: 'ticker 25s linear infinite'
      }}>
        {/* List items doubled for looping */}
        {Array(2).fill(0).map((_, groupIdx) => (
          <div key={groupIdx} style={{ display: 'inline-flex', gap: '48px', paddingRight: '48px' }}>
            {Object.entries(tickerPrices).map(([key, data]) => (
              <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)', textTransform: 'uppercase' }}>{key}</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>₹{data.price.toLocaleString()}</span>
                <span style={{
                  color: data.isUp ? 'var(--success)' : 'var(--danger)',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center'
                }}>
                  {data.isUp ? '▲' : '▼'} {data.change}%
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
