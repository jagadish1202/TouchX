import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function HeroBanner() {
  const navigate = useNavigate();

  return (
    <div 
      className="card border-0 mb-3 p-3 p-md-4 text-white" 
      style={{ 
        background: 'linear-gradient(135deg, #0b4a4b 0%, #008080 100%)', 
        borderRadius: '12px',
        boxShadow: '0 4px 15px rgba(11, 74, 75, 0.2)'
      }}
    >
      <div style={{ maxWidth: '650px' }}>
        <h2 className="fw-bold mb-3" style={{ fontSize: '2.4rem', fontFamily: "'Space Grotesk', sans-serif" }}>
          TouchX Reflex
        </h2>
        <p className="mb-1 fw-medium" style={{ fontSize: '1.15rem', opacity: 0.95 }}>
          Everybody can Trade. Anybody can Trade.
        </p>
        <p className="mb-3" style={{ opacity: 0.8, fontSize: '1rem' }}>
          A new age of trading starts now.
        </p>
        <button 
          onClick={() => {
            const url = window.location.origin + '/terminal';
            const newWin = window.open(url, '_blank', 'popup=yes,width=1600,height=900,resizable=yes,scrollbars=yes');
            if (!newWin || newWin.closed || typeof newWin.closed === 'undefined') {
              // Popup blocked fallback
              navigate('/terminal');
            } else {
              newWin.focus();
            }
          }}
          className="btn d-inline-flex align-items-center gap-2 fw-bold px-4 py-2"
          style={{ 
            backgroundColor: '#D2EBE9', 
            color: '#0b4a4b', 
            border: 'none', 
            borderRadius: '6px',
            fontSize: '1rem',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
          }}
        >
          <i className="fa-solid fa-arrow-up-right-from-square"></i>
          Touch X Window
        </button>
      </div>
    </div>
  );
}
