import React from 'react';

export default function AboutVisionMission() {
  const missionItems = [
    "Deliver real-time market intelligence through a unified platform.",
    "Simplify trade execution with secure multi-broker connectivity.",
    "Help traders reduce avoidable risks using structured analysis and risk management tools.",
    "Make professional-grade trading technology accessible and affordable."
  ];

  return (
    <div className="py-5 position-relative">
      <div className="container position-relative" style={{ zIndex: 5 }}>
        <div className="row g-4 align-items-stretch">
          {/* Vision Card */}
          <div className="col-lg-6 animate-fade-in-up delay-100">
            <div 
              className="p-5 h-100 text-start d-flex flex-column justify-content-between"
              style={{
                backgroundColor: 'rgba(10, 13, 24, 0.45)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                borderRadius: '24px',
                boxShadow: '0 10px 30px rgba(0,0,0,0.1)'
              }}
            >
              <div>
                <div className="d-flex align-items-center justify-content-center rounded-circle mb-4" style={{
                  width: '56px',
                  height: '56px',
                  backgroundColor: 'rgba(59, 130, 246, 0.1)',
                  border: '1.5px solid rgba(59, 130, 246, 0.2)',
                  color: '#60a5fa'
                }}>
                  <i className="fa-solid fa-eye fs-4"></i>
                </div>
                <h2 className="fw-bold text-white mb-3" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                  Our Vision
                </h2>
                <p className="lead" style={{ color: '#94a3b8', fontSize: '1.1rem', lineHeight: '1.7' }}>
                  To become India's most trusted trading technology platform by enabling every trader with intelligent
                  analytics, seamless execution, and disciplined risk management.
                </p>
              </div>
            </div>
          </div>

          {/* Mission Card */}
          <div className="col-lg-6 animate-fade-in-up delay-300">
            <div 
              className="p-5 h-100 text-start d-flex flex-column justify-content-between"
              style={{
                backgroundColor: 'rgba(10, 13, 24, 0.45)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                borderRadius: '24px',
                boxShadow: '0 10px 30px rgba(0,0,0,0.1)'
              }}
            >
              <div>
                <div className="d-flex align-items-center justify-content-center rounded-circle mb-4" style={{
                  width: '56px',
                  height: '56px',
                  backgroundColor: 'rgba(16, 124, 130, 0.1)',
                  border: '1.5px solid rgba(16, 124, 130, 0.2)',
                  color: '#90cee2'
                }}>
                  <i className="fa-solid fa-bullseye fs-4"></i>
                </div>
                <h2 className="fw-bold text-white mb-3" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                  Our Mission
                </h2>
                <ul className="list-unstyled mb-0 d-flex flex-column gap-3">
                  {missionItems.map((item, idx) => (
                    <li key={idx} className="d-flex align-items-start gap-3">
                      <div className="mt-1.5" style={{ minWidth: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#117c82ff' }}></div>
                      <span style={{ color: '#94a3b8', fontSize: '1rem', lineHeight: '1.5' }}>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
