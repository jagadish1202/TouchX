import React, { useState } from 'react';

export default function AboutValues() {
  const [hoveredCard, setHoveredCard] = useState(null);

  const values = [
    {
      id: "val-1",
      title: "Innovation",
      desc: "We continuously build technology that simplifies complex trading workflows.",
      icon: "fa-rocket",
      glow: "rgba(16, 124, 130, 0.2)"
    },
    {
      id: "val-2",
      title: "Transparency",
      desc: "We believe in providing clear insights and reliable information to support better trading decisions.",
      icon: "fa-binoculars",
      glow: "rgba(59, 130, 246, 0.2)"
    },
    {
      id: "val-3",
      title: "Reliability",
      desc: "Our platform is designed for speed, stability, and consistent performance during market hours.",
      icon: "fa-server",
      glow: "rgba(168, 85, 247, 0.2)"
    },
    {
      id: "val-4",
      title: "Customer Success",
      desc: "Every feature we develop is focused on helping traders improve their trading experience and make more informed decisions.",
      icon: "fa-users",
      glow: "rgba(251, 191, 36, 0.2)"
    }
  ];

  return (
    <div className="py-5 position-relative">
      <div className="container position-relative" style={{ zIndex: 5 }}>
        {/* Header */}
        <div className="text-center mb-5 mx-auto animate-fade-in-up" style={{ maxWidth: '750px' }}>
          <h2 className="fw-extrabold text-white mb-3" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            Our Core Values
          </h2>
          <p className="lead" style={{ color: '#94a3b8', fontSize: '1.05rem' }}>
            The principles that guide our product engineering and customer commitment.
          </p>
        </div>

        {/* Values Grid */}
        <div className="row g-4 justify-content-center">
          {values.map((v, idx) => {
            const isHovered = hoveredCard === v.id;
            const delayClass = `delay-${(idx + 1) * 100}`;
            return (
              <div className={`col-lg-3 col-md-6 animate-fade-in-up ${delayClass}`} key={v.id}>
                <div 
                  className="p-4.5 h-100 text-start d-flex flex-column justify-content-between"
                  style={{
                    backgroundColor: 'rgba(10, 13, 24, 0.45)',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    border: isHovered ? '1px solid rgba(255, 255, 255, 0.15)' : '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: '20px',
                    boxShadow: isHovered ? `0 12px 30px -5px ${v.glow}` : '0 4px 10px rgba(0,0,0,0.01)',
                    transform: isHovered ? 'translateY(-6px)' : 'translateY(0)',
                    transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                    padding: '30px'
                  }}
                  onMouseEnter={() => setHoveredCard(v.id)}
                  onMouseLeave={() => setHoveredCard(null)}
                >
                  <div>
                    <div className="d-flex align-items-center justify-content-center rounded-circle mb-4" style={{
                      width: '48px',
                      height: '48px',
                      backgroundColor: 'rgba(255, 255, 255, 0.04)',
                      border: '1.5px solid rgba(255, 255, 255, 0.08)',
                      color: '#94a3b8'
                    }}>
                      <i className={`fa-solid ${v.icon} fs-5`}></i>
                    </div>
                    <h4 className="fw-bold text-white mb-3" style={{ 
                      fontFamily: "'Space Grotesk', sans-serif",
                      fontSize: '1.25rem' 
                    }}>
                      {v.title}
                    </h4>
                    <p className="small mb-0" style={{ 
                      color: '#94a3b8', 
                      fontSize: '13.5px', 
                      lineHeight: '1.6' 
                    }}>
                      {v.desc}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
