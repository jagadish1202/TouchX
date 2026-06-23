import React from 'react';

export default function AlgoTouchX() {
  const highlights = [
    {
      title: 'Deploy Built-In Templates',
      desc: 'Select from pre-configured quantitative strategies (e.g. moving average crossovers, range breakouts, pivot point reversals) or build your custom trigger logic.'
    },
    {
      title: 'Single-Click Launch',
      desc: 'Deploy your chosen strategy to live markets instantly with defined lot sizes, stop losses, and target boundaries.'
    },
    {
      title: 'Autonomous Trade Execution',
      desc: 'Once deployed, the AlgoTouchX system monitors real-time market ticks. Orders are dispatched, tracked, and squared off automatically without requiring manual terminal monitoring.'
    }
  ];

  const logs = [
    { time: '10:14:02', text: 'Strategy successfully deployed: EMA Crossover Scalper', type: 'info' },
    { time: '11:05:23', text: 'Condition Triggered: EMA(9) crossed EMA(21) UP', type: 'warning' },
    { time: '11:05:24', text: 'Auto BUY Order executed: 260 Qty NIFTY 24300 CE @ ₹124.50 (Dhan)', type: 'success' },
    { time: '11:12:05', text: 'Target reached: Auto SELL Order executed @ ₹136.20 (PnL: +₹2,340)', type: 'success' }
  ];

  return (
    <div className="py-5 position-relative border-bottom" style={{ borderColor: 'rgba(255, 255, 255, 0.05)' }}>
      <div className="container">
        <div className="row g-5 align-items-center flex-lg-row-reverse">
          {/* Right Column: Descriptions */}
          <div className="col-lg-6 text-start">
            <div className="badge px-3 py-1.5 rounded-pill mb-3" style={{
              backgroundColor: 'rgba(168, 85, 247, 0.12)',
              color: '#c084fc',
              fontSize: '11px',
              fontWeight: '600',
              textTransform: 'uppercase',
              letterSpacing: '0.8px'
            }}>
              Automated Desks
            </div>
            <h2 className="fw-bold fs-1 text-white mb-4" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
              2. AlgoTouchX
            </h2>
            <p className="lead mb-4" style={{ color: '#94a3b8', fontSize: '16.5px', lineHeight: '1.7' }}>
              Bridge analysis and automated execution. AlgoTouchX allows you to select, configure, 
              and deploy high-speed quantitative strategies. Once activated, the system executes trades 
              automatically when your rules align, helping you stick to mechanical rules and bypass emotional delays.
            </p>

            <div className="row g-4">
              {highlights.map((point) => (
                <div className="col-12" key={point.title}>
                  <h5 className="fw-bold text-white mb-1.5" style={{ fontSize: '15px', fontFamily: "'Space Grotesk', sans-serif" }}>
                    {point.title}
                  </h5>
                  <p className="small text-muted mb-0" style={{ lineHeight: '1.5' }}>
                    {point.desc}
                  </p>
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
                overflow: 'hidden'
              }}
            >
              {/* Strategy Header */}
              <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom" style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                <span className="small text-white fw-bold font-monospace" style={{ fontSize: '12px' }}>
                  <i className="fa-solid fa-gears text-purple me-1.5" style={{ color: '#a855f7' }}></i> AlgoTouchX Monitor
                </span>
                <span className="badge bg-success d-flex align-items-center gap-1.5" style={{ fontSize: '9.5px', fontWeight: '600' }}>
                  <span className="position-relative d-flex h-2 w-2" style={{ width: '6px', height: '6px' }}>
                    <span className="animate-ping position-absolute inline-flex h-100 w-100 rounded-circle bg-white opacity-75" style={{ borderRadius: '50%' }}></span>
                    <span className="relative inline-flex rounded-circle bg-white" style={{ borderRadius: '50%', width: '6px', height: '6px' }}></span>
                  </span>
                  DEPLOYED & RUNNING
                </span>
              </div>

              {/* Strategy details card */}
              <div className="p-3 rounded-3 mb-3 text-start" style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)' }}>
                <div className="row g-3">
                  <div className="col-6">
                    <div className="small text-muted" style={{ fontSize: '11px' }}>ACTIVE STRATEGY</div>
                    <div className="fw-bold text-white" style={{ fontSize: '13.5px' }}>EMA Crossover Scalper</div>
                  </div>
                  <div className="col-6">
                    <div className="small text-muted" style={{ fontSize: '11px' }}>TARGET ASSET</div>
                    <div className="fw-bold text-warning" style={{ fontSize: '13.5px' }}>NIFTY INDEX SPOT</div>
                  </div>
                  <div className="col-6 col-sm-4">
                    <div className="small text-muted" style={{ fontSize: '11px' }}>LOT SIZE</div>
                    <div className="fw-bold text-white" style={{ fontSize: '13.5px' }}>4 Lots (260 Qty)</div>
                  </div>
                  <div className="col-6 col-sm-4">
                    <div className="small text-muted" style={{ fontSize: '11px' }}>TRIGGER PARAM</div>
                    <div className="fw-bold text-info" style={{ fontSize: '13.5px' }}>EMA 9 &gt; EMA 21</div>
                  </div>
                  <div className="col-12 col-sm-4">
                    <div className="small text-muted" style={{ fontSize: '11px' }}>TRAILING SL</div>
                    <div className="fw-bold text-white" style={{ fontSize: '13.5px' }}>15 Points</div>
                  </div>
                </div>
              </div>

              {/* Live console logging */}
              <div className="text-start">
                <span className="small text-muted mb-2 d-block font-monospace" style={{ fontSize: '11px' }}>System Execution Logs:</span>
                <div 
                  className="p-3 rounded-3 font-monospace"
                  style={{ 
                    backgroundColor: 'rgba(0, 0, 0, 0.25)', 
                    border: '1px solid rgba(255, 255, 255, 0.04)',
                    fontSize: '11px',
                    lineHeight: '1.65'
                  }}
                >
                  {logs.map((log, index) => {
                    let typeColor = '#64748b';
                    if (log.type === 'success') typeColor = '#10b981';
                    if (log.type === 'warning') typeColor = '#f59e0b';
                    if (log.type === 'info') typeColor = '#3b82f6';
                    return (
                      <div key={index} className="d-flex gap-2 align-items-start mb-1">
                        <span className="text-muted" style={{ flexShrink: 0 }}>[{log.time}]</span>
                        <span style={{ color: typeColor }}>{log.text}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
