import React from 'react';

export default function AuthLayout({ children, theme, onToggleTheme }) {
  return (
    <div 
      className="min-vh-100 d-flex align-items-center justify-content-center px-3 py-5 position-relative overflow-hidden" 
      style={{ 
        backgroundColor: 'var(--bg-light)',
        transition: 'background-color 0.3s ease'
      }}
    >
      {/* Subtle Tech Grid Overlay */}
      <div 
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundImage: 'radial-gradient(var(--border) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          opacity: theme === 'dark' ? 0.15 : 0.4,
          pointerEvents: 'none',
          zIndex: 0
        }}
      />

      {/* Decorative Blur Blobs */}
      <div 
        style={{
          position: 'absolute',
          top: '10%',
          left: '10%',
          width: '300px',
          height: '300px',
          background: 'rgba(0, 128, 128, 0.15)',
          borderRadius: '50%',
          filter: 'blur(80px)',
          pointerEvents: 'none',
          zIndex: 0
        }}
      />
      <div 
        style={{
          position: 'absolute',
          bottom: '10%',
          right: '10%',
          width: '350px',
          height: '350px',
          background: 'rgba(0, 191, 165, 0.12)',
          borderRadius: '50%',
          filter: 'blur(90px)',
          pointerEvents: 'none',
          zIndex: 0
        }}
      />

      {/* Floating Corner Theme Switcher */}
      <div style={{ position: 'absolute', top: '24px', right: '24px', zIndex: 10 }}>
        <button 
          onClick={onToggleTheme} 
          className="btn btn-outline-teal px-0 btn-sm d-flex align-items-center justify-content-center shadow-sm"
          style={{ borderRadius: '10px', width: '38px', height: '38px', transition: 'all 0.2s ease', backgroundColor: 'var(--bg-white)', borderColor: 'var(--border)' }}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          <i className={`fa-solid ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`}></i>
        </button>
      </div>

      <div 
        className="position-relative"
        style={{ zIndex: 1, width: '100%', display: 'flex', justifyContent: 'center' }}
      >
        {children}
      </div>
    </div>
  );
}
