import React from 'react';
import mockupVideo from '../../../assets/videos/hero_mockup_video.mp4';
import logoImg from '../../../assets/images/logo_icon1.png';

export default function HeroMockup() {
  const videoRef = React.useRef(null);
  const [isPlaying, setIsPlaying] = React.useState(true);
  const isExplicitlyPaused = React.useRef(false);

  React.useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let isMounted = true;

    // Explicitly set DOM properties to bypass React hydration bugs
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute('webkit-playsinline', 'true');
    video.setAttribute('preload', 'auto');

    const playVideo = () => {
      if (video && video.paused && !isExplicitlyPaused.current) {
        video.play().catch(err => {
          // Silent catch for autoplay restrictions
        });
      }
    };

    // Attempt immediate autoplay on load
    playVideo();

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => {
      setIsPlaying(false);
      if (isMounted && !isExplicitlyPaused.current) {
        setTimeout(() => {
          if (isMounted && video && video.paused && !isExplicitlyPaused.current) {
            video.play().catch(() => {});
          }
        }, 200);
      }
    };

    // Tab visibility handling
    const handleVisibilityChange = () => {
      if (isMounted && document.visibilityState === 'visible' && !isExplicitlyPaused.current) {
        playVideo();
      }
    };

    const handleFocus = () => {
      if (isMounted && !isExplicitlyPaused.current) {
        playVideo();
      }
    };

    // User gesture interaction unlocker
    const unlockAutoplay = () => {
      if (isMounted && video && video.paused && !isExplicitlyPaused.current) {
        video.play()
          .then(() => {
            // Playback started successfully, remove one-time unlock listeners
            document.removeEventListener('click', unlockAutoplay);
            document.removeEventListener('touchstart', unlockAutoplay);
            document.removeEventListener('scroll', unlockAutoplay);
          })
          .catch(() => { });
      }
    };

    const handleEnded = () => {
      if (isMounted && video && !isExplicitlyPaused.current) {
        video.currentTime = 0;
        video.play().catch(() => {});
      }
    };

    const handleCanPlay = () => {
      if (isMounted && !isExplicitlyPaused.current) {
        playVideo();
      }
    };

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('canplay', handleCanPlay);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pageshow', handleFocus);
    document.addEventListener('click', unlockAutoplay);
    document.addEventListener('touchstart', unlockAutoplay);
    document.addEventListener('scroll', unlockAutoplay);

    return () => {
      isMounted = false;
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('canplay', handleCanPlay);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pageshow', handleFocus);
      document.removeEventListener('click', unlockAutoplay);
      document.removeEventListener('touchstart', unlockAutoplay);
      document.removeEventListener('scroll', unlockAutoplay);
    };
  }, []);

  const togglePlayPause = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      isExplicitlyPaused.current = false;
      video.play().catch(err => {
        console.warn("Play failed:", err);
      });
    } else {
      isExplicitlyPaused.current = true;
      video.pause();
    }
  };

  return (
    <div className="row justify-content-center mt-5 pt-2">
      <div className="col-lg-12 position-relative d-flex flex-column align-items-center">
        {/* Dynamic Keyframes and Styles */}
        <style>{`
          @keyframes spin-cw {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          @keyframes spin-ccw {
            from { transform: rotate(360deg); }
            to { transform: rotate(0deg); }
          }
          @keyframes core-pulse {
            0%, 100% { transform: scale(1); filter: drop-shadow(0 0 10px rgba(34, 211, 238, 0.3)); }
            50% { transform: scale(1.05); filter: drop-shadow(0 0 25px rgba(34, 211, 238, 0.6)); }
          }
          @keyframes laser-flow {
            0% { stroke-dashoffset: 160; }
            100% { stroke-dashoffset: -160; }
          }
          
          .hud-diagram-container {
            position: relative;
            width: 100%;
            max-width: 1100px;
            height: 380px;
            margin: 50px auto 10px auto;
          }
          .hud-core-ring-1 {
            animation: spin-cw 20s linear infinite;
            transform-origin: center;
          }
          .hud-core-ring-2 {
            animation: spin-ccw 12s linear infinite;
            transform-origin: center;
          }
          .hud-core-ring-3 {
            animation: spin-cw 8s linear infinite;
            transform-origin: center;
          }
          
          /* Glassmorphic Telemetry Cards */
          .telemetry-card {
            width: 245px;
            background: rgba(10, 13, 24, 0.65);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            border: 1px solid rgba(255, 255, 255, 0.05);
            border-radius: 16px;
            padding: 20px;
            transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);
            position: absolute;
            z-index: 10;
          }
          .telemetry-card::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 3px;
            border-radius: 16px 16px 0 0;
            opacity: 0.8;
          }
          
          /* Accent Border Colors */
          .card-cyan::before { background: linear-gradient(90deg, #22d3ee, #06b6d4); }
          .card-purple::before { background: linear-gradient(90deg, #c084fc, #a855f7); }
          .card-emerald::before { background: linear-gradient(90deg, #34d399, #10b981); }
          .card-amber::before { background: linear-gradient(90deg, #fbbf24, #f59e0b); }
          
          /* Hover Actions */
          .telemetry-card:hover {
            transform: translateY(-8px);
            background: rgba(15, 20, 36, 0.8);
          }
          .card-cyan:hover {
            border-color: rgba(34, 211, 238, 0.3);
            box-shadow: 0 20px 45px rgba(34, 211, 238, 0.15);
          }
          .card-purple:hover {
            border-color: rgba(168, 85, 247, 0.3);
            box-shadow: 0 20px 45px rgba(168, 85, 247, 0.15);
          }
          .card-emerald:hover {
            border-color: rgba(16, 185, 129, 0.3);
            box-shadow: 0 20px 45px rgba(16, 185, 129, 0.15);
          }
          .card-amber:hover {
            border-color: rgba(245, 158, 11, 0.3);
            box-shadow: 0 20px 45px rgba(245, 158, 11, 0.15);
          }
          
          @media (max-width: 991px) {
            .hud-diagram-container {
              height: auto;
              display: flex;
              flex-direction: column;
              align-items: center;
              gap: 24px;
              margin-top: 40px;
            }
            .hud-svg-lines {
              display: none;
            }
            .telemetry-card {
              position: static !important;
              width: 100%;
              max-width: 480px;
            }
            .hud-core-wrapper {
              position: static !important;
              transform: none !important;
              margin-bottom: 20px;
            }
          }
        `}</style>

        {/* Monitor Screen Frame */}
        <div style={{
          width: '100%',
          maxWidth: '900px',
          aspectRatio: '16/9',
          background: 'linear-gradient(135deg, #f4f4f5 0%, #cfd6df 50%, #8a95a5 100%)',
          borderRadius: '20px',
          padding: '10px 10px 14px 10px',
          boxShadow: '0 25px 70px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, 0.35)',
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          flexDirection: 'column'
        }}>
          {/* Inner Screen Area */}
          <div style={{
            flex: 1,
            width: '100%',
            overflow: 'hidden',
            borderRadius: '10px',
            backgroundColor: '#000000',
            position: 'relative',
            boxShadow: 'inset 0 0 20px rgba(0,0,0,0.8)'
          }}>
            <video
              ref={videoRef}
              src={mockupVideo}
              autoPlay
              loop
              muted
              playsInline
              onClick={togglePlayPause}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
                cursor: 'pointer'
              }}
            />
            {/* Play/Pause Button */}
            <button
              onClick={togglePlayPause}
              style={{
                position: 'absolute',
                bottom: '16px',
                right: '16px',
                width: '42px',
                height: '42px',
                borderRadius: '50%',
                backgroundColor: 'rgba(10, 13, 24, 0.7)',
                backdropFilter: 'blur(8px)',
                WebkitBackdropFilter: 'blur(8px)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: isPlaying ? '#22d3ee' : '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                zIndex: 10,
                outline: 'none',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.05)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.1)';
                e.currentTarget.style.borderColor = '#22d3ee';
                e.currentTarget.style.boxShadow = '0 0 15px rgba(34, 211, 238, 0.4), 0 4px 12px rgba(0, 0, 0, 0.4)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)';
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.05)';
              }}
              title={isPlaying ? 'Pause Video' : 'Play Video'}
            >
              <i
                className={`fa-solid ${isPlaying ? 'fa-pause' : 'fa-play'}`}
                style={{
                  fontSize: '14px',
                  marginLeft: isPlaying ? '0px' : '2px'
                }}
              />
            </button>
          </div>
        </div>

        {/* Monitor Neck/Stand */}
        <div style={{
          width: '70px',
          height: '90px',
          background: 'linear-gradient(90deg, #8a95a5 0%, #cfd6df 25%, #f3f5f7 50%, #cfd6df 75%, #8a95a5 100%)',
          borderLeft: '1px solid rgba(255,255,255,0.05)',
          borderRight: '1px solid rgba(255,255,255,0.05)',
          zIndex: 1,
          marginTop: '-4px',
          position: 'relative',
          clipPath: 'polygon(12% 0%, 88% 0%, 100% 100%, 0% 100%)'
        }}></div>

        {/* Monitor Base */}
        <div style={{
          width: '260px',
          height: '12px',
          background: 'linear-gradient(180deg, #cfd6df 0%, #7c8899 100%)',
          borderRadius: '4px 4px 1px 1px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.1)',
          zIndex: 1,
          position: 'relative',
          clipPath: 'polygon(8% 0%, 92% 0%, 100% 100%, 0% 100%)'
        }}></div>

        {/* Table/Stand reflection shadow */}
        <div style={{
          width: '380px',
          height: '24px',
          background: 'radial-gradient(ellipse, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0) 70%)',
          marginTop: '-6px',
          filter: 'blur(3px)',
          zIndex: 0
        }}></div>

        {/* Holographic Command HUD Diagram */}
        <div className="hud-diagram-container">

          {/* SVG Laser Fans & Connecting Paths (Desktop layout) */}
          <svg className="hud-svg-lines" viewBox="0 0 1000 350" fill="none" xmlns="http://www.w3.org/2000/svg" style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: 1
          }}>
            <defs>
              {/* Laser gradients */}
              <linearGradient id="laser-grad-cyan" x1="500" y1="50" x2="125" y2="210" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="rgba(34, 211, 238, 0)" />
                <stop offset="50%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="rgba(34, 211, 238, 0)" />
              </linearGradient>
              <linearGradient id="laser-grad-purple" x1="500" y1="50" x2="375" y2="210" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="rgba(168, 85, 247, 0)" />
                <stop offset="50%" stopColor="#a855f7" />
                <stop offset="100%" stopColor="rgba(168, 85, 247, 0)" />
              </linearGradient>
              <linearGradient id="laser-grad-emerald" x1="500" y1="50" x2="625" y2="210" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="rgba(16, 185, 129, 0)" />
                <stop offset="50%" stopColor="#10b981" />
                <stop offset="100%" stopColor="rgba(16, 185, 129, 0)" />
              </linearGradient>
              <linearGradient id="laser-grad-amber" x1="500" y1="50" x2="875" y2="210" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="rgba(245, 158, 11, 0)" />
                <stop offset="50%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="rgba(245, 158, 11, 0)" />
              </linearGradient>
            </defs>

            {/* Semicircle Curved Laser Cables */}
            <path d="M 500 50 C 500 130, 125 100, 125 210" stroke="rgba(255,255,255,0.04)" strokeWidth="1.5" />
            <path d="M 500 50 C 500 130, 375 100, 375 210" stroke="rgba(255,255,255,0.04)" strokeWidth="1.5" />
            <path d="M 500 50 C 500 130, 625 100, 625 210" stroke="rgba(255,255,255,0.04)" strokeWidth="1.5" />
            <path d="M 500 50 C 500 130, 875 100, 875 210" stroke="rgba(255,255,255,0.04)" strokeWidth="1.5" />

            {/* Glowing animated signals sliding down the fan curves */}
            <path d="M 500 50 C 500 130, 125 100, 125 210" stroke="url(#laser-grad-cyan)" strokeWidth="2" strokeDasharray="30 130" style={{ animation: 'laser-flow 3.5s linear infinite' }} />
            <path d="M 500 50 C 500 130, 375 100, 375 210" stroke="url(#laser-grad-purple)" strokeWidth="2" strokeDasharray="30 130" style={{ animation: 'laser-flow 3s linear infinite', animationDelay: '-1s' }} />
            <path d="M 500 50 C 500 130, 625 100, 625 210" stroke="url(#laser-grad-emerald)" strokeWidth="2" strokeDasharray="30 130" style={{ animation: 'laser-flow 3.2s linear infinite', animationDelay: '-0.5s' }} />
            <path d="M 500 50 C 500 130, 875 100, 875 210" stroke="url(#laser-grad-amber)" strokeWidth="2" strokeDasharray="30 130" style={{ animation: 'laser-flow 3.8s linear infinite', animationDelay: '-2s' }} />
          </svg>

          {/* Centered Holographic Core Reactor */}
          <div className="hud-core-wrapper" style={{
            position: 'absolute',
            left: '50%',
            top: 0,
            transform: 'translateX(-50%)',
            zIndex: 15
          }}>
            <div style={{
              width: '100px',
              height: '100px',
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              {/* Rotating outer ring */}
              <svg className="hud-core-ring-1" width="100" height="100" viewBox="0 0 100 100" style={{ position: 'absolute' }}>
                <circle cx="50" cy="50" r="45" stroke="#22d3ee" strokeWidth="1" strokeDasharray="6 14" fill="none" opacity="0.3" />
              </svg>
              {/* Counter-rotating segmented ring */}
              <svg className="hud-core-ring-2" width="100" height="100" viewBox="0 0 100 100" style={{ position: 'absolute' }}>
                <circle cx="50" cy="50" r="38" stroke="#a855f7" strokeWidth="1.5" strokeDasharray="40 20" fill="none" opacity="0.5" />
              </svg>
              {/* Rotating inner dashed ring */}
              <div className="hud-core-ring-3" style={{
                width: '50px',
                height: '50px',
                borderRadius: '50%',
                border: '1px dashed #34d399',
                position: 'absolute',
                pointerEvents: 'none'
              }}></div>

              {/* Static logo core container */}
              <div style={{
                width: '50px',
                height: '50px',
                position: 'absolute',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 2
              }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: 'radial-gradient(circle, #22d3ee 0%, rgba(59, 130, 246, 0.6) 100%)',
                  animation: 'core-pulse 2s ease-in-out infinite',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 0 15px #22d3ee'
                }}>
                  <img
                    src={logoImg}
                    alt="TouchX"
                    style={{
                      width: '18px',
                      height: '18px',
                      objectFit: 'contain'
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Semicircular Horizontal Grid of Telemetry Cards (Desktop uses absolute positions) */}
          {/* Card 1: Cyan (Multi-Broker) */}
          <div className="telemetry-card card-cyan" style={{ left: '0px', top: '160px' }}>
            <div className="d-flex align-items-center gap-2 mb-2">
              <span className="ms-auto" style={{ color: '#22d3ee' }}><i className="fa-solid fa-server"></i></span>
            </div>
            <h6 className="text-white fw-bold mb-2" style={{ fontSize: '14.5px', fontFamily: "'Space Grotesk', sans-serif" }}>Multi-Broker Workspace</h6>
            <p className="text-muted mb-0" style={{ fontSize: '12px', lineHeight: '1.45' }}>Connect and trade Dhan, Upstox and Zerodha concurrently from one dashboard.</p>
          </div>

          {/* Card 2: Purple (Pre-Trade Safeguards) */}
          <div className="telemetry-card card-purple" style={{ left: '265px', top: '190px' }}>
            <div className="d-flex align-items-center gap-2 mb-2">
              <span className="ms-auto" style={{ color: '#c084fc' }}><i className="fa-solid fa-shield-halved"></i></span>
            </div>
            <h6 className="text-white fw-bold mb-2" style={{ fontSize: '14.5px', fontFamily: "'Space Grotesk', sans-serif" }}>Pre-Trade Safeguards</h6>
            <p className="text-muted mb-0" style={{ fontSize: '12px', lineHeight: '1.45' }}>Active margin safeguards and trade size validation rules built directly for scalpers.</p>
          </div>

          {/* Card 3: Emerald (Parallel Order Execution) */}
          <div className="telemetry-card card-emerald" style={{ right: '265px', top: '190px' }}>
            <div className="d-flex align-items-center gap-2 mb-2">
              <span className="ms-auto" style={{ color: '#34d399' }}><i className="fa-solid fa-network-wired"></i></span>
            </div>
            <h6 className="text-white fw-bold mb-2" style={{ fontSize: '14.5px', fontFamily: "'Space Grotesk', sans-serif" }}>Parallel Order Dispatch</h6>
            <p className="text-muted mb-0" style={{ fontSize: '12px', lineHeight: '1.45' }}>Simultaneously execute and dispatch order packages across multiple accounts.</p>
          </div>

          {/* Card 4: Amber (Interactive Option Chains) */}
          <div className="telemetry-card card-amber" style={{ right: '0px', top: '160px' }}>
            <div className="d-flex align-items-center gap-2 mb-2">
              <span className="ms-auto" style={{ color: '#fbbf24' }}><i className="fa-solid fa-chart-line"></i></span>
            </div>
            <h6 className="text-white fw-bold mb-2" style={{ fontSize: '14.5px', fontFamily: "'Space Grotesk', sans-serif" }}>Interactive Option Chains</h6>
            <p className="text-muted mb-0" style={{ fontSize: '12px', lineHeight: '1.45' }}>Execute strategies directly from a tick-by-tick real-time option chain grid.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
