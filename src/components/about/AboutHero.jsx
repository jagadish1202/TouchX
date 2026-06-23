import React from 'react';

export default function AboutHero() {
  return (
    <div className="py-5 position-relative overflow-hidden" style={{ minHeight: '50vh', display: 'flex', alignItems: 'center' }}>

      <div className="container position-relative" style={{ zIndex: 5 }}>
        <div className="row justify-content-center text-center">
          <div className="col-lg-10">
            
            {/* Giant Title */}
            <h1 className="display-4 fw-extrabold text-white mb-4 animate-fade-in-up delay-200" style={{
              letterSpacing: '-1.5px',
              background: 'linear-gradient(135deg, #ffffff 0%, #a5b4fc 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>
              About TouchXTrade
            </h1>

            {/* Paragraph content */}
            <p className="lead mx-auto mb-0 animate-fade-in-up delay-300" style={{
              color: 'var(--text)',
              fontSize: '1.2rem',
              lineHeight: '1.75',
              maxWidth: '1000px'
            }}>
              TouchXTrade is a next-generation trading platform developed by <strong>Adcaps Fincub Future Private Limited</strong> to
              empower traders with fast, intelligent, and data-driven trading experiences. Our mission is to simplify the
              way traders analyze markets, manage risk, and execute trades through a unified and intuitive platform.
              Whether you're a beginner building confidence or an experienced trader seeking speed and precision,
              TouchXTrade provides the tools you need to make informed decisions in today's dynamic financial markets.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
