import React from 'react';

export default function OptionAnalytics() {
  const points = [
    { title: 'Interactive Option Chains', desc: 'Real-time open interest (OI) accumulation tracking, volume spikes, and IV levels for NIFTY, BANKNIFTY, and equities.' },
    { title: 'Payoff Curve Modeler', desc: 'Plot multi-leg option strategies (Spreads, Condors, Butterflies) and calculate exact breakeven spots, max rewards, and max risks.' },
    { title: 'Live Greeks Processor', desc: 'Sub-second calculation of portfolio-wide Delta, Gamma, Theta, and Vega risk exposures, updating dynamically with tick feeds.' }
  ];

  return (
    <div className="py-5 position-relative border-bottom" style={{ borderColor: 'rgba(255, 255, 255, 0.05)' }}>
      <div className="container">
        <div className="row g-5 align-items-center">
          {/* Left Column: Details */}
          <div className="col-lg-6 text-start">
            <div className="badge px-3 py-1.5 rounded-pill mb-3" style={{
              backgroundColor: 'rgba(16, 185, 129, 0.12)',
              color: '#10b981',
              fontSize: '11px',
              fontWeight: '600',
              textTransform: 'uppercase',
              letterSpacing: '0.8px'
            }}>
              Derivative Analytics
            </div>
            <h2 className="fw-bold fs-1 text-white mb-4" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
              3. Option Analytics
            </h2>
            <p className="lead mb-4" style={{ color: '#94a3b8', fontSize: '16.5px', lineHeight: '1.7' }}>
              Design and evaluate strategies with absolute mathematical precision. The TouchX Option Analytics 
              suite provides option writers, scalpers, and hedging desks with visual tools to inspect spot-future 
              relationships and manage complex multi-leg derivative positions.
            </p>

            <div className="d-flex flex-column gap-3.5">
              {points.map((p) => (
                <div key={p.title} className="p-3 rounded-3" style={{ backgroundColor: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.03)' }}>
                  <h5 className="fw-bold text-white mb-1" style={{ fontSize: '14.5px', fontFamily: "'Space Grotesk', sans-serif" }}>{p.title}</h5>
                  <p className="small text-muted mb-0" style={{ lineHeight: '1.45' }}>{p.desc}</p>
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
              <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom" style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                <span className="small text-white fw-bold font-monospace" style={{ fontSize: '12px' }}>Option Payoff Diagram</span>
                <span className="badge bg-success" style={{ fontSize: '9px' }}>Bull Call Spread</span>
              </div>

              {/* Payoff Curve Visual Representation using SVG */}
              <div className="py-2">
                <svg width="100%" height="150" viewBox="0 0 400 150" fill="none" xmlns="http://www.w3.org/2000/svg">
                  {/* Grid Lines */}
                  <line x1="0" y1="75" x2="400" y2="75" stroke="rgba(255, 255, 255, 0.15)" strokeWidth="1" strokeDasharray="4" />
                  <line x1="200" y1="0" x2="200" y2="150" stroke="rgba(255, 255, 255, 0.1)" strokeWidth="1" />
                  
                  {/* Payoff Path */}
                  <path d="M 50 120 L 170 120 L 250 30 L 350 30" stroke="#10b981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  
                  {/* Spot Marker */}
                  <circle cx="210" cy="75" r="4" fill="#22d3ee" />
                  <text x="218" y="72" fill="#22d3ee" fontSize="9.5" fontFamily="monospace" fontWeight="bold">SPOT: 24,312</text>
                  
                  {/* Labels */}
                  <text x="10" y="20" fill="#ef5350" fontSize="9" fontFamily="monospace">Max Risk: -₹3,500</text>
                  <text x="280" y="20" fill="#10b981" fontSize="9" fontFamily="monospace">Max Gain: +₹6,500</text>
                </svg>
              </div>

              {/* Option Chain Snippet */}
              <div className="table-responsive mt-3">
                <table className="table table-borderless table-sm mb-0 text-white font-monospace" style={{ fontSize: '11px' }}>
                  <thead>
                    <tr style={{ color: '#64748b', borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                      <th>CALL OI</th>
                      <th>CALL IV</th>
                      <th className="text-center">STRIKE</th>
                      <th>PUT IV</th>
                      <th>PUT OI</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ backgroundColor: 'rgba(255,255,255,0.02)' }}>
                      <td>12.4L</td>
                      <td>13.2%</td>
                      <td className="text-center text-warning fw-bold">24250</td>
                      <td>14.1%</td>
                      <td>4.2L</td>
                    </tr>
                    <tr style={{ backgroundColor: 'rgba(16, 185, 129, 0.06)' }}>
                      <td className="text-success">18.1L</td>
                      <td>13.5%</td>
                      <td className="text-center text-warning fw-bold">24300</td>
                      <td>14.5%</td>
                      <td>8.6L</td>
                    </tr>
                    <tr style={{ backgroundColor: 'rgba(255,255,255,0.02)' }}>
                      <td>9.5L</td>
                      <td>13.8%</td>
                      <td className="text-center text-warning fw-bold">24350</td>
                      <td className="text-success">15.2L</td>
                      <td>11.4L</td>
                    </tr>
                  </tbody>
                </table>
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
