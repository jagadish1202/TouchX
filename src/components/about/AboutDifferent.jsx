import React, { useState } from 'react';

export default function AboutDifferent() {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const points = [
    {
      title: "Real-time Market Monitoring",
      icon: "fa-chart-line",
      color: "#06b6d4",
      bg: "rgba(6, 182, 212, 0.08)"
    },
    {
      title: "Advanced Charting & Technical Analysis",
      icon: "fa-chart-area",
      color: "#a855f7",
      bg: "rgba(168, 85, 247, 0.08)"
    },
    {
      title: "Multi-Broker Trade Execution",
      icon: "fa-shuffle",
      color: "#fbbf24",
      bg: "rgba(251, 191, 36, 0.08)"
    },
    {
      title: "Smart Watchlists & Market Insights",
      icon: "fa-list-check",
      color: "#10b981",
      bg: "rgba(16, 185, 129, 0.08)"
    },
    {
      title: "Strategy-Based Decision Support",
      icon: "fa-compass",
      color: "#3b82f6",
      bg: "rgba(59, 130, 246, 0.08)"
    },
    {
      title: "Risk Management Features",
      icon: "fa-shield-halved",
      color: "#ef4444",
      bg: "rgba(239, 68, 68, 0.08)"
    },
    {
      title: "Fast, Secure, & Reliable Performance",
      icon: "fa-bolt",
      color: "#e11d48",
      bg: "rgba(225, 29, 72, 0.08)"
    }
  ];

  return (
    <div className="py-5 position-relative">
      {/* Decorative gradient blob */}
      <div style={{
        position: 'absolute',
        width: '450px',
        height: '450px',
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(168, 85, 247, 0.08) 0%, rgba(59, 130, 246, 0.01) 70%)',
        bottom: '10%',
        right: '5%',
        filter: 'blur(110px)',
        pointerEvents: 'none',
        zIndex: 1
      }}></div>

      <div className="container position-relative" style={{ zIndex: 5 }}>
        {/* Section Header */}
        <div className="text-center mb-5 mx-auto animate-fade-in-up" style={{ maxWidth: '750px' }}>
          <h2 className="fw-extrabold text-white mb-3" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            What Makes TouchXTrade Different?
          </h2>
          <p className="lead" style={{ color: '#94a3b8', fontSize: '1.05rem', lineHeight: '1.6' }}>
            Unlike traditional trading platforms that require users to switch between multiple applications, TouchXTrade
            brings everything together in one place.
          </p>
        </div>

        {/* Responsive Flex / Grid */}
        <div className="row g-4 justify-content-center">
          {points.map((pt, idx) => {
            const isHovered = hoveredIdx === idx;
            const delayClass = `delay-${(idx + 1) * 100}`;
            return (
              <div className={`col-lg-3 col-md-4 col-sm-6 animate-fade-in-scale ${delayClass}`} key={idx}>
                <div 
                  className="p-4 h-100 text-center d-flex flex-column align-items-center justify-content-center"
                  style={{
                    backgroundColor: 'rgba(10, 13, 24, 0.45)',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    border: isHovered ? `1px solid ${pt.color}` : '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: '20px',
                    boxShadow: isHovered ? `0 10px 25px rgba(${idx % 2 === 0 ? '6,182,212' : '168,85,247'}, 0.15)` : '0 4px 15px rgba(0,0,0,0.02)',
                    transform: isHovered ? 'translateY(-8px) scale(1.02)' : 'translateY(0) scale(1)',
                    transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <div className="d-flex align-items-center justify-content-center rounded-circle mb-3.5" style={{
                    width: '54px',
                    height: '54px',
                    backgroundColor: pt.bg,
                    color: pt.color,
                    border: '1.5px solid rgba(255, 255, 255, 0.04)',
                    boxShadow: isHovered ? `0 0 14px ${pt.color}` : 'none',
                    transition: 'all 0.4s ease'
                  }}>
                    <i className={`fa-solid ${pt.icon} fs-4`}></i>
                  </div>
                  <h5 className="fw-semibold text-white mb-0" style={{ 
                    fontFamily: "'Space Grotesk', sans-serif",
                    fontSize: '14.5px',
                    lineHeight: '1.4'
                  }}>
                    {pt.title}
                  </h5>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Note */}
        <div className="mt-5 text-center animate-fade-in-up delay-800">
          <div className="p-4 d-inline-block rounded-4" style={{
            background: 'linear-gradient(135deg, rgba(16, 124, 130, 0.1) 0%, rgba(59, 130, 246, 0.1) 100%)',
            border: '1px solid rgba(16, 124, 130, 0.2)',
            maxWidth: '650px',
          }}>
            <p className="mb-0 small text-white" style={{ letterSpacing: '0.2px', opacity: 0.9 }}>
              <i className="fa-solid fa-circle-nodes me-2" style={{ color: '#90cee2' }}></i>
              This integrated approach helps traders focus on market opportunities instead of managing multiple tools.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
