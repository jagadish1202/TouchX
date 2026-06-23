import React from 'react';

export default function TouchInfo() {
  const contactPoints = [
    {
      title: 'Customer & Technical Support',
      desc: 'Need technical assistance with your broker API integrations, Broker callbacks, or trading terminal setup?',
      email: 'support@touchxtrade.com',
      badge: 'Active 24/7',
      badgeColor: 'rgba(0, 191, 165, 0.15)',
      textColor: '#00bfa5',
      icon: 'fa-solid fa-headset'
    }
  ];

  return (
    <div className="d-flex flex-column gap-4 h-100 justify-content-between">
      <div>
        <h3 className="fw-bold mb-3 text-white" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
          Contact Points
        </h3>
        <p className="small mb-4" style={{ color: '#94a3b8', lineHeight: '1.6' }}>
          Connect directly with the relevant teams to bypass wait queues. For immediate billing or subscription account issues, please raise a ticket directly through the support dashboard.
        </p>

        <div className="d-flex flex-column gap-3.5">
          {contactPoints.map((point) => (
            <div 
              key={point.title}
              className="p-4"
              style={{
                backgroundColor: 'rgba(10, 13, 24, 0.3)',
                border: '1px solid rgba(255, 255, 255, 0.05)',
                borderRadius: '16px',
                transition: 'all 0.3s ease'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = 'rgba(16, 124, 130, 0.3)';
                e.currentTarget.style.backgroundColor = 'rgba(16, 124, 130, 0.05)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.05)';
                e.currentTarget.style.backgroundColor = 'rgba(10, 13, 24, 0.3)';
              }}
            >
              <div className="d-flex justify-content-between align-items-start mb-2">
                <div className="d-flex align-items-center gap-3">
                  <div className="d-flex align-items-center justify-content-center rounded-3" style={{
                    width: '38px',
                    height: '38px',
                    backgroundColor: 'rgba(16, 124, 130, 0.15)',
                    border: '1px solid rgba(16, 124, 130, 0.25)',
                    color: '#90cee2'
                  }}>
                    <i className={`${point.icon} fs-5`}></i>
                  </div>
                  <h5 className="mb-0 fw-bold text-white" style={{ fontSize: '15px', fontFamily: "'Space Grotesk', sans-serif" }}>
                    {point.title}
                  </h5>
                </div>
                <span className="badge px-2.5 py-1 rounded-pill small fw-semibold" style={{
                  backgroundColor: point.badgeColor,
                  color: point.textColor,
                  fontSize: '10px'
                }}>
                  {point.badge}
                </span>
              </div>
              <p className="small mb-3 text-muted" style={{ fontSize: '13px', lineHeight: '1.5' }}>
                {point.desc}
              </p>
              <a 
                href={`mailto:${point.email}`}
                className="fw-bold text-decoration-none small d-inline-flex align-items-center gap-1.5" 
                style={{ color: '#90cee2', transition: 'color 0.2s ease' }}
                onMouseOver={(e) => e.target.style.color = '#ffffff'}
                onMouseOut={(e) => e.target.style.color = '#90cee2'}
              >
                <i className="fa-regular fa-envelope"></i>
                {point.email}
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
