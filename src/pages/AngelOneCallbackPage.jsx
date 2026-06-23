import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AngelOneCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { consumeAngelOneTokens } = useAuth();
  const [status, setStatus] = useState('processing'); // processing | success | error
  const [message, setMessage] = useState('Exchanging tokens with Angel One...');
  const hasProcessed = useRef(false);

  useEffect(() => {
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const authToken = searchParams.get('auth_token');
    const feedToken = searchParams.get('feed_token');
    const brokerId = localStorage.getItem('angelone_pending_broker_id');

    if (!authToken || !feedToken) {
      setStatus('error');
      setMessage('No auth_token or feed_token received from Angel One. The login may have been cancelled or failed.');
      return;
    }

    if (!brokerId) {
      setStatus('error');
      setMessage('Could not find the broker session. Please try generating the token again from the Dashboard.');
      return;
    }

    const exchangeToken = async () => {
      try {
        const res = await consumeAngelOneTokens(brokerId, authToken, feedToken);
        if (res.success) {
          setStatus('success');
          setMessage(res.message || 'Angel One access token generated successfully!');
          // Redirect to dashboard after showing success
          setTimeout(() => {
            navigate('/dashboard', { replace: true });
          }, 2500);
        } else {
          setStatus('error');
          setMessage(res.message || 'Token exchange failed. Please try again.');
        }
      } catch (err) {
        setStatus('error');
        setMessage(err.message || 'Failed to exchange token with Angel One. The session may have expired.');
      }
    };

    exchangeToken();
  }, [searchParams, consumeAngelOneTokens, navigate]);

  return (
    <div
      className="min-vh-100 d-flex align-items-center justify-content-center"
      style={{
        background: 'linear-gradient(135deg, #0a0e16 0%, #141c2b 50%, #0f1923 100%)'
      }}
    >
      <style>{`
        @keyframes angeloneCallbackFadeIn {
          from { transform: translateY(30px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        @keyframes angeloneCallbackPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
        @keyframes angeloneSuccessBounce {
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
          animation: 'angeloneCallbackFadeIn 0.5s ease-out',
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
                : 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)'
          }}
        >
          <h5
            className="mb-0 text-white fw-bold"
            style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: '1rem' }}
          >
            <i className="fa-solid fa-key me-2"></i>
            Angel One Token Exchange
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
                  backgroundColor: 'rgba(59, 130, 246, 0.1)',
                  animation: 'angeloneCallbackPulse 1.5s infinite'
                }}
              >
                <div
                  className="spinner-border"
                  style={{ color: '#3b82f6', width: '2.5rem', height: '2.5rem' }}
                  role="status"
                ></div>
              </div>
              <h5 className="fw-bold mb-2" style={{ color: 'var(--text-dark)', fontFamily: 'Space Grotesk, sans-serif' }}>
                Processing Token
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
                  animation: 'angeloneSuccessBounce 0.5s ease-out'
                }}
              >
                <i className="fa-solid fa-circle-check" style={{ fontSize: '2.5rem', color: '#10b981' }}></i>
              </div>
              <h5 className="fw-bold mb-2" style={{ color: 'var(--text-dark)', fontFamily: 'Space Grotesk, sans-serif' }}>
                Token Generated!
              </h5>
              <p className="small mb-3" style={{ color: 'var(--text-medium)' }}>
                {message}
              </p>
              <div
                className="d-flex align-items-center justify-content-center gap-2 small"
                style={{ color: '#3b82f6' }}
              >
                <span className="spinner-border spinner-border-sm" role="status"></span>
                <span>Redirecting to Dashboard...</span>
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
                  animation: 'angeloneSuccessBounce 0.5s ease-out'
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
                    backgroundColor: '#3b82f6',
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
          <span>Secured via SmartAPI Publisher</span>
        </div>
      </div>
    </div>
  );
}
