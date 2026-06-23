import React from 'react';

export default function RatFeaturesWhy({ isDark }) {
  const items = [
    { title: 'Anti-Overtrading Protocol', desc: 'Define hard caps on total trades per day. Once reached, RAT locks down placing new entries to secure your daily gains.', icon: 'fa-shield-halved', color: '#ef4444' },
    { title: 'Revenge Trading Shield', desc: 'When you take consecutive losses, RAT forces a cooling-off period to prevent emotional double-downs.', icon: 'fa-ban', color: '#fbbf24' },
    { title: 'Realistic Simulation Engine', desc: 'Test strategies with NIFTY/BANKNIFTY options contracts. Orders execute matching authentic exchange parameters and tick-by-tick live pricing.', icon: 'fa-microchip', color: '#22d3ee' }
  ];

  return (
    <div className="text-start pe-lg-3">
      <h3 className="fw-bold mb-4" style={{ fontFamily: "'Space Grotesk', sans-serif", color: isDark ? '#ffffff' : '#0f172a' }}>
        Why Risk Access Techniques?
      </h3>
      <p className="text-muted mb-4" style={{ fontSize: '15px', lineHeight: '1.6' }}>
        Active trading requires more than just clean charts — it requires flawless execution discipline. 
        RAT acts as a strict guardrail between your capital and emotional market decisions.
      </p>
      
      <div className="d-flex flex-column gap-3.5">
        {items.map((item, idx) => (
          <div className="d-flex gap-3" key={idx}>
            <div className="d-flex align-items-center justify-content-center rounded-circle shrink-0" style={{
              width: '38px',
              height: '38px',
              backgroundColor: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.06)',
              color: item.color
            }}>
              <i className={`fa-solid ${item.icon} fs-6`}></i>
            </div>
            <div>
              <h6 className="fw-bold mb-1" style={{ fontSize: '14.5px', color: isDark ? '#ffffff' : '#0f172a' }}>{item.title}</h6>
              <p className="text-muted mb-0" style={{ fontSize: '13px', lineHeight: '1.5' }}>{item.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
