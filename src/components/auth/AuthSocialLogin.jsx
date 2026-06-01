import React from 'react';

export default function AuthSocialLogin({ 
  dividerText = 'OR CONTINUE WITH', 
  onGoogleClick 
}) {
  return (
    <>
      {/* Social Login Options (Google Only with Official SVG) */}
      <div className="mb-2">
        <button 
          type="button" 
          onClick={onGoogleClick}
          className="btn btn-outline-teal w-100 py-2 d-flex align-items-center justify-content-center gap-2 fw-semibold"
          style={{ 
            borderRadius: '10px', 
            fontSize: '13px', 
            backgroundColor: 'var(--bg-white)', 
            borderColor: 'var(--border)', 
            color: 'var(--text-dark)', 
            transition: 'all 0.2s ease' 
          }}
        >
          {/* Authentic Multi-Color Google SVG Vector */}
          <svg width="18" height="18" viewBox="0 0 18 18" style={{ marginRight: '2px' }}>
            <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" fill="#4285F4"/>
            <path d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.938 5.48 18 9 18z" fill="#34A853"/>
            <path d="M3.964 10.707c-.18-.54-.282-1.117-.282-1.707s.102-1.167.282-1.707V4.96H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.04l3.007-2.333z" fill="#FBBC05"/>
            <path d="M9 3.58c1.32 0 2.508.454 3.44 1.345l2.582-2.58C13.463.804 11.426 0 9 0 5.48 0 2.438 2.062.957 5.96l3.007 2.332C4.672 5.164 6.656 3.58 9 3.58z" fill="#EA4335"/>
          </svg>
          <span>Continue with Google</span>
        </button>
      </div>

      {/* OR Divider (Snug and Height Controlled) */}
      {dividerText && (
        <div className="text-center my-3 position-relative d-flex align-items-center justify-content-center" style={{ height: '20px' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, borderTop: '1px solid var(--border)', opacity: 0.15 }}></div>
          <span 
            className="px-2 small fw-semibold position-relative" 
            style={{ backgroundColor: 'var(--bg-white)', color: 'var(--text-light)', fontSize: '10px', zIndex: 1 }}
          >
            {dividerText}
          </span>
        </div>
      )}
    </>
  );
}
