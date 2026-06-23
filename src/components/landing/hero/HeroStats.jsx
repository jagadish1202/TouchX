import React from 'react';

export default function HeroStats({ isDark }) {
  const [hoveredStat, setHoveredStat] = React.useState(null);

  const stats = [
    { title: '5ms', sub: 'Avg Execution Speed', icon: 'fa-bolt-lightning', bg: 'rgba(99, 102, 241, 0.1)', color: '#6366f1' },
    { title: '10K+', sub: 'Active Traders', icon: 'fa-users', bg: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6' },
    { title: '500K+', sub: 'Orders Executed Daily', icon: 'fa-chart-pie', bg: 'rgba(16, 185, 129, 0.1)', color: '#10b981' },
    { title: '10+', sub: 'Broker Integrations', icon: 'fa-link', bg: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b' }
  ];

  return (
    <div className="row g-4 justify-content-center mt-5 pt-3">
      {stats.map((stat, idx) => {
        const isHovered = hoveredStat === idx;
        return (
          <div className="col-lg-3 col-md-6 col-sm-6" key={idx}>
            <div 
              className="p-3 d-flex flex-row align-items-center gap-3.5 h-100" 
              style={{ 
                backgroundColor: isDark 
                  ? (isHovered ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.02)')
                  : 'rgba(255, 255, 255, 0.75)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                border: `1.5px solid ${isHovered ? stat.color : 'rgba(255, 255, 255, 0.07)'}`,
                borderRadius: '16px',
                transform: isHovered ? 'translateY(-4px)' : 'translateY(0)',
                boxShadow: isHovered 
                  ? `0 12px 24px -8px ${stat.color}50` 
                  : '0 8px 32px 0 rgba(0, 0, 0, 0.2)',
                transition: 'all 0.35s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
              onMouseEnter={() => setHoveredStat(idx)}
              onMouseLeave={() => setHoveredStat(null)}
            >
              <div className="d-flex align-items-center justify-content-center rounded-3" style={{ 
                width: '42px', 
                height: '42px', 
                backgroundColor: stat.bg, 
                color: stat.color,
                boxShadow: isHovered ? `0 0 12px ${stat.color}40` : 'none',
                transition: 'all 0.35s ease'
              }}>
                <i className={`fa-solid ${stat.icon} fs-5`}></i>
              </div>
              <div className="text-start">
                <h4 className="m-0 fw-bold font-monospace" style={{ fontSize: '1.45rem', color: isDark ? '#ffffff' : '#0f172a' }}>{stat.title}</h4>
                <span className="text-muted small" style={{ fontSize: '11.5px' }}>{stat.sub}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
