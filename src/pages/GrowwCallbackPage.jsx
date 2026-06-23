import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function GrowwCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { consumeGrowwCode } = useAuth();
  const [status, setStatus] = useState('processing'); // processing | success | error
  const [message, setMessage] = useState('Exchanging authorization credentials with Groww...');
  const hasProcessed = useRef(false);

  useEffect(() => {
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    // Groww redirects might provide 'code', 'auth_code', or 'access_token'
    const authCode = searchParams.get('code') || searchParams.get('auth_code') || searchParams.get('access_token');
    const brokerId = localStorage.getItem('groww_pending_broker_id');

    if (!authCode) {
      setStatus('error');
      setMessage('No credentials or authorization code received from Groww. The authentication may have failed.');
      return;
    }

    if (!brokerId) {
      setStatus('error');
      setMessage('Could not find the pending broker session context. Please initiate token generation again.');
      return;
    }

    const exchangeToken = async () => {
      try {
        const res = await consumeGrowwCode(brokerId, authCode);
        if (res.success) {
          setStatus('success');
          setMessage(res.message || 'Groww daily session connected successfully!');
          // Redirect to dashboard after showing success state
          setTimeout(() => {
            navigate('/dashboard', { replace: true });
          }, 2500);
        } else {
          setStatus('error');
          setMessage(res.message || 'Token exchange failed. Please try again.');
        }
      } catch (err) {
        setStatus('error');
        setMessage(err.message || 'Failed to exchange credentials with Groww. The code may have expired.');
      }
    };

    exchangeToken();
  }, [searchParams, consumeGrowwCode, navigate]);

  return (
    <div
      className="min-vh-100 d-flex align-items-center justify-content-center"
      style={{
        background: 'linear-gradient(135deg, #0a0e16 0%, #111827 50%, #030712 100%)'
      }}
    >
      <style>{`
        @keyframes growwCallbackFadeIn {
          from { transform: translateY(30px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        @keyframes growwCallbackPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
        @keyframes growwSuccessBounce {
          0% { transform: scale(0); opacity: 0; }
          50% { transform: scale(1.2); }
          100% { transform: scale(1); opacity: 1; }
        }
      `}
      </style>

      <div
        className="card border-0 shadow-lg text-center"
        style={{
          width: '90%',
          maxWidth: '460px',
          borderRadius: '24px',
          backgroundColor: 'var(--bg-white)',
          border: '1px solid var(--border)',
          animation: 'growwCallbackFadeIn 0.5s ease-out',
          overflow: 'hidden'
        }}
      >
        {/* Header Bar */}
        <div
          className="py-3 px-4"
          style={{
            background: status === 'success'
              ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
              : status === 'error'
                ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
                : 'linear-gradient(135deg, #00d09c 0%, #00b386 100%)'
          }}
        >
          <h5
            className="mb-0 text-white fw-bold"
            style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: '1rem' }}
          >
            <i className="fa-solid fa-key me-2"></i>
            Groww Token Exchange
          </h5>
        </div>

        {/* Body */}
        <div className="p-5">
          {/* Processing State */}
          {status === 'processing' && (
            <>
              <div
                className="mx-auto mb-4 rounded-circle d-flex align-items-center justify-content-center"
                style={{
                  width: '80px', height: '80px',
                  backgroundColor: 'rgba(0, 208, 156, 0.1)',
                  animation: 'growwCallbackPulse 1.5s infinite'
                }}
              >
                <div
                  className="spinner-border"
                  style={{ color: '#00d09c', width: '2.5rem', height: '2.5rem' }}
                  role="status"
                ></div>
              </div>
              <h5 className="fw-bold mb-2" style={{ color: 'var(--text-dark)', fontFamily: 'Space Grotesk, sans-serif' }}>
                Verifying Authorizations
              </h5>
              <p className="small mb-0" style={{ color: 'var(--text-medium)' }}>
                {message}
              </p>
            </>
          )}

          {/* Success State */}
          {status === 'success' && (
            <>
              <div
                className="mx-auto mb-4 rounded-circle d-flex align-items-center justify-content-center"
                style={{
                  width: '80px', height: '80px',
                  backgroundColor: '#ecfdf5',
                  animation: 'growwSuccessBounce 0.5s ease-out'
                }}
              >
                <i className="fa-solid fa-circle-check" style={{ fontSize: '2.5rem', color: '#10b981' }}></i>
              </div>
              <h5 className="fw-bold mb-2" style={{ color: 'var(--text-dark)', fontFamily: 'Space Grotesk, sans-serif' }}>
                Session Connected!
              </h5>
              <p className="small mb-3" style={{ color: 'var(--text-medium)' }}>
                {message}
              </p>
              <div
                className="d-flex align-items-center justify-content-center gap-2 small"
                style={{ color: '#00d09c' }}
              >
                <span className="spinner-border spinner-border-sm" role="status"></span>
                <span>Returning to Dashboard...</span>
              </div>
            </>
          )}

          {/* Error State */}
          {status === 'error' && (
            <>
              <div
                className="mx-auto mb-4 rounded-circle d-flex align-items-center justify-content-center"
                style={{
                  width: '80px', height: '80px',
                  backgroundColor: '#fef2f2',
                  animation: 'growwSuccessBounce 0.5s ease-out'
                }}
              >
                <i className="fa-solid fa-circle-exclamation" style={{ fontSize: '2.5rem', color: '#ef4444' }}></i>
              </div>
              <h5 className="fw-bold mb-2" style={{ color: 'var(--text-dark)', fontFamily: 'Space Grotesk, sans-serif' }}>
                Token Exchange Failed
              </h5>
              <p className="small mb-4" style={{ color: 'var(--text-medium)' }}>
                {message}
              </p>
              <div className="d-flex gap-2 justify-content-center">
                <button
                  onClick={() => navigate('/dashboard', { replace: true })}
                  className="btn py-2 px-4 fw-bold d-flex align-items-center gap-2 text-white"
                  style={{
                    borderRadius: '10px',
                    backgroundColor: '#00d09c',
                    border: 'none',
                    fontSize: '0.9rem'
                  }}
                >
                  <i className="fa-solid fa-arrow-left"></i>
                  Back to Dashboard
                </button>
                <button
                  onClick={() => window.location.reload()}
                  className="btn btn-outline-secondary py-2 px-4 fw-semibold"
                  style={{ borderRadius: '10px', fontSize: '0.9rem' }}
                >
                  Retry
                </button>
              </div>
            </>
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
          <span>Secured via Groww API Protocol</span>
        </div>
      </div>
    </div>
  );
}
