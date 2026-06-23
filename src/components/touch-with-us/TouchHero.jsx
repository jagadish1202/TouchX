import React from 'react';

export default function TouchHero() {
  return (
    <div className="py-5 position-relative overflow-hidden" style={{ minHeight: '40vh', display: 'flex', alignItems: 'center' }}>

      <div className="container position-relative" style={{ zIndex: 5 }}>
        <div className="row justify-content-center text-center">
          <div className="col-lg-10">
            {/* Elegant glowing badge */}
            <div className="inline-flex items-center px-4 py-2 rounded-full mb-4 animate-fade-in-up" style={{
              background: 'linear-gradient(135deg, rgba(16, 124, 130, 0.2) 0%, rgba(0, 180, 180, 0.15) 100%)',
              border: '1.5px solid rgba(16, 124, 130, 0.35)',
              borderRadius: '30px',
              display: 'inline-flex',
              color: '#90cee2',
              fontSize: '11px',
              letterSpacing: '2px',
              textTransform: 'uppercase',
              fontWeight: '600',
              fontFamily: 'monospace',
              boxShadow: '0 0 25px rgba(16, 124, 130, 0.25)'
            }}>
              Connect with TouchXTrade
            </div>
            
            {/* Main Heading */}
            <h1 className="display-3 fw-extrabold text-white mb-4 animate-fade-in-up delay-200" style={{
              fontFamily: "'Space Grotesk', sans-serif",
              letterSpacing: '-2px',
              background: 'linear-gradient(135deg, #ffffff 30%, #90cee2 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>
              Touch With Us
            </h1>

            {/* Sub-headline */}
            <p className="lead mx-auto mb-0 animate-fade-in-up delay-300" style={{
              color: '#94a3b8',
              fontSize: '1.25rem',
              lineHeight: '1.75',
              maxWidth: '800px'
            }}>
              Have a question about our API services, smart subscription plans, or need direct onboarding help? 
              Our quantitative coordinators and support engineers are here to assist you 24/7.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
