import React from 'react';

export default function PricingTierCard({
  planName,
  subtitle,
  price,
  features,
  isActive,
  isLoading,
  onCheckout,
  isPopular
}) {
  return (
    <div className="col-md-5 col-lg-4">
      <div 
        className="card border-0 p-4 h-100 text-center position-relative" 
        style={{ 
          backgroundColor: 'var(--bg-white)', 
          borderRadius: '16px',
          boxShadow: isPopular ? '0 8px 30px rgba(0, 128, 128, 0.08)' : '0 4px 15px rgba(0,0,0,0.02)',
          border: isPopular ? '2px solid var(--primary)' : '1px solid var(--border)'
        }}
      >
        {isPopular && (
          <span 
            className="badge badge-recommended text-white fw-bold position-absolute top-0 start-50 translate-middle py-1.5 px-3"
            style={{ borderRadius: '20px', fontSize: '0.75rem', letterSpacing: '0.5px' }}
          >
            MOST RECOMMENDED
          </span>
        )}

        <h3 className="fw-bold text-dark mb-3 mt-2" style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: '1.5rem' }}>{planName}</h3>
        
        <div className="fs-1 fw-bold mb-1" style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: '2.5rem', color: 'var(--primary)' }}>
          ₹{price.toLocaleString('en-IN')}
        </div>
        <div className="text-secondary small mb-4" style={{ fontSize: '0.85rem' }}>{subtitle}</div>

        <ul className="list-unstyled text-start text-secondary small my-4 flex-grow-1">
          {features.map((f, i) => (
            <li 
              key={i} 
              className="mb-2.5 d-flex gap-2 align-items-start" 
            >
              <i className="fa-solid fa-check mt-1" style={{ color: 'var(--primary)' }}></i>
              <span dangerouslySetInnerHTML={{ __html: f.text }} style={{ color: 'var(--text-dark)', fontSize: '0.925rem' }}></span>
            </li>
          ))}
        </ul>

        <button 
          onClick={isActive ? undefined : onCheckout}
          className={`btn w-100 py-2.5 d-flex align-items-center justify-content-center gap-2 fw-semibold ${isActive ? 'btn-active-plan' : ''}`}
          disabled={isLoading}
          style={{ 
            borderRadius: '10px',
            backgroundColor: isActive ? undefined : 'var(--primary)',
            color: isActive ? undefined : '#ffffff',
            border: isActive ? undefined : 'none',
            cursor: isActive ? 'default' : 'pointer',
            boxShadow: isActive ? 'none' : '0 4px 14px rgba(0, 128, 128, 0.2)'
          }}
        >
          {isLoading && (
            <span className="spinner-border spinner-border-sm" role="status"></span>
          )}
          <span>{isActive ? 'Plan Active' : 'Buy Now'}</span>
        </button>
      </div>
    </div>
  );
}
