import React from 'react';

export default function WatchlistWidget({ watchlist, selectedSymbol, onSelectSymbol }) {
  return (
    <div className="card border-0 p-4" style={{ backgroundColor: '#ffffff', borderRadius: '16px', boxShadow: '0 4px 15px rgba(0,0,0,0.02)', border: '1px solid #f1f5f9' }}>
      <div className="d-flex justify-content-between align-items-center mb-3 pb-3 border-bottom border-light">
        <span className="fw-bold text-dark fs-6" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Market Watchlist</span>
        <span 
          className="badge fw-semibold" 
          style={{ backgroundColor: '#e0f2f1', color: '#008080', fontSize: '0.75rem' }}
        >
          LTP Live
        </span>
      </div>
      <div className="list-group list-group-flush bg-transparent">
        {watchlist.map(item => {
          const isSelected = selectedSymbol.symbol === item.symbol;
          return (
            <button 
              key={item.id}
              onClick={() => onSelectSymbol(item)}
              className={`list-group-item list-group-item-action bg-transparent border-0 px-2 py-3 d-flex align-items-center justify-content-between rounded-3 mb-1 ${isSelected ? 'bg-light bg-opacity-50' : ''}`}
              style={{
                borderLeft: isSelected ? '4px solid #008080' : '4px solid transparent',
                transition: 'all 0.2s ease'
              }}
            >
              <div>
                <span className="badge bg-secondary text-white btn-sm p-1 small me-2" style={{ fontSize: '10px' }}>{item.exchange}</span>
                <strong className="text-dark fs-6" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{item.symbol}</strong>
              </div>
              <div className="text-end">
                <div className={`fw-bold ${item.change >= 0 ? 'text-success' : 'text-danger'}`} style={{ fontSize: '0.95rem' }}>
                  ₹{item.ltp.toFixed(2)}
                </div>
                <div className="small text-muted" style={{ fontSize: '11px' }}>
                  {item.change >= 0 ? `+${item.change}%` : `${item.change}%`}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
