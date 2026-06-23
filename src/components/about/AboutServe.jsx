import React from 'react';

export default function AboutServe() {
  const servedAudience = [
    { label: "Retail Traders", icon: "fa-user-astronaut" },
    { label: "Active Day Traders", icon: "fa-chart-line" },
    { label: "Swing Traders", icon: "fa-arrow-trend-up" },
    { label: "Options & Futures Traders", icon: "fa-file-invoice-dollar" },
    { label: "Professional Market Participants", icon: "fa-briefcase" },
    { label: "Trading Communities and Educators", icon: "fa-graduation-cap" }
  ];

  return (
    <div className="py-5 position-relative">
      <div className="container position-relative" style={{ zIndex: 5 }}>
        <div className="row g-5 align-items-stretch">
          {/* Who We Serve */}
          <div className="col-lg-6 d-flex flex-column justify-content-between">
            <div>
              <h2 className="fw-bold text-white mb-4 animate-fade-in-up" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                Who We Serve
              </h2>
              <p className="small mb-4 animate-fade-in-up delay-100" style={{ color: '#94a3b8', fontSize: '14.5px', lineHeight: '1.6' }}>
                TouchXTrade is built from the ground up to address the unique needs of various market participants in the Indian financial ecosystem:
              </p>

              <div className="row g-3">
                {servedAudience.map((audience, idx) => {
                  const delayClass = `delay-${(idx + 1) * 100 + 100}`;
                  return (
                    <div className={`col-md-6 animate-fade-in-scale ${delayClass}`} key={idx}>
                      <div 
                        className="p-3.5 h-100 d-flex align-items-center gap-3"
                        style={{
                          backgroundColor: 'rgba(10, 13, 24, 0.45)',
                          border: '1px solid rgba(255, 255, 255, 0.06)',
                          borderRadius: '16px'
                        }}
                      >
                        <div className="d-flex align-items-center justify-content-center rounded-circle" style={{
                          width: '38px',
                          height: '38px',
                          backgroundColor: 'rgba(16, 124, 130, 0.1)',
                          color: '#90cee2',
                          fontSize: '14px',
                          flexShrink: 0
                        }}>
                          <i className={`fa-solid ${audience.icon}`}></i>
                        </div>
                        <span className="fw-semibold text-white small" style={{ fontSize: '13px' }}>
                          {audience.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Our Commitment */}
          <div className="col-lg-6 animate-fade-in-up delay-300">
            <div 
              className="p-5 h-100 d-flex flex-column justify-content-between text-start"
              style={{
                background: 'linear-gradient(135deg, rgba(16, 124, 130, 0.12) 0%, rgba(10, 13, 24, 0.6) 100%)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                border: '1px solid rgba(16, 124, 130, 0.25)',
                borderRadius: '24px',
                boxShadow: '0 10px 30px rgba(16, 124, 130, 0.05)',
                padding: '40px'
              }}
            >
              <div>
                <h2 className="fw-bold text-white mb-4" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                  Our Commitment
                </h2>
                <p className="small mb-3.5" style={{ color: '#94a3b8', fontSize: '14px', lineHeight: '1.7' }}>
                  At TouchXTrade, we believe technology should enhance decision-making—not replace it. We are committed
                  to building a secure, scalable, and user-friendly platform that enables traders to analyze markets with
                  confidence, execute trades efficiently, and practice disciplined risk management.
                </p>
                <p className="small mb-0" style={{ color: '#94a3b8', fontSize: '14px', lineHeight: '1.7' }}>
                  As part of <strong>Adcaps Fincub Future Private Limited</strong>, we continue to innovate and deliver technology
                  solutions that support the evolving needs of India's trading ecosystem.
                </p>
              </div>

              {/* Tagline Footer */}
              <div className="mt-5 pt-4 border-top" style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                <h5 className="mb-0 fw-bold" style={{ 
                  fontFamily: "'Space Grotesk', sans-serif",
                  background: 'linear-gradient(135deg, #90cee2 0%, #a5b4fc 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  fontSize: '15px'
                }}>
                  Analyze Smarter. Trade Faster. Manage Risk Better.
                </h5>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
