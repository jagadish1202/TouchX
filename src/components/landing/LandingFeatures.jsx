import React from 'react';

export default function LandingFeatures() {
  return (
    <section id="features" className="py-5 border-top border-bottom" style={{ backgroundColor: 'var(--bg-white)', borderColor: 'var(--border)', transition: 'background-color 0.8s ease, border-color 0.8s ease' }}>
      <div className="container py-4">
        <div className="text-center mb-5">
          <h2 className="fw-bold fs-1" style={{ color: 'var(--text-dark)' }}>Uncompromising Trading Performance</h2>
          <p style={{ color: 'var(--text-medium)' }}>Engineered specifically for active retail traders and high-frequency execution pipelines.</p>
        </div>
        <div className="row g-4">
          <div className="col-md-4">
            <div className="card-premium p-4 h-100" style={{ backgroundColor: 'var(--bg-light)', borderColor: 'var(--border)' }}>
              <div className="fs-1 text-primary mb-3"><i className="fa-solid fa-shield-halved"></i></div>
              <h4 className="fw-bold mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif', color: 'var(--text-dark)' }}>Secure Credential Vault</h4>
              <p className="small leading-relaxed" style={{ lineHeight: '1.5', color: 'var(--text-medium)' }}>Your broker API secrets are fully encrypted client-side using AES-256-GCM envelope cryptography. We never store raw API passwords or trading credentials on our servers.</p>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card-premium p-4 h-100" style={{ backgroundColor: 'var(--bg-light)', borderColor: 'var(--border)' }}>
              <div className="fs-1 text-primary mb-3"><i className="fa-solid fa-arrows-split-up-and-left"></i></div>
              <h4 className="fw-bold mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif', color: 'var(--text-dark)' }}>Aggregated Order Dispatch</h4>
              <p className="small leading-relaxed" style={{ lineHeight: '1.5', color: 'var(--text-medium)' }}>Route orders to Zerodha, Dhan, or Upstox with one click. Distribute your order parameters proportionately, or split executions to optimize tax liabilities.</p>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card-premium p-4 h-100" style={{ backgroundColor: 'var(--bg-light)', borderColor: 'var(--border)' }}>
              <div className="fs-1 text-primary mb-3"><i className="fa-solid fa-clock-rotate-left"></i></div>
              <h4 className="fw-bold mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif', color: 'var(--text-dark)' }}>Tick-by-Tick Market Feed</h4>
              <p className="small leading-relaxed" style={{ lineHeight: '1.5', color: 'var(--text-medium)' }}>Stream high-frequency market updates with event-driven tick processing designed for scalpers and active derivatives traders.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
