import React, { useState, useEffect } from 'react';

export default function AngelOneTokenModal({ broker, onGenerateLoginUrl, onClose }) {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null); // { type: 'success'|'error', message }

  // Prevent background scroll when modal is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  const handleGenerateLoginUrl = async () => {
    setIsLoading(true);
    setResult(null);

    try {
      const res = await onGenerateLoginUrl(broker.id);
      if (res.login_url) {
        setResult({
          type: 'success',
          message: 'Login URL generated! Redirecting to Angel One...'
        });
        // Redirect to Angel One publisher login page after a brief delay
        setTimeout(() => {
          window.location.href = res.login_url;
          onClose();
        }, 1200);
      }
    } catch (err) {
      setResult({
        type: 'error',
        message: err.message || 'Failed to generate login URL. Please check your API key.'
      });
      setIsLoading(false);
    }
  };

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
      style={{
        zIndex: 1060,
        backgroundColor: 'rgba(0, 0, 0, 0.25)',
        transition: 'all 0.3s ease'
      }}
      onClick={(e) => { if (e.target === e.currentTarget && !isLoading) onClose(); }}
    >
      <div
        className="card border-0 shadow-lg"
        style={{
          width: '90%',
          maxWidth: '460px',
          borderRadius: '20px',
          backgroundColor: 'var(--bg-white)',
          border: '1px solid var(--border)',
          animation: 'angeloneModalSlideUp 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)',
          overflow: 'hidden'
        }}
      >
        <style>{`
          @keyframes angeloneModalSlideUp {
            from { transform: translateY(20px); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
          }
          @keyframes angelonePulse {
            0%, 100% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.3); }
            50% { box-shadow: 0 0 0 12px rgba(59, 130, 246, 0); }
          }
          @keyframes angeloneRedirectPulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
          }
        `}</style>

        {/* Header */}
        <div
          className="d-flex align-items-center justify-content-between px-4 py-3"
          style={{
            background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
            borderBottom: '1px solid rgba(255,255,255,0.1)'
          }}
        >
          <div className="d-flex align-items-center gap-3">
            <div
              className="rounded-circle d-flex align-items-center justify-content-center"
              style={{
                width: '42px',
                height: '42px',
                backgroundColor: 'rgba(255,255,255,0.2)',
                animation: 'angelonePulse 2s infinite'
              }}
            >
              <i className="fa-solid fa-key text-white fs-5"></i>
            </div>
            <div>
              <h5 className="mb-0 text-white fw-bold" style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: '1.05rem' }}>
                Generate Angel One Token
              </h5>
              <span className="text-white-50" style={{ fontSize: '0.78rem' }}>
                Client ID: {broker?.clientId || broker?.client_id || 'N/A'}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="btn btn-link text-white-50 p-0"
            disabled={isLoading}
            style={{ fontSize: '1.2rem', textDecoration: 'none' }}
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        {/* Body */}
        <div className="p-4">
          {/* Info Banner */}
          <div
            className="d-flex align-items-start gap-2 mb-3 p-3"
            style={{
              backgroundColor: '#EFF6FF',
              border: '1px solid #BFDBFE',
              borderRadius: '10px',
              color: '#1E40AF'
            }}
          >
            <i className="fa-solid fa-shield-halved fs-5 mt-1"></i>
            <div className="small" style={{ lineHeight: '1.5' }}>
              <strong>Publisher OAuth Login:</strong> You will be redirected to Angel One's secure portal to authorize access. After logging in, you'll be redirected back to TouchX with your access tokens automatically.
            </div>
          </div>

          {/* Result Message */}
          {result && (
            <div
              className={`d-flex align-items-center gap-2 mb-3 p-3`}
              style={{
                backgroundColor: result.type === 'success' ? '#EFF6FF' : '#FFEBEE',
                border: `1px solid ${result.type === 'success' ? '#BFDBFE' : '#FFCDD2'}`,
                borderRadius: '10px',
                color: result.type === 'success' ? '#1E40AF' : '#C62828'
              }}
            >
              <i className={`fa-solid ${result.type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation'} fs-5`}></i>
              <span className="small fw-medium">{result.message}</span>
            </div>
          )}

          {/* Flow Steps */}
          {(!result || result.type === 'error') && (
            <div className="mb-4">
              <div className="d-flex align-items-start gap-3 mb-3">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{
                    width: '28px', height: '28px',
                    backgroundColor: '#3b82f6',
                    color: 'white', fontSize: '0.75rem', fontWeight: 700
                  }}
                >1</div>
                <div className="small" style={{ color: 'var(--text-dark)', lineHeight: '1.5' }}>
                  Click <strong>"Redirect to Angel One"</strong> to open the SmartAPI login page
                </div>
              </div>
              <div className="d-flex align-items-start gap-3 mb-3">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{
                    width: '28px', height: '28px',
                    backgroundColor: '#3b82f6',
                    color: 'white', fontSize: '0.75rem', fontWeight: 700
                  }}
                >2</div>
                <div className="small" style={{ color: 'var(--text-dark)', lineHeight: '1.5' }}>
                  Log in with your Client ID, 4-digit MPIN, and TOTP code on Angel One
                </div>
              </div>
              <div className="d-flex align-items-start gap-3">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{
                    width: '28px', height: '28px',
                    backgroundColor: '#3b82f6',
                    color: 'white', fontSize: '0.75rem', fontWeight: 700
                  }}
                >3</div>
                <div className="small" style={{ color: 'var(--text-dark)', lineHeight: '1.5' }}>
                  You will be automatically redirected back to TouchX and activated
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          {(!result || result.type === 'error') && (
            <div className="d-flex gap-2">
              <button
                type="button"
                onClick={handleGenerateLoginUrl}
                className="btn flex-grow-1 py-2 fw-bold d-flex align-items-center justify-content-center gap-2 text-white"
                style={{
                  borderRadius: '10px',
                  backgroundColor: '#3b82f6',
                  border: 'none',
                  fontSize: '0.95rem',
                  boxShadow: '0 4px 12px rgba(59, 130, 246, 0.25)',
                  opacity: isLoading ? 0.7 : 1,
                  cursor: isLoading ? 'not-allowed' : 'pointer'
                }}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <span className="spinner-border spinner-border-sm" role="status"></span>
                    <span>Generating login URL...</span>
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-arrow-up-right-from-square"></i>
                    <span>Redirect to Angel One</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="btn btn-outline-secondary py-2 px-3 fw-semibold"
                style={{ borderRadius: '10px', fontSize: '0.95rem' }}
                disabled={isLoading}
              >
                Cancel
              </button>
            </div>
          )}

          {/* Redirecting state */}
          {result && result.type === 'success' && (
            <div className="text-center py-3">
              <div
                className="spinner-border mb-3"
                style={{ color: '#3b82f6', width: '2.5rem', height: '2.5rem' }}
                role="status"
              ></div>
              <p className="small fw-semibold mb-0" style={{ color: 'var(--text-dark)', animation: 'angeloneRedirectPulse 1.5s infinite' }}>
                Redirecting to Angel One secure portal...
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-4 py-2 d-flex align-items-center justify-content-center gap-2"
          style={{
            backgroundColor: 'var(--bg-light)',
            borderTop: '1px solid var(--border)',
            fontSize: '0.72rem',
            color: 'var(--text-light)'
          }}
        >
          <i className="fa-solid fa-lock"></i>
          <span>Secured via SmartAPI Publisher • Token valid for 24 hours</span>
        </div>
      </div>
    </div>
  );
}
