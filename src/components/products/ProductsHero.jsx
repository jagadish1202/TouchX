import React from 'react';

export default function ProductsHero() {
  return (
    <div className="py-5 position-relative overflow-hidden" style={{ minHeight: '40vh', display: 'flex', alignItems: 'center' }}>

      <div className="container position-relative" style={{ zIndex: 5 }}>
        <div className="row justify-content-center text-center">
          <div className="col-lg-10">
            {/* Elegant glowing badge */}
            <div className="inline-flex items-center px-4 py-2 rounded-full mb-4 animate-fade-in-up" style={{
              background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.2) 0%, rgba(16, 124, 130, 0.2) 100%)',
              border: '1.5px solid rgba(16, 124, 130, 0.35)',
              borderRadius: '30px',
              display: 'inline-flex',
              color: '#90cee2',
              fontSize: '11px',
              letterSpacing: '2px',
              textTransform: 'uppercase',
              fontWeight: '600',
              fontFamily: 'monospace',
              boxShadow: '0 0 25px rgba(168, 85, 247, 0.2)'
            }}>
              Advanced Product Suite
            </div>
            
            {/* Giant Title */}
            <h1 className="display-3 fw-extrabold text-white mb-4 animate-fade-in-up delay-200" style={{
              fontFamily: "'Space Grotesk', sans-serif",
              letterSpacing: '-2px',
              background: 'linear-gradient(135deg, #ffffff 40%, #c084fc 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>
              Explore Our Tools
            </h1>

            {/* Subheading */}
            <p className="lead mx-auto mb-0 animate-fade-in-up delay-300" style={{
              color: '#94a3b8',
              fontSize: '1.25rem',
              lineHeight: '1.75',
              maxWidth: '850px'
            }}>
              TouchXTrade delivers institutional-grade trading systems, low-latency execution engines, 
              options visualization desks, machine learning signal processors, and advanced risk management platforms.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
