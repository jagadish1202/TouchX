import React from 'react';

export default function AuthButton({ children, isLoading, loadingText, icon, disabled }) {
  return (
    <button 
      type="submit" 
      className="btn btn-teal w-100 py-2.5 d-flex align-items-center justify-content-center gap-2 fw-semibold text-white"
      disabled={disabled || isLoading}
      style={{ borderRadius: '10px' }}
    >
      {isLoading ? (
        <>
          <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
          <span>{loadingText || 'Loading...'}</span>
        </>
      ) : (
        <>
          {icon && <i className={`fa-solid ${icon}`}></i>}
          <span>{children}</span>
        </>
      )}
    </button>
  );
}
