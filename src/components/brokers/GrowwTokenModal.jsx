import React, { useState, useEffect } from 'react';

export default function GrowwTokenModal({ broker, onGenerateLoginUrl, onGenerateSession, onClose }) {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null); // { type: 'success'|'error', message }

  // Prevent background scroll when modal is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  const handleRedirectFlow = async () => {
    setIsLoading(true);
    setResult(null);

    try {
      const res = await onGenerateLoginUrl(broker.id);
      if (res.login_url) {
        setResult({
          type: 'success',
          message: 'Redirecting to Groww Developer Console...'
        });
        // Save broker ID to localStorage for the callback page
        localStorage.setItem('groww_pending_broker_id', broker.id);
        setTimeout(() => {
          window.location.href = res.login_url;
          onClose();
        }, 1200);
      }
    } catch (err) {
      setResult({
        type: 'error',
        message: err.message || 'Failed to initiate redirect flow.'
      });
      setIsLoading(false);
    }
  };

  const handleGenerateSession = async () => {
    setIsLoading(true);
    setResult(null);

    try {
      const res = await onGenerateSession(broker.id);
      if (res.success) {
        setResult({
          type: 'success',
          message: res.message || 'Groww session token generated successfully!'
        });
        // Auto close after brief delay to let user see success state
        setTimeout(() => {
          onClose();
        }, 2000);
      } else {
        setResult({
          type: 'error',
          message: res.message || 'Token generation failed. Please try again.'
        });
        setIsLoading(false);
      }
    } catch (err) {
      setResult({
        type: 'error',
        message: err.message || 'Failed to generate Groww token. Please verify your API Key and Secret.'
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
          maxWidth: '480px',
          borderRadius: '20px',
          backgroundColor: 'var(--bg-white)',
          border: '1px solid var(--border)',
          animation: 'growwModalSlideUp 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)',
          overflow: 'hidden'
        }}
      >
        <style>{`
          @keyframes growwModalSlideUp {
            from { transform: translateY(20px); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
          }
          @keyframes growwPulse {
            0%, 100% { box-shadow: 0 0 0 0 rgba(0, 208, 156, 0.3); }
            50% { box-shadow: 0 0 0 12px rgba(0, 208, 156, 0); }
          }
          @keyframes growwRedirectPulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
          }
        `}</style>

        {/* Header */}
        <div
          className="d-flex align-items-center justify-content-between px-4 py-3"
          style={{
            background: 'linear-gradient(135deg, #00d09c 0%, #00b386 100%)',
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
                animation: 'growwPulse 2s infinite'
              }}
            >
              <i className="fa-solid fa-key text-white fs-5"></i>
            </div>
            <div>
              <h5 className="mb-0 text-white fw-bold" style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: '1.05rem' }}>
                Generate Groww Token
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
              backgroundColor: '#E6F8F4',
              border: '1px solid #B3EDE0',
              borderRadius: '10px',
              color: '#008564'
            }}
          >
            <i className="fa-solid fa-shield-halved fs-5 mt-1"></i>
            <div className="small" style={{ lineHeight: '1.5' }}>
              <strong>Groww Authentication options:</strong> You can either generate your token directly in the background, or redirect to the Groww portal for standard callback handling.
            </div>
          </div>

          {/* Result Message */}
          {result && (
            <div
              className="d-flex align-items-center gap-2 mb-3 p-3"
              style={{
                backgroundColor: result.type === 'success' ? '#E6F8F4' : '#FEE8E6',
                border: `1px solid ${result.type === 'success' ? '#B3EDE0' : '#FDCAC5'}`,
                borderRadius: '10px',
                color: result.type === 'success' ? '#008564' : '#DA1E28'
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
                    backgroundColor: '#00d09c',
                    color: 'white', fontSize: '0.75rem', fontWeight: 700
                  }}
                >1</div>
                <div className="small" style={{ color: 'var(--text-dark)', lineHeight: '1.5' }}>
                  Ensure your TouchX server static IP is whitelisted in your <strong>Groww Developer Portal</strong>.
                </div>
              </div>
              <div className="d-flex align-items-start gap-3 mb-3">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{
                    width: '28px', height: '28px',
                    backgroundColor: '#00d09c',
                    color: 'white', fontSize: '0.75rem', fontWeight: 700
                  }}
                >2</div>
                <div className="small" style={{ color: 'var(--text-dark)', lineHeight: '1.5' }}>
                  Select <strong>"Redirect to Groww"</strong> if you want to complete authentication via the redirect callback flow.
                </div>
              </div>
              <div className="d-flex align-items-start gap-3">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{
                    width: '28px', height: '28px',
                    backgroundColor: '#00d09c',
                    color: 'white', fontSize: '0.75rem', fontWeight: 700
                  }}
                >3</div>
                <div className="small" style={{ color: 'var(--text-dark)', lineHeight: '1.5' }}>
                  Alternatively, click <strong>"Direct Fetch"</strong> to retrieve the access token programmatically.
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          {(!result || result.type === 'error') && (
            <div className="d-flex flex-column gap-2">
              <div className="d-flex gap-2">
                <button
                  type="button"
                  onClick={handleRedirectFlow}
                  className="btn flex-grow-1 py-2.5 fw-bold d-flex align-items-center justify-content-center gap-2 text-white"
                  style={{
                    borderRadius: '10px',
                    backgroundColor: '#00d09c',
                    border: 'none',
                    fontSize: '0.9rem',
                    boxShadow: '0 4px 12px rgba(0, 208, 156, 0.25)',
                    opacity: isLoading ? 0.7 : 1,
                    cursor: isLoading ? 'not-allowed' : 'pointer'
                  }}
                  disabled={isLoading}
                >
                  <i className="fa-solid fa-arrow-up-right-from-square"></i>
                  <span>Redirect to Groww</span>
                </button>
                <button
                  type="button"
                  onClick={handleGenerateSession}
                  className="btn btn-outline-teal py-2.5 px-3 fw-bold"
                  style={{
                    borderRadius: '10px',
                    fontSize: '0.9rem',
                    borderColor: '#00d09c',
                    color: '#00d09c'
                  }}
                  disabled={isLoading}
                >
                  Direct Fetch
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="btn btn-outline-secondary py-2 fw-semibold w-100"
                style={{ borderRadius: '10px', fontSize: '0.9rem' }}
                disabled={isLoading}
              >
                Cancel
              </button>
            </div>
          )}

          {/* Redirecting/Loading state */}
          {result && result.type === 'success' && (
            <div className="text-center py-3">
              <div
                className="spinner-border mb-3"
                style={{ color: '#00d09c', width: '2.5rem', height: '2.5rem' }}
                role="status"
              ></div>
              <p className="small fw-semibold mb-0" style={{ color: 'var(--text-dark)', animation: 'growwRedirectPulse 1.5s infinite' }}>
                Connecting to Groww...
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
          <span>Secured via Groww Trading API Protocol</span>
        </div>
      </div>
    </div>
  );
}
