import React from 'react';
import { Link } from 'react-router-dom';

export default function LandingPricing({ theme }) {
  const isDark = theme === 'dark';
  const [hoveredCard, setHoveredCard] = React.useState(null);

  const tiers = [
    {
      id: 'basic',
      name: 'TouchX Basic',
      price: '₹999',
      billing: '/month',
      cta: 'Get Started',
      link: '/#',
      glow: 'rgba(59, 130, 246, 0.15)',
      isPopular: false,
      btnStyle: {
        border: '1.5px solid #3b82f6',
        backgroundColor: 'transparent',
        color: '#3b82f6',
        fontWeight: '600'
      },
      features: [
        'Market data visualization & analytics',
        'Charts, indicators, scanners & alerts',
        'Manual trade execution via broker APIs',
        'Order and position monitoring',
        'Email Support Only'
      ]
    },
    {
      id: 'pro',
      name: 'TouchX Pro',
      price: '₹1,499',
      billing: '/month',
      cta: 'Unlock Pro Flow',
      link: '#',
      glow: 'rgba(168, 85, 247, 0.35)',
      isPopular: true,
      btnStyle: {
        background: 'linear-gradient(135deg, #a855f7 0%, #3b82f6 100%)',
        color: '#ffffff',
        border: 'none',
        fontWeight: '600'
      },
      features: [
        'All features of TouchX Basic',
        'Strategy creation & config tools',
        'Historical backtesting environment',
        'User-initiated algo execution',
        'Strategy performance analytics',
        'Priority Slack & Email Support'
      ]
    },
    {
      id: 'elite',
      name: 'TouchX Elite',
      price: '₹1,999',
      billing: '/month',
      cta: 'Go Elite',
      link: '#',
      glow: 'rgba(6, 182, 212, 0.15)',
      isPopular: false,
      btnStyle: {
        border: '1.5px solid #06b6d4',
        backgroundColor: 'transparent',
        color: '#06b6d4',
        fontWeight: '600'
      },
      features: [
        'All features of TouchX Pro',
        'Real-time exposure & margin monitoring',
        'Position & portfolio risk dashboards',
        'User-defined risk limits and alerts',
        'Automated risk control actions',
        'Risk reporting & audit-friendly logs',
        '24/7 Dedicated Call & Slack Support'
      ]
    }
  ];

  return (
    <section id="pricing" className="py-5 position-relative overflow-hidden" style={{ 
      backgroundColor: isDark ? '#080a12' : '#ffffff', 
      transition: 'background-color 0.8s ease' 
    }}>
      {/* Blurred decorative glowing background blobs */}
      {isDark && (
        <div style={{
          position: 'absolute',
          width: '400px',
          height: '400px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(168, 85, 247, 0.08) 0%, rgba(99, 102, 241, 0.01) 70%)',
          top: '30%',
          left: '50%',
          transform: 'translateX(-50%)',
          filter: 'blur(120px)',
          pointerEvents: 'none',
          zIndex: 1
        }}></div>
      )}

      <div className="container py-5 position-relative" style={{ zIndex: 2 }}>
        {/* Section Header */}
        <div className="text-center mb-5 mx-auto" style={{ maxWidth: '700px' }}>
          <span className="text-primary font-monospace fw-bold text-uppercase tracking-wider" style={{ fontSize: '12px', letterSpacing: '2px', color: '#a855f7' }}>
            Flexible Tiers
          </span>
          <h2 className="fw-extrabold fs-1 mt-2 mb-3" style={{ 
            fontFamily: "'Space Grotesk', sans-serif", 
            color: isDark ? '#ffffff' : '#0f172a',
            letterSpacing: '-0.5px'
          }}>
            Choose Your Trading Tier
          </h2>
          <p className="lead" style={{ 
            color: isDark ? '#94a3b8' : '#475569',
            fontSize: '1.05rem',
            lineHeight: '1.6'
          }}>
            Start boosting your execution speeds. Swap tiers anytime.
          </p>
        </div>

        {/* Pricing Cards Grid */}
        <div className="row justify-content-center align-items-stretch g-4">
          {tiers.map((tier) => {
            const isHovered = hoveredCard === tier.id;
            const cardBorder = tier.isPopular 
              ? '1.5px solid #a855f7' 
              : isHovered 
                ? `1px solid ${tier.glow.replace('0.15', '0.5')}`
                : isDark ? '1px solid rgba(255, 255, 255, 0.06)' : '1px solid rgba(0, 0, 0, 0.08)';

            return (
              <div className="col-lg-4 col-md-6" key={tier.id}>
                <div 
                  className="p-4.5 h-100 text-center d-flex flex-column justify-content-between"
                  style={{
                    backgroundColor: isDark 
                      ? tier.isPopular ? 'rgba(21, 16, 38, 0.6)' : 'rgba(13, 18, 31, 0.45)' 
                      : '#ffffff',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    border: cardBorder,
                    borderRadius: '24px',
                    boxShadow: tier.isPopular 
                      ? isHovered ? `0 20px 40px -5px ${tier.glow}, 0 0 25px rgba(168, 85, 247, 0.2)` : '0 10px 30px rgba(168, 85, 247, 0.15)'
                      : isHovered ? `0 15px 30px -5px ${tier.glow}` : '0 4px 6px -1px rgba(0,0,0,0.02)',
                    transform: isHovered ? 'translateY(-8px)' : 'translateY(0)',
                    transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.4s, border-color 0.4s',
                    padding: '36px',
                    cursor: 'pointer',
                    position: 'relative'
                  }}
                  onMouseEnter={() => setHoveredCard(tier.id)}
                  onMouseLeave={() => setHoveredCard(null)}
                >
                  {/* Popular Tag Badge */}
                  {tier.isPopular && (
                    <span 
                      className="position-absolute top-0 start-50 translate-middle badge text-white px-3.5 py-2 fw-bold font-monospace letter-spacing-1"
                      style={{ 
                        fontSize: '11px', 
                        borderRadius: '20px',
                        background: 'linear-gradient(135deg, #a855f7 0%, #3b82f6 100%)',
                        boxShadow: '0 4px 12px rgba(168, 85, 247, 0.3)'
                      }}
                    >
                      POPULAR
                    </span>
                  )}

                  <div>
                    {/* Tier Name */}
                    <h4 className="fw-bold mb-1" style={{ 
                      fontFamily: "'Space Grotesk', sans-serif", 
                      color: isDark ? '#ffffff' : '#0f172a',
                      fontSize: '1.4rem',
                      marginTop: tier.isPopular ? '8px' : '0'
                    }}>
                      {tier.name}
                    </h4>

                    {/* Tier Price */}
                    <div className="fs-1 fw-bold my-4 d-flex align-items-baseline justify-content-center" style={{ 
                      fontFamily: "'Space Grotesk', sans-serif",
                      color: isDark ? '#ffffff' : '#0f172a'
                    }}>
                      <span style={{ fontSize: '2.5rem' }}>{tier.price}</span>
                      <span className="fs-6 fw-normal ms-1" style={{ color: '#64748b' }}>{tier.billing}</span>
                    </div>

                    {/* Divider line */}
                    <div className="w-100 my-4" style={{ 
                      height: '1px', 
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' 
                    }}></div>

                    {/* Features list */}
                    <ul className="list-unstyled text-start my-4.5 d-flex flex-column gap-3" style={{ 
                      color: isDark ? '#94a3b8' : '#475569',
                      fontSize: '13.5px'
                    }}>
                      {tier.features.map((feat, idx) => (
                        <li className="d-flex align-items-start" key={idx}>
                          <i className="fa-solid fa-circle-check me-2.5 mt-1" style={{ 
                            color: tier.isPopular ? '#a855f7' : '#10b981',
                            fontSize: '15px'
                          }}></i>
                          <span style={{ lineHeight: '1.4' }}>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Get Started Button */}
                  {/* <Link 
                    to={tier.link} 
                    className="btn w-100 py-3 mt-4 d-flex align-items-center justify-content-center" 
                    style={{ 
                      ...tier.btnStyle, 
                      borderRadius: '12px',
                      transition: 'all 0.3s ease',
                      boxShadow: (tier.isPopular && isHovered) ? '0 4px 15px rgba(168, 85, 247, 0.4)' : 'none'
                    }}
                    onMouseOver={(e) => {
                      if (!tier.isPopular) {
                        e.currentTarget.style.backgroundColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.05)';
                      } else {
                        e.currentTarget.style.transform = 'scale(1.02)';
                      }
                    }}
                    onMouseOut={(e) => {
                      if (!tier.isPopular) {
                        e.currentTarget.style.backgroundColor = 'transparent';
                      } else {
                        e.currentTarget.style.transform = 'scale(1)';
                      }
                    }}
                  >
                    {tier.cta}
                    <i className="fa-solid fa-angle-right ms-2 fs-7"></i>
                  </Link> */}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
