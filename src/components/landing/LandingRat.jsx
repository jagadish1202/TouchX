import React from 'react';
import RatHeader from './rat/RatHeader';
import RatFeaturesWhy from './rat/RatFeaturesWhy';
import RatConsole from './rat/RatConsole';
import RatSlider from './rat/RatSlider';

export default function LandingRat({ theme }) {
  const isDark = theme === 'dark';

  return (
    <section id="rat-technology" className="py-5 position-relative overflow-hidden" style={{ 
      backgroundColor: 'transparent',
      borderBottom: isDark ? '1px solid rgba(255, 255, 255, 0.06)' : '1px solid rgba(0, 0, 0, 0.06)',
      transition: 'background-color 0.8s ease'
    }}>
      {/* Self-contained animation keyframes style tag */}
      <style>{`
        @keyframes spin-orbit {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes block-pulse {
          0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.35); border-color: rgba(239, 68, 68, 0.4); }
          70% { box-shadow: 0 0 0 10px rgba(239, 68, 68, 0); border-color: rgba(239, 68, 68, 0.15); }
          100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); border-color: rgba(239, 68, 68, 0.15); }
        }
        @keyframes unlock-glow {
          0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.35); border-color: rgba(16, 185, 129, 0.4); }
          70% { box-shadow: 0 0 0 10px rgba(16, 185, 129, 0); border-color: rgba(16, 185, 129, 0.15); }
          100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); border-color: rgba(16, 185, 129, 0.15); }
        }
        @keyframes rat-pulse-glow {
          0% { transform: scale(1); box-shadow: 0 0 15px rgba(6, 182, 212, 0.4); }
          50% { transform: scale(1.04); box-shadow: 0 0 30px rgba(6, 182, 212, 0.7); }
          100% { transform: scale(1); box-shadow: 0 0 15px rgba(6, 182, 212, 0.4); }
        }
        @keyframes tunnel-ring-scale {
          0% { transform: scale(0.6); opacity: 0; }
          50% { opacity: 0.12; }
          100% { transform: scale(1.5); opacity: 0; }
        }
        @keyframes particle-rise {
          0% { transform: translateY(0) scale(1); opacity: 0; }
          10% { opacity: 0.5; }
          90% { opacity: 0.5; }
          100% { transform: translateY(-130px) scale(0.5); opacity: 0; }
        }
        .tunnel-ring {
          position: absolute;
          border: 1px solid #06b6d4;
          border-radius: 50%;
          animation: tunnel-ring-scale 4s linear infinite;
        }
        .rat-particle {
          position: absolute;
          background-color: #06b6d4;
          border-radius: 50%;
          animation: particle-rise infinite linear;
        }
        .rat-divider {
          border-right: 1px solid rgba(255, 255, 255, 0.08);
          padding-right: 2.5rem;
        }
        @media (max-width: 991.98px) {
          .rat-divider {
            border-right: none !important;
            border-bottom: 1px solid rgba(255, 255, 255, 0.08);
            padding-right: 0 !important;
            padding-bottom: 2.5rem;
            margin-bottom: 1.5rem;
          }
        }
        .rat-slider-track {
          display: flex;
          overflow-x: auto;
          scroll-behavior: smooth;
          scroll-snap-type: x mandatory;
          -webkit-overflow-scrolling: touch;
          gap: 1.5rem;
          padding: 1.5rem 0.25rem;
        }
        .rat-slider-track::-webkit-scrollbar {
          display: none;
        }
        .rat-slider-track {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .rat-slider-item {
          flex: 0 0 100%;
          scroll-snap-align: center;
        }
        @media (min-width: 768px) {
          .rat-slider-item {
            flex: 0 0 calc(50% - 0.75rem);
          }
        }
        @media (min-width: 1200px) {
          .rat-slider-item {
            flex: 0 0 calc(33.333% - 1rem);
          }
        }
        .btn-nav-slider:hover {
          background-color: rgba(255, 255, 255, 0.08) !important;
          border-color: rgba(255, 255, 255, 0.15) !important;
        }
        .btn-nav-slider:active {
          transform: scale(0.95);
        }
      `}</style>

      {/* Decorative blurred backgrounds */}
      {isDark && (
        <div style={{
          position: 'absolute',
          width: '400px',
          height: '400px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(6, 182, 212, 0.08) 0%, rgba(59, 130, 246, 0.01) 70%)',
          top: '20%',
          right: '10%',
          filter: 'blur(100px)',
          pointerEvents: 'none',
          zIndex: 1
        }}></div>
      )}

      <div className="container py-5 position-relative" style={{ zIndex: 2 }}>
        <RatHeader isDark={isDark} />

        {/* Tunnel Card & Lists */}
        <div className="row justify-content-center mb-5">
          <div className="col-lg-10">
            <div className="p-4 sm:p-5 position-relative overflow-hidden" style={{
              backgroundColor: isDark ? 'rgba(10, 13, 24, 0.5)' : '#ffffff',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.06)' : '1px solid rgba(0, 0, 0, 0.08)',
              borderRadius: '24px',
              boxShadow: '0 10px 30px rgba(0,0,0,0.1)'
            }}>
              {/* Tunnel rings (visual background) */}
              <div className="absolute inset-0 d-flex align-items-center justify-content-center pointer-events-none" style={{ perspective: '600px' }}>
                {[...Array(5)].map((_, i) => (
                  <div
                    key={i}
                    className="tunnel-ring"
                    style={{
                      width: `${200 + i * 130}px`,
                      height: `${200 + i * 130}px`,
                      animationDelay: `${i * 0.8}s`,
                      borderColor: isDark ? 'rgba(34, 211, 238, 0.06)' : 'rgba(34, 211, 238, 0.12)'
                    }}
                  />
                ))}
              </div>

              {/* Floating particles */}
              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                {[...Array(10)].map((_, i) => (
                  <div
                    key={i}
                    className="rat-particle"
                    style={{
                      left: `${15 + Math.random() * 70}%`,
                      bottom: '10%',
                      animationDelay: `${Math.random() * 3}s`,
                      animationDuration: `${3 + Math.random() * 2}s`,
                      width: `${3 + Math.random() * 3}px`,
                      height: `${3 + Math.random() * 3}px`,
                      opacity: isDark ? 0.2 + Math.random() * 0.3 : 0.4 + Math.random() * 0.3
                    }}
                  />
                ))}
              </div>

              <div className="position-relative" style={{ zIndex: 5 }}>
                <div className="row g-4 g-lg-5 align-items-center">
                  <div className="col-lg-6">
                    <RatFeaturesWhy isDark={isDark} />
                  </div>
                  <div className="col-lg-6">
                    <RatConsole />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <RatSlider isDark={isDark} />
      </div>
    </section>
  );
}
