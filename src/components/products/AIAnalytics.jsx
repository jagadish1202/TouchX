import React, { useState } from 'react';

export default function AIAnalytics() {
  const [showPopup, setShowPopup] = useState(false);

  const highlights = [
    {
      title: 'Performance Metric Analytics',
      desc: 'Calculate critical statistics like win rates, profit factor ratios, average win-to-loss multipliers, and return metrics automatically.',
      color: '#38bdf8',
      icon: 'fa-chart-pie'
    },
    {
      title: 'Daily Trade Volume Auditor',
      desc: 'Keep track of daily order frequencies, aggregate shares/lot counts traded, and broker commission drains to curb capital erosion.',
      color: '#34d399',
      icon: 'fa-calculator'
    },
    {
      title: 'AI Trading Behavior Insights',
      desc: 'Receive automated notifications summarizing behavioral habits—such as spotting patterns of revenge trading, high-loss periods, or lot-size discrepancies.',
      color: '#f59e0b',
      icon: 'fa-lightbulb'
    }
  ];

  return (
    <div className="py-5 position-relative border-bottom" style={{ borderColor: 'rgba(255, 255, 255, 0.05)' }}>
      <div className="container">
        <div className="row g-5 align-items-center flex-lg-row-reverse">
          {/* Right Column: Descriptions */}
          <div className="col-lg-6 text-start">
            <div className="badge px-3 py-1.5 rounded-pill mb-3" style={{
              backgroundColor: 'rgba(56, 189, 248, 0.12)',
              color: '#38bdf8',
              fontSize: '11px',
              fontWeight: '600',
              textTransform: 'uppercase',
              letterSpacing: '0.8px'
            }}>
              Behavioral Insights
            </div>
            <h2 className="fw-bold fs-1 text-white mb-4" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
              4. AI Analytics
            </h2>
            <p className="lead mb-4" style={{ color: '#94a3b8', fontSize: '16.5px', lineHeight: '1.7' }}>
              Evaluate your trading behavior using machine learning. The AI Analytics dashboard aggregates 
              your trade histories, daily volumes, and win-loss ratios to highlight performance leaks, 
              helping you refine your setups and avoid structural trading errors.
            </p>

            <div className="d-flex flex-column gap-3.5">
              {highlights.map((cat) => (
                <div className="d-flex gap-3 text-start" key={cat.title}>
                  <div className="d-flex align-items-center justify-content-center rounded-3 mt-1" style={{
                    width: '38px',
                    height: '38px',
                    backgroundColor: 'rgba(56, 189, 248, 0.1)',
                    border: `1.5px solid ${cat.color}45`,
                    color: cat.color,
                    flexShrink: 0
                  }}>
                    <i className={`fa-solid ${cat.icon}`}></i>
                  </div>
                  <div>
                    <h5 className="fw-bold text-white mb-1" style={{ fontSize: '14.5px', fontFamily: "'Space Grotesk', sans-serif" }}>
                      {cat.title}
                    </h5>
                    <p className="small text-muted mb-0" style={{ lineHeight: '1.5' }}>
                      {cat.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Left Column: Visual Mockup */}
          <div className="col-lg-6">
            <div 
              className="p-4"
              style={{
                backgroundColor: 'rgba(10, 13, 24, 0.45)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '24px',
                boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
                position: 'relative',
                overflow: 'hidden',
                minHeight: '420px'
              }}
            >
              {/* Over-trade Simulation Popup Overlay */}
              {showPopup && (
                <div 
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    backgroundColor: 'rgba(7, 9, 14, 0.9)',
                    backdropFilter: 'blur(8px)',
                    WebkitBackdropFilter: 'blur(8px)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: '20px',
                    zIndex: 30
                  }}
                >
                  <div 
                    className="p-4 text-center"
                    style={{
                      backgroundColor: '#0d121f',
                      border: '1.5px solid rgba(245, 158, 11, 0.35)',
                      borderRadius: '20px',
                      boxShadow: '0 15px 35px rgba(245, 158, 11, 0.15)',
                      maxWidth: '340px'
                    }}
                  >
                    <div className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3" style={{
                      width: '56px',
                      height: '56px',
                      backgroundColor: 'rgba(245, 158, 11, 0.12)',
                      border: '1.5px solid rgba(245, 158, 11, 0.25)',
                      color: '#f59e0b'
                    }}>
                      <i className="fa-solid fa-triangle-exclamation fs-3"></i>
                    </div>
                    <h4 className="fw-bold text-white mb-2" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>AI Over-Trade Warning!</h4>
                    <p className="text-muted mb-4" style={{ fontSize: '12px', lineHeight: '1.5' }}>
                      You have executed <strong className="text-white font-monospace">18 orders</strong> in the last 60 minutes. Your win rate on orders 11-18 is only <strong className="text-danger font-monospace">22%</strong>. We recommend pausing for 30 minutes to safeguard capital.
                    </p>
                    <div className="d-flex gap-2 justify-content-center">
                      <button 
                        onClick={() => setShowPopup(false)}
                        className="btn btn-warning btn-sm px-3.5 py-2 fw-semibold text-dark"
                        style={{ borderRadius: '8px' }}
                      >
                        Acknowledge & Pause
                      </button>
                      <button 
                        onClick={() => setShowPopup(false)}
                        className="btn btn-outline-secondary btn-sm px-3.5 py-2 fw-semibold text-muted"
                        style={{ borderRadius: '8px', borderColor: 'rgba(255,255,255,0.08)' }}
                      >
                        Ignore
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Fake Dashboard Header */}
              <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom" style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                <span className="small text-white fw-bold font-monospace" style={{ fontSize: '12px' }}>
                  <i className="fa-solid fa-chart-line text-info me-1.5" style={{ color: '#38bdf8' }}></i> AI Performance Center
                </span>
                <span className="badge bg-info text-dark fw-bold" style={{ fontSize: '9px' }}>USER: NJ_TRADER</span>
              </div>

              {/* Statistics Grid */}
              <div className="row g-3 mb-3 text-start">
                <div className="col-6">
                  <div className="p-3 rounded-3" style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.03)' }}>
                    <span className="small text-muted" style={{ fontSize: '10px' }}>NET PNL TODAY</span>
                    <div className="fs-5 fw-bold text-success font-monospace">+₹8,450</div>
                  </div>
                </div>
                <div className="col-6">
                  <div className="p-3 rounded-3" style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.03)' }}>
                    <span className="small text-muted" style={{ fontSize: '10px' }}>WIN RATE STATS</span>
                    <div className="fs-5 fw-bold text-white font-monospace">66.7% <span className="text-muted fs-6 font-sans fw-normal" style={{ fontSize: '10.5px' }}>(12W / 6L)</span></div>
                  </div>
                </div>
                <div className="col-6 col-sm-4">
                  <div className="p-2.5 rounded-3" style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.03)' }}>
                    <span className="small text-muted" style={{ fontSize: '9.5px' }}>DAILY TRADES</span>
                    <div className="fw-bold text-white font-monospace" style={{ fontSize: '13px' }}>18 Orders</div>
                  </div>
                </div>
                <div className="col-6 col-sm-4">
                  <div className="p-2.5 rounded-3" style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.03)' }}>
                    <span className="small text-muted" style={{ fontSize: '9.5px' }}>AVG WIN/LOSS</span>
                    <div className="fw-bold text-white font-monospace" style={{ fontSize: '13px' }}>+1.5K / -850</div>
                  </div>
                </div>
                <div className="col-12 col-sm-4">
                  <div className="p-2.5 rounded-3" style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.03)' }}>
                    <span className="small text-muted" style={{ fontSize: '9.5px' }}>PROFIT FACTOR</span>
                    <div className="fw-bold text-success font-monospace" style={{ fontSize: '13px' }}>1.76</div>
                  </div>
                </div>
              </div>

              {/* AI Insights Card */}
              <div 
                className="p-3 text-start" 
                style={{ 
                  backgroundColor: 'rgba(245, 158, 11, 0.05)', 
                  border: '1px dashed rgba(245, 158, 11, 0.25)', 
                  borderRadius: '16px' 
                }}
              >
                <div className="d-flex align-items-center gap-2 mb-2 text-warning font-monospace" style={{ fontSize: '11px', fontWeight: 'bold' }}>
                  <i className="fa-solid fa-triangle-exclamation"></i>
                  <span>AI JOURNAL RECOMMENDATION</span>
                </div>
                <p className="mb-0 text-muted" style={{ fontSize: '12px', lineHeight: '1.5' }}>
                  "You executed 8 trades between <strong className="text-white font-monospace">1:30 PM &amp; 2:30 PM</strong> today. Win rate dropped by <strong className="text-danger font-monospace">24%</strong> during this hour. Suggestion: Limit exposure during this session."
                </p>
              </div>

              {/* Interactive Popup simulator button */}
              <button 
                onClick={() => setShowPopup(true)} 
                className="btn btn-outline-warning w-100 btn-sm mt-3 py-2 fw-bold font-monospace d-flex align-items-center justify-content-center gap-2"
                style={{ borderRadius: '10px', fontSize: '12.5px', transition: 'all 0.3s ease' }}
              >
                <i className="fa-solid fa-bell"></i>
                Simulate Over-Trade Alert Popup
              </button>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
