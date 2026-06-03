import React, { useState, useEffect } from 'react';
import useDhanWebSocket from '../../services/DhanWebSocket';

const NOOP_CALLBACK = () => { };

export default function TickerVisualizer({ selectedSymbol, activeBroker = null }) {
  const isDhanActive = activeBroker &&
    (activeBroker.brokerName?.toLowerCase() === 'dhan' ||
      activeBroker.brokerName?.toLowerCase() === 'mock' ||
      activeBroker.access_token === 'mock' ||
      !activeBroker.access_token ||
      activeBroker.access_token.length < 10) &&
    activeBroker.status === 'active';

  const wsSymbols = React.useMemo(() => {
    if (!selectedSymbol) return [];
    return [{ symbol: selectedSymbol.symbol, exchange: selectedSymbol.exchange }];
  }, [selectedSymbol]);

  const { isConnected } = useDhanWebSocket(
    isDhanActive ? (activeBroker?.access_token || '') : '',
    isDhanActive ? (activeBroker?.client_id || '') : '',
    wsSymbols,
    NOOP_CALLBACK
  );

  return (
    <div className="card border-0 mb-3 p-4" style={{ backgroundColor: '#ffffff', borderRadius: '16px', boxShadow: '0 4px 15px rgba(0,0,0,0.02)', border: '1px solid #f1f5f9' }}>
      <div className="d-flex justify-content-between align-items-center mb-3 pb-3 border-bottom border-light">
        <div>
          <span className="badge text-white fw-bold me-2" style={{ backgroundColor: '#008080', fontSize: '0.75rem' }}>{selectedSymbol.exchange}</span>
          <span className="fs-4 fw-bold text-dark" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{selectedSymbol.symbol}</span>
        </div>
        <div className="text-end">
          <div className={`fs-4 fw-bold ${selectedSymbol.change >= 0 ? 'text-success' : 'text-danger'}`} style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
            ₹{selectedSymbol.ltp.toFixed(2)}
          </div>
          <span className="small text-secondary">
            Change: {selectedSymbol.change >= 0 ? `+${selectedSymbol.change}%` : `${selectedSymbol.change}%`}
          </span>
        </div>
      </div>

      {/* Dynamic Graph visualizer box */}
      <div
        className="d-flex align-items-center justify-content-center"
        style={{
          height: '240px',
          backgroundColor: '#f8fafc',
          borderRadius: '12px',
          border: '1px dashed #cbd5e1',
          position: 'relative'
        }}
      >
        <div className="text-center p-3">
          <i className="fa-solid fa-chart-area display-4 mb-2" style={{ color: '#008080', opacity: 0.7 }}></i>
          <h5 className="text-dark fw-bold" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Live Execution Visualizer</h5>
          <p className="text-muted small mx-auto mb-0" style={{ maxWidth: '400px' }}>
            Real-time interactive chart feed. Track and capture micro price actions for <strong style={{ color: '#008080' }}>{selectedSymbol.symbol}</strong> instantly.
          </p>
        </div>
        <div className="position-absolute bottom-0 end-0 p-2 text-secondary small" style={{ fontSize: '10px' }}>
          <i className="fa-solid fa-circle-nodes me-1" style={{ color: isConnected ? '#008080' : '#ff6b6b' }}></i>
          {isConnected ? 'WebSockets Active' : 'WebSockets Connecting...'}
        </div>
      </div>
    </div>
  );
}
