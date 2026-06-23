import React from 'react';

export default function HeroHeader({ isDark }) {
  return (
    <>
      {/* Centered Heading */}
      <h1 className="display-3 fw-extrabold mt-2 mb-1" style={{
        fontSize: '4.5rem',
        lineHeight: '1.1',
        color: isDark ? '#ffffff' : '#0f172a',
        letterSpacing: '-1.5px',
        maxWidth: '1500px'
      }}>
        <span style={{
          background: 'linear-gradient(135deg, #22d3ee 0%, #3b82f6 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          textShadow: '0 0 35px rgba(34, 211, 238, 0.4)'
        }}>TouchX</span> – Unified Terminal for<br />
        <span style={{
          background: 'linear-gradient(135deg, #a855f7 0%, #3b82f6 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          textShadow: isDark ? '0 0 40px rgba(99,102,241,0.25)' : 'none'
        }}>Multi-Broker Trades</span>
      </h1>

      {/* Centered Description */}
      <p className="lead mt-2 mb-3 mx-auto" style={{
        maxWidth: '1000px',
        fontSize: '1.22rem',
        lineHeight: '1.5',
        color: isDark ? '#cbd5e1' : '#475569'
      }}>
        A common man can enjoy the freedom of trading using proprietary-level tools in a simplified model.
      </p>

      {/* Centered Checklist Benefits */}
      <div className="d-flex flex-wrap justify-content-center gap-4 text-muted pt-1 pb-2 border-top border-secondary border-opacity-10 w-100" style={{ fontSize: '13px', maxWidth: '650px' }}>
        <div className="d-flex align-items-center">
          <i className="fa-regular fa-circle-check text-teal me-2 fs-6"></i>
          <span>individual broker data</span>
        </div>
        <div className="d-flex align-items-center">
          <i className="fa-solid fa-bolt text-teal me-2 fs-6"></i>
          <span>Real-time Data</span>
        </div>
        <div className="d-flex align-items-center">
          <i className="fa-solid fa-shield-halved text-teal me-2 fs-6"></i>
          <span>Secure & Reliable</span>
        </div>
        <div className="d-flex align-items-center">
          <i className="fa-solid fa-chart-line text-teal me-2 fs-6"></i>
          <span>99.99% Uptime</span>
        </div>
      </div>
    </>
  );
}
