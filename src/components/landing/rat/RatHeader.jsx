import React from 'react';
import logoIcon from '../../../assets/images/logo2.png';

export default function RatHeader({ isDark }) {
  return (
    <div className="text-center mb-5 mx-auto" style={{ maxWidth: '750px' }}>
      
      {/* Deflection Shield Animation */}
      <div className="position-relative overflow-hidden mx-auto mb-4" style={{
        width: '420px',
        height: '140px',
        border: '1px solid rgba(255, 255, 255, 0.05)',
        borderRadius: '16px',
        backgroundColor: 'rgba(10, 13, 24, 0.25)',
        backdropFilter: 'blur(8px)',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2)'
      }}>
        {/* Style tags for keyframes */}
        <style>{`
          @keyframes shield-float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-4px); }
          }
          @keyframes shield-react {
            0%, 100% { transform: translateX(0) scale(1); }
            69% { transform: translateX(0) scale(1); }
            70% { transform: translateX(6px) scale(0.96) rotate(3deg); }
            75% { transform: translateX(-2px) scale(1.02); }
            85% { transform: translateX(0) scale(1); }
          }
          @keyframes arrow-shoot-1 {
            0% { left: -60px; top: 62px; opacity: 0; }
            10% { opacity: 1; }
            69% { left: 200px; top: 62px; opacity: 1; }
            70% { left: 200px; top: 62px; transform: rotate(-30deg) scale(0.9); opacity: 1; }
            100% { left: 165px; top: 120px; transform: rotate(-120deg) scale(0.7); opacity: 0; }
          }
          @keyframes arrow-shoot-2 {
            0% { left: -60px; top: 56px; opacity: 0; }
            10% { opacity: 1; }
            69% { left: 200px; top: 56px; opacity: 1; }
            70% { left: 200px; top: 56px; transform: rotate(-25deg) scale(0.9); opacity: 1; }
            100% { left: 170px; top: 115px; transform: rotate(-100deg) scale(0.7); opacity: 0; }
          }
          @keyframes spark-pulse {
            0%, 69% { transform: scale(0); opacity: 0; }
            70% { transform: scale(1); opacity: 0.9; }
            85% { transform: scale(1.8); opacity: 0; }
            100% { transform: scale(1.8); opacity: 0; }
          }
          
          .anim-shield {
            position: absolute;
            right: 50px;
            top: 20px;
            width: 100px;
            height: 100px;
            display: flex;
            align-items: center;
            justify-content: center;
            animation: shield-float 3s ease-in-out infinite, shield-react 2.2s ease-in-out infinite;
          }
          .anim-arrow-1 {
            position: absolute;
            width: 45px;
            height: 15px;
            animation: arrow-shoot-1 2.2s cubic-bezier(0.25, 0.46, 0.45, 0.94) infinite;
          }
          .anim-arrow-2 {
            position: absolute;
            width: 45px;
            height: 15px;
            animation: arrow-shoot-2 2.2s cubic-bezier(0.25, 0.46, 0.45, 0.94) infinite;
            animation-delay: 1.1s;
          }
          .anim-spark {
            position: absolute;
            left: 245px;
            top: 58px;
            width: 25px;
            height: 25px;
            border-radius: 50%;
            background: radial-gradient(circle, #eab308 0%, rgba(234, 179, 8, 0) 70%);
            animation: spark-pulse 2.2s ease-out infinite;
          }
          .anim-spark-delayed {
            position: absolute;
            left: 245px;
            top: 52px;
            width: 25px;
            height: 25px;
            border-radius: 50%;
            background: radial-gradient(circle, #eab308 0%, rgba(234, 179, 8, 0) 70%);
            animation: spark-pulse 2.2s ease-out infinite;
            animation-delay: 1.1s;
          }
        `}</style>
 
        {/* Deflected Sparks */}
        <div className="anim-spark"></div>
        <div className="anim-spark-delayed"></div>
 
        {/* Animated Arrows */}
        <div className="anim-arrow-1">
          <div className="position-relative">
            <span style={{
              position: 'absolute',
              top: '-22px',
              left: '50%',
              transform: 'translateX(-50%)',
              fontSize: '10px',
              fontWeight: '800',
              color: '#ffffff',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
              fontFamily: "'Space Grotesk', sans-serif",
              letterSpacing: '0.6px',
              backgroundColor: '#ef4444',
              padding: '2.5px 7px',
              borderRadius: '4px',
              boxShadow: '0 2px 6px rgba(239, 68, 68, 0.4)'
            }}>
              Unwanted Risk
            </span>
            <svg width="45" height="15" viewBox="0 0 45 15" fill="none" xmlns="http://www.w3.org/2000/svg">
              <line x1="8" y1="7.5" x2="38" y2="7.5" stroke="#a16207" strokeWidth="2.5" strokeLinecap="round"/>
              <path d="M2 3 L8 7.5 L2 12 M5 3 L11 7.5 L5 12" stroke="#78350f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M36 3 L43 7.5 L36 12 Z" fill="#eab308" stroke="#78350f" strokeWidth="1.5" strokeLinejoin="round"/>
            </svg>
          </div>
        </div>
        <div className="anim-arrow-2">
          <div className="position-relative">
            <span style={{
              position: 'absolute',
              top: '-22px',
              left: '50%',
              transform: 'translateX(-50%)',
              fontSize: '10px',
              fontWeight: '800',
              color: '#ffffff',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
              fontFamily: "'Space Grotesk', sans-serif",
              letterSpacing: '0.6px',
              backgroundColor: '#ef4444',
              padding: '2.5px 7px',
              borderRadius: '4px',
              boxShadow: '0 2px 6px rgba(239, 68, 68, 0.4)'
            }}>
              Unwanted Risk
            </span>
            <svg width="45" height="15" viewBox="0 0 45 15" fill="none" xmlns="http://www.w3.org/2000/svg">
              <line x1="8" y1="7.5" x2="38" y2="7.5" stroke="#a16207" strokeWidth="2.5" strokeLinecap="round"/>
              <path d="M2 3 L8 7.5 L2 12 M5 3 L11 7.5 L5 12" stroke="#78350f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M36 3 L43 7.5 L36 12 Z" fill="#eab308" stroke="#78350f" strokeWidth="1.5" strokeLinejoin="round"/>
            </svg>
          </div>
        </div>

        {/* TouchX Shield Logo */}
        <div className="anim-shield">
          <div className="position-relative" style={{ width: '100px', height: '100px' }}>
            {/* Exact SVG Shield from User */}
            <svg 
              viewBox="-28 0 156 128" 
              xmlns="http://www.w3.org/2000/svg" 
              aria-hidden="true" 
              role="img" 
              style={{ width: '100%', height: '100%', display: 'block' }}
            >
              <g id="SVGRepo_bgCarrier" strokeWidth="0"></g>
              <g id="SVGRepo_tracerCarrier" strokeLinecap="round" strokeLinejoin="round"></g>
              <g id="SVGRepo_iconCarrier"> 
                {/* Arm and Fist stopping the arrow */}
                <path d="M 28 62 C 12 66, 0 60, -10 60" stroke="#37474f" strokeWidth="8" strokeLinecap="round" fill="none" />
                <path d="M -10 60 
                         c 0 -4.5 -3 -7 -7 -7 
                         c -3 0 -5.5 2 -6.5 4.5 
                         c -1.5 -1.5 -4 -1.5 -5.5 1 
                         c -1.5 -1.5 -4 -1.5 -5.5 1 
                         c -1.5 -1 -3 -0.5 -4 2 
                         c -1.5 3 0 5 3 7 
                         c 3.5 2.5 10 3 15 3 
                         c 6 0 10.5 -4 10.5 -12 Z" 
                      fill="#37474f" />

                <path d="M16.77 19.75c-1 0-1.7.8-1.7 1.8v.1c-1.5 25.91 3.03 59.27 24.01 83.52c12.1 14.7 23.91 18.53 24.51 18.73c0 0 .28.09.54.09s.57-.1.57-.1c.5-.2 12.48-4.02 24.49-18.72c19.91-24.21 24.01-58.82 24.01-83.52v-.1c0-1-.8-1.8-1.7-1.8c-.3 0-29.11-1-46.01-15.3c-.7-.6-1.7-.6-2.4 0c-17.11 14.2-46.02 15.2-46.32 15.3z" fill="#b0bec5"></path> 
                <path d="M111.49 19.75c-.3 0-29.11-1-46.01-15.3c-.4-.35-.83-.45-1.24-.45h-.11v120c.27-.01.62-.11.62-.12c.6-.25 12.44-4 24.44-18.7c19.91-24.21 24.01-58.82 24.01-83.52v-.1c0-1.01-.8-1.81-1.71-1.81z" fill="#84b0c1"></path> 
                <path d="M26.33 28.31c-.82 0-1.02 1.02-1.02 1.74v.1c0 19.72 3.06 47.4 19 66.71c9.6 11.75 19 14.81 19.41 14.91l.41.1l.41-.1c.41-.1 9.81-3.17 19.41-14.91c15.94-19.31 19-46.89 19-66.71v-.1c0-.82-.41-1.43-1.23-1.43h.1c-.2 0-23.19-.82-36.67-12.16c-1.19-.98-1.94-.2-1.94-.2C49.63 27.6 26.64 28.31 26.33 28.31z" fill="#2f7889"></path> 
                <path d="M29.18 30.07c-.76 0-.94.96-.94 1.64v.1c0 18.57 2.83 44.65 17.57 62.84c8.88 11.07 17.57 13.95 17.95 14.05l.38.1l.38-.1c.38-.1 9.07-2.98 17.95-14.05c14.73-18.19 17.57-44.17 17.57-62.84v-.1c0-.77-.38-1.35-1.13-1.35H99c-.19 0-21.44-.77-33.91-11.45c-.94-.95-1.79-.19-1.79-.19C50.72 29.4 29.47 30.07 29.18 30.07z" fill="#c9e3e6"></path> 
                <path d="M98.89 30.36h.09c-.19 0-21.44-.77-33.91-11.45c-.34-.34-.66-.46-.94-.47v90.35l.38-.1c.38-.1 9.07-2.98 17.95-14.05c14.73-18.19 17.57-44.17 17.57-62.84v-.1c-.01-.76-.38-1.34-1.14-1.34z" fill="#b0bec5"></path> 
                <g> 
                  <circle cx="70.63" cy="14.44" r="1.93" fill="#37474f"></circle> 
                  <circle cx="82.21" cy="19.67" r="1.93" fill="#37474f"></circle> 
                  <circle cx="95.01" cy="23.21" r="1.93" fill="#37474f"></circle> 
                  <circle cx="108.15" cy="25.14" r="1.93" fill="#37474f"></circle> 
                  <circle cx="108.57" cy="36.94" r="1.93" fill="#37474f"></circle> 
                  <circle cx="107.02" cy="50.76" r="1.93" fill="#37474f"></circle> 
                  <circle cx="64.08" cy="118.11" r="1.93" fill="#37474f"></circle> 
                  <circle cx="75.4" cy="112.71" r="1.93" fill="#37474f"></circle> 
                  <circle cx="85.74" cy="102.71" r="1.93" fill="#37474f"></circle> 
                  <circle cx="93.81" cy="91.27" r="1.93" fill="#37474f"></circle> 
                  <circle cx="99.67" cy="79" r="1.93" fill="#37474f"></circle> 
                  <circle cx="104.27" cy="64.65" r="1.93" fill="#37474f"></circle> 
                  <circle cx="70.15" cy="13.8" r="1.93" fill="#b9e4ea"></circle> 
                  <circle cx="81.73" cy="19.03" r="1.93" fill="#b9e4ea"></circle> 
                  <circle cx="94.53" cy="22.57" r="1.93" fill="#b9e4ea"></circle> 
                  <circle cx="107.66" cy="24.5" r="1.93" fill="#b9e4ea"></circle> 
                  <circle cx="108.09" cy="36.3" r="1.93" fill="#b9e4ea"></circle> 
                  <circle cx="106.53" cy="50.12" r="1.93" fill="#b9e4ea"></circle> 
                  <circle cx="63.6" cy="117.47" r="1.93" fill="#eee"></circle> 
                  <circle cx="74.92" cy="112.07" r="1.93" fill="#b9e4ea"></circle> 
                  <circle cx="85.26" cy="102.07" r="1.93" fill="#b9e4ea"></circle> 
                  <circle cx="93.33" cy="90.63" r="1.93" fill="#b9e4ea"></circle> 
                  <circle cx="99.19" cy="78.36" r="1.93" fill="#b9e4ea"></circle> 
                  <circle cx="103.79" cy="64.01" r="1.93" fill="#b9e4ea"></circle> 
                  <circle cx="57.97" cy="14.44" r="1.93" fill="#2f7889"></circle> 
                  <circle cx="46.39" cy="19.67" r="1.93" fill="#2f7889"></circle> 
                  <circle cx="33.59" cy="23.21" r="1.93" fill="#2f7889"></circle> 
                  <circle cx="20.45" cy="25.14" r="1.93" fill="#2f7889"></circle> 
                  <circle cx="20.02" cy="36.94" r="1.93" fill="#2f7889"></circle> 
                  <circle cx="21.58" cy="50.76" r="1.93" fill="#2f7889"></circle> 
                  <circle cx="53.19" cy="112.71" r="1.93" fill="#2f7889"></circle> 
                  <circle cx="42.86" cy="102.71" r="1.93" fill="#2f7889"></circle> 
                  <circle cx="34.79" cy="91.27" r="1.93" fill="#2f7889"></circle> 
                  <circle cx="28.92" cy="79" r="1.93" fill="#2f7889"></circle> 
                  <circle cx="24.33" cy="64.65" r="1.93" fill="#2f7889"></circle> 
                  <circle cx="57.54" cy="13.8" r="1.93" fill="#eee"></circle> 
                  <circle cx="45.95" cy="19.03" r="1.93" fill="#eee"></circle> 
                  <circle cx="33.16" cy="22.57" r="1.93" fill="#eee"></circle> 
                  <circle cx="20.02" cy="24.5" r="1.93" fill="#eee"></circle> 
                  <circle cx="19.59" cy="36.3" r="1.93" fill="#eee"></circle> 
                  <circle cx="21.15" cy="50.12" r="1.93" fill="#eee"></circle> 
                  <circle cx="52.76" cy="112.07" r="1.93" fill="#eee"></circle> 
                  <circle cx="42.42" cy="102.07" r="1.93" fill="#eee"></circle> 
                  <circle cx="34.36" cy="90.63" r="1.93" fill="#eee"></circle> 
                  <circle cx="28.49" cy="78.36" r="1.93" fill="#eee"></circle> 
                  <circle cx="23.89" cy="64.01" r="1.93" fill="#eee"></circle> 
                </g> 
                
                {/* Logo inside the shield */}
                <image 
                  href={logoIcon} 
                  x="31" 
                  y="27" 
                  width="66" 
                  height="66" 
                  style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.12))' }}
                />
              </g>
            </svg>
          </div>
        </div>
      </div>

      <div className="inline-flex items-center gap-2 px-3 py-2 rounded-full mb-3" style={{
        backgroundColor: isDark ? 'rgba(6, 182, 212, 0.15)' : 'rgba(6, 182, 212, 0.08)',
        border: '1px solid rgba(6, 182, 212, 0.25)',
        borderRadius: '20px',
        display: 'inline-flex',
        color: '#22d3ee',
        fontSize: '11px',
        letterSpacing: '1px',
        textTransform: 'uppercase',
        fontWeight: '600'
      }}>
        <span className="me-1.5">🐀</span>
        Core Technology
      </div>
      <h2 className="fw-extrabold fs-1 mt-2 mb-3" style={{ 
        fontFamily: "'Space Grotesk', sans-serif", 
        color: isDark ? '#ffffff' : '#0f172a',
        letterSpacing: '-0.5px'
      }}>
        RAT – <span style={{ 
          background: 'linear-gradient(135deg, #22d3ee 0%, #3b82f6 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>Risk Access Techniques</span>
      </h2>
      <p className="lead" style={{ 
        color: isDark ? '#94a3b8' : '#475569',
        fontSize: '1.08rem',
        lineHeight: '1.65'
      }}>
        Your discipline engine. RAT prevents overtrading, revenge trading, 
        and emotional decisions — while letting you follow your own strategy.
      </p>
    </div>
  );
}
