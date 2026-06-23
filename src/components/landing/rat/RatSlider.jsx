import React from 'react';

export default function RatSlider({ isDark }) {
  const [hoveredCard, setHoveredCard] = React.useState(null);
  const sliderRef = React.useRef(null);
  const [showLeftArrow, setShowLeftArrow] = React.useState(false);
  const [showRightArrow, setShowRightArrow] = React.useState(true);

  const handleScroll = () => {
    if (!sliderRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = sliderRef.current;

    const maxScroll = scrollWidth - clientWidth;
    if (maxScroll <= 0) return;

    setShowLeftArrow(scrollLeft > 10);
    setShowRightArrow(scrollLeft < maxScroll - 10);
  };

  const scrollSlider = (direction) => {
    if (!sliderRef.current) return;
    const { clientWidth } = sliderRef.current;
    const scrollAmount = direction === 'left' ? -clientWidth * 0.8 : clientWidth * 0.8;
    sliderRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
  };

  const features = [
    { title: 'Multi-Broker Execution', desc: 'Execute across multiple brokers in a single unified window.', icon: 'fa-bolt-lightning', color: '#06b6d4' },
    { title: 'NSE & BSE Trading Tools', desc: 'Purpose-built instruments for Indian Stock Market.', icon: 'fa-chart-simple', color: '#3b82f6' },
    { title: 'Real-Time Dashboard', desc: 'Live market data with sub-second refresh and smart alerts.', icon: 'fa-satellite-dish', color: '#8b5cf6' },
    { title: 'Pre-Order Risk Control', desc: 'Automated risk checks before every order hits the exchange.', icon: 'fa-shield-halved', color: '#10b981' },
    { title: 'Simplified Interface', desc: 'Proprietary-level power packaged in a beginner-friendly design.', icon: 'fa-crosshairs', color: '#f59e0b' },
    { title: 'Smart Trade Limits', desc: 'Daily trade caps that prevent overtrading and protect your capital.', icon: 'fa-brain', color: '#ec4899' },
  ];

  return (
    <div className="position-relative mt-5 px-md-4">
      <div
        ref={sliderRef}
        onScroll={handleScroll}
        className="rat-slider-track"
      >
        {features.map((feat, idx) => {
          const isHovered = hoveredCard === idx;
          return (
            <div className="rat-slider-item" key={feat.title}>
              <div
                className="p-4 h-100 text-start"
                style={{
                  backgroundColor: isDark ? 'rgba(13, 18, 31, 0.45)' : '#ffffff',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                  border: isDark
                    ? `1px solid ${isHovered ? feat.color : 'rgba(255, 255, 255, 0.06)'}`
                    : `1px solid ${isHovered ? feat.color : 'rgba(0, 0, 0, 0.08)'}`,
                  borderRadius: '20px',
                  boxShadow: isHovered
                    ? `0 12px 30px -5px ${feat.color}40`
                    : '0 4px 6px -1px rgba(0,0,0,0.02)',
                  transform: isHovered ? 'translateY(-6px)' : 'translateY(0)',
                  transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.4s, border-color 0.4s',
                  padding: '30px'
                }}
                onMouseEnter={() => setHoveredCard(idx)}
                onMouseLeave={() => setHoveredCard(null)}
              >
                <div className="d-flex align-items-center justify-content-center rounded-circle mb-4" style={{
                  width: '52px',
                  height: '52px',
                  backgroundColor: `${feat.color}15`,
                  color: feat.color,
                  border: `1px solid ${feat.color}30`
                }}>
                  <i className={`fa-solid ${feat.icon} fs-5`}></i>
                </div>

                <h5 className="fw-bold text-white mb-2" style={{
                  fontFamily: "'Space Grotesk', sans-serif",
                  color: isDark ? '#ffffff' : '#0f172a',
                  fontSize: '1.18rem'
                }}>
                  {feat.title}
                </h5>
                <p className="text-muted leading-relaxed mb-0" style={{
                  fontSize: '13.5px',
                  lineHeight: '1.6',
                  color: isDark ? '#94a3b8' : '#475569'
                }}>
                  {feat.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Slider Pagination Controls */}
      <div className="d-flex align-items-center justify-content-center gap-3 mt-4">
        <button
          onClick={() => scrollSlider('left')}
          className="btn-nav-slider"
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '50%',
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: showLeftArrow ? 'pointer' : 'default',
            opacity: showLeftArrow ? 1 : 0.25,
            transition: 'all 0.25s ease'
          }}
          disabled={!showLeftArrow}
        >
          <i className="fa-solid fa-chevron-left fs-6"></i>
        </button>

        <button
          onClick={() => scrollSlider('right')}
          className="btn-nav-slider"
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '50%',
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: showRightArrow ? 'pointer' : 'default',
            opacity: showRightArrow ? 1 : 0.25,
            transition: 'all 0.25s ease'
          }}
          disabled={!showRightArrow}
        >
          <i className="fa-solid fa-chevron-right fs-6"></i>
        </button>
      </div>
    </div>
  );
}
