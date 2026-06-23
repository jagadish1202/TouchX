import React from 'react';
import logoImg from '../../assets/images/logo2.png';

export default function FreedomCenterSection({ theme = 'dark' }) {

  const logoRef = React.useRef(null);

  React.useEffect(() => {
    let animationFrameId;
    let startTime = null;

    const animate = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      
      // Rotate 360 degrees every 8 seconds (8000ms), wrapped to [0, 360)
      const angle = ((elapsed / 8000) * 360) % 360;
      const rad = (angle * Math.PI) / 180;

      // Calculate cos to check if the back of the logo is facing the viewer (cosVal < 0)
      const cosVal = Math.cos(rad);
      const scaleX = Math.abs(cosVal);

      // Flip scaleX when back-facing (cosVal < 0) to prevent text mirroring
      const finalScaleX = cosVal >= 0 ? (0.35 + scaleX * 0.65) : -(0.35 + scaleX * 0.65);

      // Slight breathing
      const scale = 1 + Math.sin(rad * 2) * 0.04;

      // Fake tilt
      const rotateX = 12 + Math.sin(rad) * 6;

      if (logoRef.current) {
        logoRef.current.style.transform = `
          rotateX(${rotateX}deg)
          rotateY(${angle}deg)
          scale(${scale})
          scaleX(${finalScaleX})
        `;
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <section id="freedom-nexus-center" className="pb-0 position-relative overflow-hidden" style={{
      backgroundColor: 'transparent',
      paddingTop: '0px !important',
      paddingBottom: '0px !important',
      marginTop: '40px'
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

        .spin-cw {
          transform-origin: 400px 160px;
          animation: spin-orbit 25s linear infinite;
        }
        .spin-ccw {
          transform-origin: 400px 160px;
          animation: spin-reverse-slow 15s linear infinite;
        }
        .circuit-line {
          stroke: rgba(34, 211, 238, 0.12);
          stroke-width: 1.5;
          stroke-linecap: round;
          stroke-linejoin: round;
          fill: none;
        }
        .circuit-glow-line {
          stroke: #22d3ee;
          stroke-width: 1.5;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-dasharray: 40 160;
          fill: none;
          animation: circuit-flow 6s linear infinite;
        }
        .circuit-glow-line-delayed {
          stroke: #22d3ee;
          stroke-width: 1.5;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-dasharray: 30 130;
          fill: none;
          animation: circuit-flow 5s linear infinite;
          animation-delay: -2.5s;
        }
        @keyframes circuit-flow {
          0% { stroke-dashoffset: 200; }
          100% { stroke-dashoffset: -200; }
        }

        /* 3D Scene */
        .scene {
          perspective: 1500px;
          display: flex;
          justify-content: center;
          align-items: center;
          width: 240px;
          height: 240px;
          margin: 0 auto;
        }

        /* Logo Container */
        .logo-box {
          position: relative;
          width: 220px;
          height: 220px;
          transform-style: preserve-3d;
          will-change: transform;
          transition: none !important;
          backface-visibility: visible !important;
        }

        /* Logo Styling */
        .logo-box img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          display: block;
          transition: none !important;
          backface-visibility: visible !important;
        }
      `}</style>


      <div className="container position-relative" style={{ zIndex: 5 }}>

        {/* Tilting Logo Centered with circuit HUD background */}
        <div className="d-flex align-items-center justify-content-center py-2 mb-0 position-relative" style={{
          height: '300px',
          width: '100%',
          maxWidth: '850px',
          margin: '0 auto',
        }}>

          {/* Circuit HUD SVG Background */}
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            zIndex: 1,
            pointerEvents: 'none'
          }}>
            <svg width="100%" height="100%" viewBox="0 0 800 320" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ display: 'block' }}>
              <defs>
                <linearGradient id="cyan-purple-grad-center" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="100%" stopColor="#a855f7" />
                </linearGradient>
                <filter id="svg-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* HUD Rings (Centered at 400, 160) */}

              {/* Ring 1 - Inner dotted ring */}
              {/* <circle cx="400" cy="160" r="85" stroke="rgba(34, 211, 238, 0.4)" strokeWidth="1.5" strokeDasharray="5 10" fill="none" className="spin-cw" /> */}

              {/* Ring 2 - Segmented thick arcs */}
              {/* <circle cx="400" cy="160" r="100" stroke="rgba(34, 211, 238, 0.6)" strokeWidth="4" strokeDasharray="120 180" fill="none" className="spin-ccw" filter="url(#svg-glow)" />
              <circle cx="400" cy="160" r="100" stroke="rgba(168, 85, 247, 0.5)" strokeWidth="4" strokeDasharray="60 240" fill="none" className="spin-ccw" style={{ animationDelay: '-3s' }} filter="url(#svg-glow)" /> */}

              {/* Ring 3 - Outer fine dashed ring */}
              {/* <circle cx="400" cy="160" r="115" stroke="rgba(34, 211, 238, 0.5)" strokeWidth="1" strokeDasharray="180 30 10 30" fill="none" className="spin-cw" /> */}

              {/* Ring 4 - Intermittent circular tracks (Outer dots) */}
              {/* <circle cx="400" cy="160" r="130" stroke="rgba(255, 255, 255, 0.1)" strokeWidth="1" strokeDasharray="5 45" fill="none" className="spin-ccw" /> */}

            </svg>
          </div>

          {/* 3D Rotating Logo Container */}
          <div className="scene" style={{ zIndex: 10 }}>
            <div className="logo-box" ref={logoRef}>
              <img src={logoImg} alt="TouchX Logo" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
