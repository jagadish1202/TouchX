import React from 'react';
import { Link } from 'react-router-dom';

export default function LandingHero({ theme }) {
  return (
    <header className="py-5 px-3 text-center position-relative overflow-hidden" style={{ background: theme === 'dark' ? 'radial-gradient(circle at 50% 10%, #162438 0%, #07090e 60%)' : 'radial-gradient(circle at 50% 10%, #e0f2f1 0%, var(--bg-light) 60%)', transition: 'background 0.8s ease' }}>
      <div className="container py-5">
        <span className="badge-teal mb-3 px-3 py-2 text-uppercase letter-spacing-1" style={{ fontSize: '11px', borderRadius: '10px' }}>
          <i className="fa-solid fa-bolt text-primary me-1.5"></i>
          Ultra-Low Latency Execution Engine
        </span>
        
        <h1 className="display-3 fw-extrabold mt-3 mb-3" style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: '3.6rem', lineHeight: '1.15', color: 'var(--text-dark)' }}>
          Unified Terminal for <br />
          <span className="text-primary" style={{ textShadow: theme === 'dark' ? '0 0 30px rgba(0,255,209,0.2)' : 'none' }}>Multi-Broker Trades</span>
        </h1>

        <p className="lead mx-auto mb-5" style={{ maxWidth: '680px', fontSize: '1.1rem', lineHeight: '1.6', color: 'var(--text-medium)' }}>
          Securely link Dhan, Upstox, and Zerodha to one beautiful dashboard. Stream high-speed tickers, execute consolidated order batches, and monitor open positions instantly.
        </p>

        <div className="d-flex justify-content-center gap-3">
          <Link to="/signup" className="btn btn-teal btn-lg px-4 py-3 fs-6">
            Connect Your First Broker
          </Link>
        </div>

        {/* Interactive Screen Mockup */}
        <div className="mt-5 border rounded-4 shadow-lg overflow-hidden mx-auto" style={{ maxWidth: '950px', backgroundColor: '#07090e', borderColor: '#1e293b', boxShadow: '0 20px 50px rgba(0,0,0,0.4)' }}>
          <div className="d-flex align-items-center justify-content-between px-4 py-3 border-bottom" style={{ backgroundColor: '#0d121f', borderColor: 'rgba(255,255,255,0.08)' }}>
            <div className="d-flex gap-2">
              <span className="rounded-circle d-inline-block" style={{ width: '12px', height: '12px', backgroundColor: '#ff3860' }}></span>
              <span className="rounded-circle d-inline-block" style={{ width: '12px', height: '12px', backgroundColor: '#ffb020' }}></span>
              <span className="rounded-circle d-inline-block" style={{ width: '12px', height: '12px', backgroundColor: '#00f5a0' }}></span>
            </div>
            <span className="small" style={{ color: '#94a3b8', letterSpacing: '0.5px' }}>touchxtrade.com/terminal</span>
            <i className="fa-solid fa-arrows-rotate small" style={{ color: '#64748b' }}></i>
          </div>
          
          <div className="p-4 text-start bg-dark bg-opacity-20">
            <div className="row g-3">
              <div className="col-md-4">
                <div className="p-3 border rounded-3" style={{ backgroundColor: '#0d121f', borderColor: 'rgba(255,255,255,0.08)' }}>
                  <span className="badge-teal">LTP Feed</span>
                  <h5 className="mt-2 mb-1 text-white">NIFTY 50</h5>
                  <div className="fs-3 fw-bold text-success pulse-green">******* <span className="small fs-6 fw-normal" style={{ color: '#00f5a0' }}>(***)</span></div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="p-3 border rounded-3" style={{ backgroundColor: '#0d121f', borderColor: 'rgba(255,255,255,0.08)' }}>
                  <span className="badge-teal">Broker Connector</span>
                  <h5 className="mt-2 mb-1 text-white">Active Channel</h5>
                  <div className="fs-5 fw-bold text-white d-flex align-items-center mt-2"><i className="fa-solid fa-key text-success me-2"></i>Token Validated</div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="p-3 border rounded-3" style={{ backgroundColor: '#0d121f', borderColor: 'rgba(255,255,255,0.08)' }}>
                  <span className="badge-teal">Unified Allocation</span>
                  <h5 className="mt-2 mb-1 text-white">Available Capital</h5>
                  <div className="fs-3 fw-bold text-success">₹*******</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
