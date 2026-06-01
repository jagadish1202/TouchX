import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function BrokerConnectionModal({ status, message, onClose }) {
  const [secondsLeft, setSecondsLeft] = useState(10);
  const [timerCancelled, setTimerCancelled] = useState(false);
  const navigate = useNavigate();

  const isSuccess = status === 'success';

  const handleRedirect = () => {
    navigate('/dashboard');
    if (onClose) onClose();
  };

  useEffect(() => {
    if (timerCancelled) return;

    if (secondsLeft <= 0) {
      handleRedirect();
      return;
    }

    const timer = setTimeout(() => {
      setSecondsLeft(prev => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [secondsLeft, timerCancelled]);

  // Prevent background scroll when modal is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  return (
    <div 
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
      style={{
        zIndex: 1060,
        backgroundColor: 'rgba(10, 14, 22, 0.7)',
        backdropFilter: 'blur(8px)',
        transition: 'all 0.3s ease'
      }}
    >
      <div 
        className="card border-0 p-4 shadow-lg text-center"
        style={{
          width: '90%',
          maxWidth: '440px',
          borderRadius: '20px',
          backgroundColor: 'var(--bg-white)',
          border: '1px solid var(--border)',
          transform: 'translateY(0)',
          animation: 'modalSlideUp 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)'
        }}
      >
        <style>{`
          @keyframes modalSlideUp {
            from { transform: translateY(20px); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
          }
          @keyframes pulseCircle {
            0% { transform: scale(0.95); opacity: 0.5; }
            50% { transform: scale(1.05); opacity: 0.8; }
            100% { transform: scale(0.95); opacity: 0.5; }
          }
          .icon-pulse-success {
            animation: pulseCircle 2s infinite ease-in-out;
            background-color: rgba(16, 185, 129, 0.1);
          }
          .icon-pulse-danger {
            animation: pulseCircle 2s infinite ease-in-out;
            background-color: rgba(239, 83, 80, 0.1);
          }
        `}</style>

        {/* Icon & Status Banner */}
        <div className="d-flex justify-content-center mb-4">
          <div 
            className={`rounded-circle d-flex align-items-center justify-content-center ${isSuccess ? 'icon-pulse-success' : 'icon-pulse-danger'}`}
            style={{ width: '80px', height: '80px' }}
          >
            {isSuccess ? (
              <i className="fa-solid fa-circle-check fs-1 text-success" style={{ color: '#10b981' }}></i>
            ) : (
              <i className="fa-solid fa-circle-xmark fs-1 text-danger" style={{ color: '#ef5350' }}></i>
            )}
          </div>
        </div>

        {/* Title & Message */}
        <h4 
          className="fw-bold mb-2 text-dark" 
          style={{ fontFamily: 'Space Grotesk, sans-serif', letterSpacing: '-0.01em' }}
        >
          {isSuccess ? 'Connection Successful!' : 'Connection Failed'}
        </h4>
        
        <p className="text-secondary small mb-4 px-2" style={{ lineHeight: '1.6' }}>
          {message}
        </p>

        {/* Progress Bar & Countdown Timer */}
        {!timerCancelled ? (
          <div className="mb-4">
            <div className="d-flex justify-content-between align-items-center mb-1 small text-muted">
              <span>Redirecting to Dashboard</span>
              <span className="fw-bold text-primary">{secondsLeft}s</span>
            </div>
            <div 
              className="progress" 
              style={{ 
                height: '6px', 
                backgroundColor: 'var(--bg-light)', 
                borderRadius: '3px',
                overflow: 'hidden'
              }}
            >
              <div 
                className={`progress-bar ${isSuccess ? 'bg-success' : 'bg-danger'}`}
                style={{ 
                  width: `${(secondsLeft / 10) * 100}%`, 
                  transition: 'width 1s linear', 
                  borderRadius: '3px' 
                }}
              ></div>
            </div>
          </div>
        ) : (
          <div 
            className="alert alert-light border-0 py-2.5 px-3 mb-4 text-center small text-muted" 
            style={{ borderRadius: '8px', backgroundColor: 'var(--bg-light)' }}
          >
            <i className="fa-solid fa-ban me-2"></i>Auto-redirect paused
          </div>
        )}

        {/* Button Panel */}
        <div className="d-flex flex-column gap-2 mt-2">
          <button
            onClick={handleRedirect}
            className={`btn w-100 py-2.5 fw-bold d-flex align-items-center justify-content-center gap-2 text-white`}
            style={{ 
              borderRadius: '10px', 
              backgroundColor: isSuccess ? '#10b981' : 'var(--primary)',
              border: 'none',
              fontSize: '0.95rem',
              boxShadow: isSuccess ? '0 4px 12px rgba(16, 185, 129, 0.2)' : '0 4px 12px rgba(0,0,0,0.1)'
            }}
          >
            <i className="fa-solid fa-gauge-high"></i>
            <span>Go to Dashboard</span>
          </button>

          <button
            onClick={() => {
              if (timerCancelled) {
                // If already cancelled, acts as "Close"
                if (onClose) onClose();
              } else {
                setTimerCancelled(true);
              }
            }}
            className="btn btn-link w-100 py-2 text-decoration-none fw-semibold text-muted small"
          >
            {timerCancelled ? 'Close & Stay Here' : 'Pause & Stay Here'}
          </button>
        </div>
      </div>
    </div>
  );
}
