import React from 'react';

export default function TouchXTrade() {
  const features = [
    'Concurrently trade through Dhan, Zerodha, Upstox, and more from a single workspace.',
    'Execute quick multi-account order allocations in parallel in less than 15ms.',
    'Configurable hotkeys and ladder trading modules for high-frequency scalpers.',
    'Seamless connection refresh token syncing to bypass login constraints.'
  ];

  return (
    <div className="py-5 position-relative border-bottom" style={{ borderColor: 'rgba(255, 255, 255, 0.05)' }}>
      <div className="container">
        <div className="row g-5 align-items-center">
          {/* Left Column: Descriptions */}
          <div className="col-lg-6 text-start">
            <div className="badge px-3 py-1.5 rounded-pill mb-3" style={{
              backgroundColor: 'rgba(34, 211, 238, 0.12)',
              color: '#22d3ee',
              fontSize: '11px',
              fontWeight: '600',
              textTransform: 'uppercase',
              letterSpacing: '0.8px'
            }}>
              Core Terminal
            </div>
            <h2 className="fw-bold fs-1 text-white mb-4" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
              1. TouchXTrade
            </h2>
            <p className="lead mb-4" style={{ color: '#94a3b8', fontSize: '16.5px', lineHeight: '1.7' }}>
              The ultimate execution dashboard. TouchXTrade integrates directly with major retail stockbrokers 
              via secure OAuth channels. Experience a unified interface designed specifically for derivatives 
              traders, index scalpers, and active retail investors who value speed, layout stability, and execution consistency.
            </p>

            <div className="d-flex flex-column gap-3 mb-4">
              {features.map((feat, i) => (
                <div className="d-flex align-items-start gap-3" key={i}>
                  <div className="d-flex align-items-center justify-content-center rounded-circle mt-1" style={{
                    width: '24px',
                    height: '24px',
                    backgroundColor: 'rgba(34, 211, 238, 0.1)',
                    border: '1px solid rgba(34, 211, 238, 0.25)',
                    color: '#22d3ee',
                    flexShrink: 0
                  }}>
                    <i className="fa-solid fa-check" style={{ fontSize: '11.5px' }}></i>
                  </div>
                  <span style={{ color: '#cbd5e1', fontSize: '14.5px', lineHeight: '1.5' }}>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Visual Mockup */}
          <div className="col-lg-6">
            <div 
              className="p-4"
              style={{
                backgroundColor: 'rgba(10, 13, 24, 0.45)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '24px',
                boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
                position: 'relative',
                overflow: 'hidden'
              }}
            >
              {/* Fake Window Header */}
              <div className="d-flex justify-content-between align-items-center mb-4 pb-2 border-bottom" style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                <div className="d-flex gap-2">
                  <span className="rounded-circle bg-danger" style={{ width: '10px', height: '10px', display: 'inline-block' }}></span>
                  <span className="rounded-circle bg-warning" style={{ width: '10px', height: '10px', display: 'inline-block' }}></span>
                  <span className="rounded-circle bg-success" style={{ width: '10px', height: '10px', display: 'inline-block' }}></span>
                </div>
                <div className="small font-monospace" style={{ color: '#64748b', fontSize: '11px' }}>terminal_execution_v2.0</div>
                <div style={{ width: '38px' }}></div>
              </div>

              {/* Fake Terminal Dashboard Interface */}
              <div className="row g-3">
                <div className="col-8">
                  <div className="p-3 rounded-3 mb-3 text-start" style={{ backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.04)' }}>
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="fw-bold text-white small">NIFTY 50 INDEX</span>
                      <span className="badge bg-success" style={{ fontSize: '10px' }}>+0.84%</span>
                    </div>
                    <div className="font-monospace fs-4 fw-bold text-success">24,312.45</div>
                  </div>
                  <div className="p-3 rounded-3 text-start" style={{ backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.04)' }}>
                    <span className="small text-muted mb-2 d-block">Order Execution Queue</span>
                    <div className="d-flex flex-column gap-2">
                      <div className="d-flex justify-content-between align-items-center p-2 rounded" style={{ backgroundColor: 'rgba(34, 211, 238, 0.05)', borderLeft: '3px solid #22d3ee' }}>
                        <span className="font-monospace text-white" style={{ fontSize: '11.5px' }}>BUY NIFTY 24300 CE</span>
                        <span className="badge bg-info px-2 py-0.5 rounded small" style={{ fontSize: '9px' }}>Dhan</span>
                      </div>
                      <div className="d-flex justify-content-between align-items-center p-2 rounded" style={{ backgroundColor: 'rgba(168, 85, 247, 0.05)', borderLeft: '3px solid #a855f7' }}>
                        <span className="font-monospace text-white" style={{ fontSize: '11.5px' }}>BUY NIFTY 24300 CE</span>
                        <span className="badge bg-primary px-2 py-0.5 rounded small" style={{ fontSize: '9px', backgroundColor: '#a855f7 !important' }}>Zerodha</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-4">
                  <div className="p-3 h-100 rounded-3 text-center d-flex flex-column justify-content-between" style={{ backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.04)' }}>
                    <span className="small text-muted d-block">Position Status</span>
                    <div>
                      <div className="fs-5 fw-bold text-success font-monospace">+₹14,240</div>
                      <span className="text-muted" style={{ fontSize: '10px' }}>Total PNL</span>
                    </div>
                    <button className="btn btn-danger w-100 btn-sm py-1.5 mt-2 fw-semibold" style={{ fontSize: '11.5px', borderRadius: '6px' }}>
                      Square Off All
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
