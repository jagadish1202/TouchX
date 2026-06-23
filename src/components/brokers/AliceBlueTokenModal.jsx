import React, { useState, useEffect } from 'react';

export default function AliceBlueTokenModal({ broker, onGenerateLoginUrl, onClose }) {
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
          message: 'Login URL generated! Redirecting to Alice Blue Login...'
        });
        // Redirect to Alice Blue login page after a brief delay
        setTimeout(() => {
          window.location.href = res.login_url;
          onClose();
        }, 1200);
      }
    } catch (err) {
      setResult({
        type: 'error',
        message: err.message || 'Failed to generate login URL. Please check your API key (App Code).'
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
          animation: 'aliceblueModalSlideUp 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)',
          overflow: 'hidden'
        }}
      >
        <style>{`
          @keyframes aliceblueModalSlideUp {
            from { transform: translateY(20px); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
          }
          @keyframes alicebluePulse {
            0%, 100% { box-shadow: 0 0 0 0 rgba(0, 82, 204, 0.3); }
            50% { box-shadow: 0 0 0 12px rgba(0, 82, 204, 0); }
          }
          @keyframes aliceblueRedirectPulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
          }
        `}</style>

        {/* Header */}
        <div
          className="d-flex align-items-center justify-content-between px-4 py-3"
          style={{
            background: 'linear-gradient(135deg, #0052cc 0%, #007aff 100%)',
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
                animation: 'alicebluePulse 2s infinite'
              }}
            >
              <i className="fa-solid fa-key text-white fs-5"></i>
            </div>
            <div>
              <h5 className="mb-0 text-white fw-bold" style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: '1.05rem' }}>
                Generate Alice Blue Token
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
              backgroundColor: '#E8F0FE',
              border: '1px solid #D2E3FC',
              borderRadius: '10px',
              color: '#1A73E8'
            }}
          >
            <i className="fa-solid fa-shield-halved fs-5 mt-1"></i>
            <div className="small" style={{ lineHeight: '1.5' }}>
              <strong>Alice Blue ANT SSO Login:</strong> You will be redirected to Alice Blue's secure authorization page. After authenticating, Alice Blue will redirect back to TouchX to finalize your access session.
            </div>
          </div>

          {/* Result Message */}
          {result && (
            <div
              className="d-flex align-items-center gap-2 mb-3 p-3"
              style={{
                backgroundColor: result.type === 'success' ? '#E8F0FE' : '#FEE8E6',
                border: `1px solid ${result.type === 'success' ? '#D2E3FC' : '#FDCAC5'}`,
                borderRadius: '10px',
                color: result.type === 'success' ? '#1A73E8' : '#DA1E28'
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
                    backgroundColor: '#0052cc',
                    color: 'white', fontSize: '0.75rem', fontWeight: 700
                  }}
                >1</div>
                <div className="small" style={{ color: 'var(--text-dark)', lineHeight: '1.5' }}>
                  Click <strong>"Redirect to Alice Blue"</strong> to open the authorization portal.
                </div>
              </div>
              <div className="d-flex align-items-start gap-3 mb-3">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{
                    width: '28px', height: '28px',
                    backgroundColor: '#0052cc',
                    color: 'white', fontSize: '0.75rem', fontWeight: 700
                  }}
                >2</div>
                <div className="small" style={{ color: 'var(--text-dark)', lineHeight: '1.5' }}>
                  Authenticate via Alice Blue credentials & verification codes.
                </div>
              </div>
              <div className="d-flex align-items-start gap-3">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{
                    width: '28px', height: '28px',
                    backgroundColor: '#0052cc',
                    color: 'white', fontSize: '0.75rem', fontWeight: 700
                  }}
                >3</div>
                <div className="small" style={{ color: 'var(--text-dark)', lineHeight: '1.5' }}>
                  TouchX will securely intercept the callback parameters and generate your daily active session.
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
                  backgroundColor: '#0052cc',
                  border: 'none',
                  fontSize: '0.95rem',
                  boxShadow: '0 4px 12px rgba(0, 82, 204, 0.25)',
                  opacity: isLoading ? 0.7 : 1,
                  cursor: isLoading ? 'not-allowed' : 'pointer'
                }}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <span className="spinner-border spinner-border-sm" role="status"></span>
                    <span>Generating authorization...</span>
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-arrow-up-right-from-square"></i>
                    <span>Redirect to Alice Blue</span>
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
                style={{ color: '#0052cc', width: '2.5rem', height: '2.5rem' }}
                role="status"
              ></div>
              <p className="small fw-semibold mb-0" style={{ color: 'var(--text-dark)', animation: 'aliceblueRedirectPulse 1.5s infinite' }}>
                Redirecting to Alice Blue login dialog...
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
          <span>Secured via Alice Blue ANT API v2 Protocol</span>
        </div>
      </div>
    </div>
  );
}
