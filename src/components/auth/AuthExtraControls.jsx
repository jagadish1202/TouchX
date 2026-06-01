import React from 'react';

export default function AuthExtraControls({
  rememberMe,
  onRememberMeChange,
  forgotPasswordLink = '#forgot',
  rememberMeLabel = 'Remember Me',
  forgotPasswordLabel = 'Forgot Password?'
}) {
  return (
    <div className="d-flex align-items-center justify-content-between mb-4">
      <div className="form-check mb-0">
        <input 
          className="form-check-input" 
          type="checkbox" 
          id="rememberMeCheck" 
          checked={rememberMe}
          onChange={onRememberMeChange}
          style={{ cursor: 'pointer' }}
        />
        <label 
          className="form-check-label small" 
          htmlFor="rememberMeCheck"
          style={{ color: 'var(--text-medium)', cursor: 'pointer', fontWeight: '500' }}
        >
          {rememberMeLabel}
        </label>
      </div>
      <a 
        href={forgotPasswordLink} 
        className="small fw-semibold text-decoration-none" 
        style={{ color: 'var(--primary)', fontSize: '12px' }}
      >
        {forgotPasswordLabel}
      </a>
    </div>
  );
}
