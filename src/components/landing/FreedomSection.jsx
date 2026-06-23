import React from 'react';
import logoImg from '../../assets/images/logo2.png';

export default function FreedomSection({ theme = 'dark' }) {
  // 3D Tilt states for the center logo
  const [tilt, setTilt] = React.useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = React.useState(false);
  const containerRef = React.useRef(null);

  const handleMouseMove = (e) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rotateX = ((y - centerY) / centerY) * -15;
    const rotateY = ((x - centerX) / centerX) * 15;
    setTilt({ x: rotateX, y: rotateY });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
    setIsHovered(false);
  };

  const terminalList = [
    {
      icon: "fa-cubes",
      title: "Multi-Broker Workspace",
      desc: "Connect and trade Dhan, Upstox and Zerodha concurrently from one dashboard."
    },
    {
      icon: "fa-table-cells-large",
      title: "Interactive Option Chains",
      desc: "Execute options strategies directly from a tick-by-tick real-time grid."
    },
    {
      icon: "fa-shield-heart",
      title: "Pre-Trade Risk Protections",
      desc: "Active margin safeguards and trade size validation rules built for scalpers."
    }
  ];

  const engineList = [
    {
      icon: "fa-bolt",
      title: "Order Routing",
      desc: "Dispatches order packages in seconds to secure execution priority at the exchange."
    },
    {
      icon: "fa-server",
      title: "Colocated Gateways",
      desc: "Execute orders via dedicated routes physically co-located with broker API."
    },
    {
      icon: "fa-arrows-split-up-and-left",
      title: "Parallel Order Execution",
      desc: "Simultaneously execute orders across multiple accounts and brokers."
    }
  ];

  return (
    <section id="freedom-nexus" className="pt-3 pb-0 position-relative overflow-hidden w-100" style={{
      backgroundColor: 'transparent',
      paddingTop: '60px',
      paddingBottom: '0px'
    }}>
      {/* Dynamic Keyframes */}
      <style>{`
        @keyframes border-glow-flow {
          0%, 100% { border-color: rgba(168, 85, 247, 0.2); box-shadow: 0 0 10px rgba(168, 85, 247, 0.05); }
          50% { border-color: rgba(168, 85, 247, 0.6); box-shadow: 0 0 20px rgba(168, 85, 247, 0.2); }
        }
        @keyframes lightning-spark {
          0%, 100% { transform: scale(1); opacity: 0.8; filter: drop-shadow(0 0 2px rgba(168, 85, 247, 0.4)); }
          50% { transform: scale(1.15); opacity: 1; filter: drop-shadow(0 0 10px rgba(168, 85, 247, 0.9)); }
        }
        @keyframes spin-orbit {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes spin-reverse-slow {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
        @keyframes ambient-glow {
          0%, 100% { transform: scale(1); opacity: 0.15; }
          50% { transform: scale(1.1); opacity: 0.3; }
        }
        .nexus-card {
          background-color: rgba(10, 13, 24, 0.4);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.05);
          border-radius: 16px;
          transition: all 0.3s ease;
        }
        .nexus-card:hover {
          transform: translateY(-2px);
          background-color: rgba(15, 20, 36, 0.6);
          border-color: rgba(34, 211, 238, 0.25);
          box-shadow: 0 8px 30px rgba(0, 0, 0, 0.4);
        }
        .nexus-card-engine {
          animation: border-glow-flow 4s infinite ease-in-out;
        }
        .nexus-card-engine:hover {
          border-color: rgba(168, 85, 247, 0.8) !important;
          box-shadow: 0 8px 30px rgba(168, 85, 247, 0.25) !important;
        }
        .lightning-icon-circle {
          animation: lightning-spark 2s infinite ease-in-out;
        }
        @keyframes auto-tilt-nexus {
          0% { transform: rotateX(0deg) rotateY(0deg) scale(1); }
          25% { transform: rotateX(6deg) rotateY(-6deg) scale(1.02); }
          50% { transform: rotateX(-6deg) rotateY(6deg) scale(1.04); }
          75% { transform: rotateX(6deg) rotateY(6deg) scale(1.02); }
          100% { transform: rotateX(0deg) rotateY(0deg) scale(1); }
        }
        .always-tilt {
          animation: auto-tilt-nexus 6s ease-in-out infinite;
        }
        @keyframes logo-float {
          0%, 100% { transform: translate(-50%, -50%) translateZ(20px); }
          50% { transform: translate(-50%, -50%) translateZ(45px); }
        }
        @keyframes logo-glow-pulse {
          0%, 100% { filter: drop-shadow(0 0 12px rgba(34, 211, 238, 0.45)); }
          50% { filter: drop-shadow(0 0 25px rgba(34, 211, 238, 0.75)); }
        }
      `}</style>

      {/* Background Decorative Blur Blobs */}
      <div style={{
        position: 'absolute',
        width: '500px',
        height: '500px',
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(34, 211, 238, 0.08) 0%, rgba(59, 130, 246, 0.01) 70%)',
        top: '10%',
        left: '-10%',
        filter: 'blur(120px)',
        pointerEvents: 'none',
        zIndex: 1
      }}></div>
      <div style={{
        position: 'absolute',
        width: '500px',
        height: '500px',
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(168, 85, 247, 0.08) 0%, rgba(59, 130, 246, 0.01) 70%)',
        bottom: '10%',
        right: '-10%',
        filter: 'blur(120px)',
        pointerEvents: 'none',
        zIndex: 1
      }}></div>

      <div className="container position-relative" style={{ zIndex: 5 }}>

        {/* The Three-Column Layout */}
        <div className="row g-4 align-items-center mt-3">

          {/* LEFT SIDE: Unified Terminal Capabilities List */}
          <div className="col-lg-4 col-md-6 order-2 order-lg-1">
            <div className="d-flex flex-column gap-3 text-start">
              <h4 className="text-cyan font-monospace fw-bold mb-2 ps-1" style={{ letterSpacing: '0.5px', fontSize: '1.25rem' }}>
                <i className="fa-solid fa-terminal me-2"></i> UNIFIED TERMINAL
              </h4>
              {terminalList.map((item, idx) => (
                <div key={idx} className="nexus-card p-3 d-flex align-items-center gap-3">
                  {/* Icon Circle */}
                  <div className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0" style={{
                    width: '44px',
                    height: '44px',
                    backgroundColor: 'rgba(34, 211, 238, 0.1)',
                    border: '1.5px solid rgba(34, 211, 238, 0.3)',
                    color: '#22d3ee'
                  }}>
                    <i className={`fa-solid ${item.icon} fs-5`}></i>
                  </div>
                  {/* Content Text */}
                  <div>
                    <h6 className="text-white fw-bold mb-1" style={{ fontSize: '14px' }}>{item.title}</h6>
                    <p className="text-muted mb-0" style={{ fontSize: '12px', lineHeight: '1.45' }}>{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* CENTER SIDE: 3D Tilting Logo Hub */}
          <div className="col-lg-4 col-md-12 order-1 order-lg-2 d-flex align-items-center justify-content-center py-4 py-lg-0">
            <div
              ref={containerRef}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              onMouseEnter={() => setIsHovered(true)}
              style={{
                perspective: '1000px',
                cursor: 'pointer',
                zIndex: 10,
                width: '100%',
                maxWidth: '260px'
              }}
            >
              <div
                className={isHovered ? '' : 'always-tilt'}
                style={{
                  transform: isHovered ? `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale(1.08)` : undefined,
                  transformStyle: 'preserve-3d',
                  transition: isHovered ? 'none' : 'transform 0.5s cubic-bezier(0.25, 0.8, 0.25, 1)',
                  backgroundColor: 'transparent',
                  border: 'none',
                  borderRadius: '50%',
                  width: '240px',
                  height: '240px',
                  margin: '0 auto',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative'
                }}>

                {/* SVG Definitions */}
                <svg width="0" height="0">
                  <defs>
                    <linearGradient id="cyan-purple-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#22d3ee" />
                      <stop offset="100%" stopColor="#a855f7" />
                    </linearGradient>
                    <linearGradient id="purple-cyan-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#a855f7" />
                      <stop offset="100%" stopColor="#3b82f6" />
                    </linearGradient>
                    <radialGradient id="hub-glow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="rgba(34, 211, 238, 0.4)" />
                      <stop offset="100%" stopColor="rgba(0,0,0,0)" />
                    </radialGradient>
                  </defs>
                </svg>

                {/* Pulsing Backlit Radial Glow */}
                <div style={{
                  position: 'absolute',
                  width: '180px',
                  height: '180px',
                  borderRadius: '50%',
                  background: 'radial-gradient(circle, rgba(34, 211, 238, 0.2) 0%, rgba(168, 85, 247, 0.05) 50%, rgba(0,0,0,0) 80%)',
                  animation: 'ambient-glow 3s ease-in-out infinite',
                  zIndex: -1
                }}></div>

                {/* Interactive Logo Center */}
                <div style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  width: '200px',
                  height: '200px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                  animation: 'logo-float 4s ease-in-out infinite'
                }}>
                  <img
                    src={logoImg}
                    alt="TouchX"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      animation: 'logo-glow-pulse 3s ease-in-out infinite'
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT SIDE: Low Latency Engine List with Lightning animation */}
          <div className="col-lg-4 col-md-6 order-3 order-lg-3">
            <div className="d-flex flex-column gap-3 text-start">
              <h4 className="text-purple font-monospace fw-bold mb-2 ps-1" style={{ color: '#c084fc', letterSpacing: '0.5px', fontSize: '1.25rem' }}>
                <i className="fa-solid fa-bolt me-2"></i> EXECUTION ENGINE
              </h4>
              {engineList.map((item, idx) => (
                <div key={idx} className="nexus-card nexus-card-engine p-3 d-flex align-items-center gap-3">
                  {/* Icon Circle with lightning spark animation */}
                  <div className="lightning-icon-circle d-flex align-items-center justify-content-center rounded-circle flex-shrink-0" style={{
                    width: '44px',
                    height: '44px',
                    backgroundColor: 'rgba(168, 85, 247, 0.1)',
                    border: '1.5px solid rgba(168, 85, 247, 0.3)',
                    color: '#c084fc'
                  }}>
                    <i className="fa-solid fa-bolt fs-5"></i>
                  </div>
                  {/* Content Text */}
                  <div>
                    <h6 className="text-white fw-bold mb-1" style={{ fontSize: '14px' }}>{item.title}</h6>
                    <p className="text-muted mb-0" style={{ fontSize: '12px', lineHeight: '1.45' }}>{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Quotes */}

        <div className="text-center mb-2 mt-4">
          <div className="d-inline-block px-4 pb-0 pt-0" style={{
            maxWidth: '2000px',
            position: 'relative'
          }}>

            {/* Quote Text */}
            <blockquote className="blockquote mb-0 mt-1">
              <p className="text-white font-monospace mb-2" style={{
                fontSize: '2.5rem',
                fontWeight: '700',
                letterSpacing: '-0.3px',
                background: 'linear-gradient(135deg, #22d3ee 0%, #a855f7 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                lineHeight: '1.4',
                textTransform: 'uppercase'
              }}>
                "Anybody can trade. Everybody can trade."
              </p>
            </blockquote>
          </div>
        </div>

      </div>
    </section>
  );
}
