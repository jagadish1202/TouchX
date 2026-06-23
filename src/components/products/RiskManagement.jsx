import React from 'react';

export default function RiskManagement() {
  const guards = [
    {
      title: 'Daily Maximum Loss Lock',
      desc: 'Enforce strict max drawdown boundaries. Once hit, the platform automatically squares off open exposures and disables buy orders.'
    },
    {
      title: 'Dynamic Order-Size Caps',
      desc: 'Set custom quantity ceilings per transaction to mitigate catastrophic fat-finger errors during high-volatility sessions.'
    },
    {
      title: 'Broker Margin Tracker',
      desc: 'Monitor real-time margin utilization percentages across all connected broker keys in a unified grid, preventing liquidation penalties.'
    }
  ];

  return (
    <div className="py-5 position-relative border-bottom-0">
      <div className="container">
        <div className="row g-5 align-items-center">
          {/* Left Column: Details */}
          <div className="col-lg-6 text-start">
            <div className="badge px-3 py-1.5 rounded-pill mb-3" style={{
              backgroundColor: 'rgba(239, 83, 80, 0.12)',
              color: '#ef5350',
              fontSize: '11px',
              fontWeight: '600',
              textTransform: 'uppercase',
              letterSpacing: '0.8px'
            }}>
              RAT Technology
            </div>
            <h2 className="fw-bold fs-1 text-white mb-4" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
              5. Risk Management System
            </h2>
            <p className="lead mb-4" style={{ color: '#94a3b8', fontSize: '16.5px', lineHeight: '1.7' }}>
              Protect your trading capital. The TouchX Risk Management System (RMS) is powered by our proprietary 
              <strong> RAT (Risk Access Techniques)</strong> engine. RAT is designed to prevent retail traders 
              from over-trading, revenge trading, and taking emotional losses. Define your risk boundaries, and let RAT enforce them.
            </p>

            <div className="d-flex flex-column gap-3.5">
              {guards.map((guard) => (
                <div key={guard.title} className="p-3.5 rounded-3" style={{ backgroundColor: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.03)' }}>
                  <h5 className="fw-bold text-white mb-1.5" style={{ fontSize: '14.5px', fontFamily: "'Space Grotesk', sans-serif" }}>
                    {guard.title}
                  </h5>
                  <p className="small text-muted mb-0" style={{ lineHeight: '1.5' }}>
                    {guard.desc}
                  </p>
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
              {/* Fake UI Panel for RMS Control Center */}
              <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom" style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                <span className="small text-white fw-bold font-monospace" style={{ fontSize: '12px' }}>RAT Guard Dashboard</span>
                <span className="badge bg-success" style={{ fontSize: '9.5px', backgroundColor: 'rgba(0, 191, 165, 0.15)', color: '#00bfa5' }}>RAT: SECURE</span>
              </div>

              {/* Simulated parameters status */}
              <div className="d-flex flex-column gap-3 text-start">
                <div className="p-3 rounded-3" style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.03)' }}>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="small text-muted">Daily Drawdown Guard</span>
                    <span className="badge bg-success" style={{ fontSize: '10px' }}>Active</span>
                  </div>
                  <div className="d-flex justify-content-between align-items-end">
                    <div>
                      <div className="fs-5 fw-bold text-white font-monospace">₹15,000</div>
                      <span className="text-muted" style={{ fontSize: '10px' }}>Max Allowable Loss</span>
                    </div>
                    <div className="text-end">
                      <div className="fs-6 fw-semibold text-success font-monospace">₹0</div>
                      <span className="text-muted" style={{ fontSize: '10px' }}>Current Drawdown</span>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-3" style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.03)' }}>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="small text-muted">Fat Finger Protection</span>
                    <span className="badge bg-success" style={{ fontSize: '10px' }}>Active</span>
                  </div>
                  <div className="d-flex justify-content-between align-items-end">
                    <div>
                      <div className="fs-5 fw-bold text-white font-monospace">1,800 qty</div>
                      <span className="text-muted" style={{ fontSize: '10px' }}>Nifty Max Limit</span>
                    </div>
                    <div className="text-end">
                      <div className="fs-5 fw-bold text-white font-monospace">900 qty</div>
                      <span className="text-muted" style={{ fontSize: '10px' }}>BankNifty Max Limit</span>
                    </div>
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
