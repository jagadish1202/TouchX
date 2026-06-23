import React from 'react';

export default function LandingFeatures({ theme }) {
  const isDark = theme === 'dark';

  const [hoveredCard, setHoveredCard] = React.useState(null);

  const features = [
    {
      id: 'vault',
      icon: 'fa-shield-halved',
      color: '#06b6d4', // Cyan
      glow: 'rgba(6, 182, 212, 0.25)',
      bg: 'rgba(6, 182, 212, 0.08)',
      title: 'Secure Credential Vault',
      desc: 'Your broker API secrets are fully encrypted client-side using AES-256-GCM envelope cryptography. We never store raw API passwords or trading credentials on our servers.'
    },
    {
      id: 'dispatch',
      icon: 'fa-arrows-split-up-and-left',
      color: '#fbbf24', // Amber/Yellow
      glow: 'rgba(251, 191, 36, 0.25)',
      bg: 'rgba(251, 191, 36, 0.08)',
      title: 'Aggregated Order Dispatch',
      desc: 'Route orders to Zerodha, Dhan, or Upstox with one click. Distribute your order parameters proportionately, or split executions to optimize tax liabilities.'
    },
    {
      id: 'feed',
      icon: 'fa-clock-rotate-left',
      color: '#3b82f6', // Indigo/Blue
      glow: 'rgba(59, 130, 246, 0.25)',
      bg: 'rgba(59, 130, 246, 0.08)',
      title: 'Tick-by-Tick Market Feed',
      desc: 'Stream high-frequency market updates with event-driven tick processing designed for scalpers and active derivatives traders.'
    }
  ];

  return (
    <section id="products" className="py-5 position-relative overflow-hidden" style={{ 
      backgroundColor: 'transparent', 
      borderBottom: isDark ? '1px solid rgba(255, 255, 255, 0.06)' : '1px solid rgba(0, 0, 0, 0.06)',
      transition: 'background-color 0.8s ease, border-color 0.8s ease' 
    }}>
      {/* Blurred decorative glowing background blobs */}
      {isDark && (
        <>
          <div style={{
            position: 'absolute',
            width: '350px',
            height: '350px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(139, 92, 246, 0.12) 0%, rgba(99, 102, 241, 0.02) 70%)',
            top: '10%',
            left: '-10%',
            filter: 'blur(100px)',
            pointerEvents: 'none',
            zIndex: 1
          }}></div>
          <div style={{
            position: 'absolute',
            width: '350px',
            height: '350px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(6, 182, 212, 0.12) 0%, rgba(59, 130, 246, 0.02) 70%)',
            bottom: '10%',
            right: '-10%',
            filter: 'blur(100px)',
            pointerEvents: 'none',
            zIndex: 1
          }}></div>
        </>
      )}

      <div className="container py-5 position-relative" style={{ zIndex: 2 }}>
        {/* Section Header */}
        <div className="text-center mb-5 mx-auto" style={{ maxWidth: '700px' }}>
          <div className="inline-flex items-center px-3.5 py-2 rounded-full mb-3" style={{
            background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.2) 0%, rgba(59, 130, 246, 0.2) 100%)',
            border: '1.5px solid rgba(99, 102, 241, 0.4)',
            borderRadius: '20px',
            display: 'inline-flex',
            color: '#a5b4fc',
            fontSize: '11px',
            letterSpacing: '1px',
            textTransform: 'uppercase',
            fontWeight: '600',
            fontFamily: 'monospace',
            boxShadow: '0 0 20px rgba(99, 102, 241, 0.3)'
          }}>
            Core Capabilities
          </div>
          <h2 className="fw-extrabold fs-1 mt-2 mb-3" style={{ 
            fontFamily: "'Space Grotesk', sans-serif", 
            color: isDark ? '#ffffff' : '#0f172a',
            letterSpacing: '-0.5px'
          }}>
            Uncompromising Trading Performance
          </h2>
          <p className="lead" style={{ 
            color: isDark ? '#94a3b8' : '#475569',
            fontSize: '1.05rem',
            lineHeight: '1.6'
          }}>
            Engineered specifically for active retail traders and high-frequency execution pipelines.
          </p>
        </div>

        {/* Feature Cards Grid */}
        <div className="row g-4 justify-content-center">
          {features.map((feat) => {
            const isHovered = hoveredCard === feat.id;

            return (
              <div className="col-md-4" key={feat.id}>
                <div 
                  className="p-4.5 h-100 text-start"
                  style={{
                    backgroundColor: isDark 
                      ? 'rgba(13, 18, 31, 0.45)' 
                      : '#ffffff',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    border: isDark
                      ? `1px solid ${isHovered ? feat.color : 'rgba(255, 255, 255, 0.06)'}`
                      : `1px solid ${isHovered ? feat.color : 'rgba(0, 0, 0, 0.08)'}`,
                    borderRadius: '20px',
                    boxShadow: isHovered 
                      ? `0 12px 30px -5px ${feat.glow}, 0 4px 12px -5px ${feat.glow}`
                      : '0 4px 6px -1px rgba(0,0,0,0.02)',
                    transform: isHovered ? 'translateY(-8px)' : 'translateY(0)',
                    transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.4s, border-color 0.4s',
                    padding: '30px'
                  }}
                  onMouseEnter={() => setHoveredCard(feat.id)}
                  onMouseLeave={() => setHoveredCard(null)}
                >
                  {/* Glowing Icon Wrapper */}
                  <div className="d-flex align-items-center justify-content-center rounded-circle mb-4" style={{
                    width: '58px',
                    height: '58px',
                    backgroundColor: feat.bg,
                    border: `1.5px solid rgba(${isDark ? '255,255,255' : '0,0,0'}, 0.06)`,
                    color: feat.color,
                    boxShadow: isHovered ? `0 0 16px ${feat.glow}` : 'none',
                    transition: 'all 0.4s ease'
                  }}>
                    <i className={`fa-solid ${feat.icon} fs-4`}></i>
                  </div>

                  {/* Header Title */}
                  <h4 className="fw-bold mb-3" style={{ 
                    fontFamily: "'Space Grotesk', sans-serif", 
                    color: isDark ? '#ffffff' : '#0f172a',
                    fontSize: '1.25rem'
                  }}>
                    {feat.title}
                  </h4>

                  {/* Description */}
                  <p className="small leading-relaxed" style={{ 
                    lineHeight: '1.6', 
                    color: isDark ? '#94a3b8' : '#475569',
                    fontSize: '13.5px'
                  }}>
                    {feat.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
