import React, { useState } from 'react';

export default function FivePaisaTokenModal({ broker, onGenerateLoginUrl, onClose }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGenerateClick = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await onGenerateLoginUrl(broker.id);
      if (res.success && res.login_url) {
        window.location.href = res.login_url;
      } else {
        setError(res.message || 'Failed to generate 5Paisa login URL. Please check your keys.');
        setLoading(false);
      }
    } catch (err) {
      setError(err.message || 'Failed to generate 5Paisa login URL. Please check your credentials.');
      setLoading(false);
    }
  };

  return (
    <>
      <div 
        className="modal-backdrop fade show" 
        onClick={onClose} 
        style={{ zIndex: 1060, backgroundColor: 'rgba(11, 74, 75, 0.45)' }}
      ></div>
      <div 
        className="modal fade show d-block" 
        tabIndex="-1" 
        style={{ zIndex: 1070 }}
      >
        <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '420px' }}>
          <div className="modal-content border-0 p-4 shadow-lg" style={{ borderRadius: '20px', backgroundColor: 'var(--bg-white)' }}>
            
            {/* Header */}
            <div className="d-flex justify-content-between align-items-center mb-4">
              <h4 className="fw-bold mb-0" style={{ color: 'var(--text-dark)', fontFamily: 'Space Grotesk, sans-serif' }}>
                <i className="fa-solid fa-key me-2 text-teal"></i>
                5Paisa OAuth Session
              </h4>
              <button 
                type="button" 
                className="btn btn-link p-0 text-secondary border-0" 
                onClick={onClose}
                style={{ fontSize: '1.2rem', textDecoration: 'none' }}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            {/* Description */}
            <p className="small text-muted mb-4">
              Generating a daily session token requires logging in to your 5Paisa account. Click below to securely authorize this session.
            </p>

            {error && (
              <div className="alert alert-danger py-2.5 px-3 small rounded-3 mb-4 d-flex align-items-center gap-2">
                <i className="fa-solid fa-circle-exclamation"></i>
                <div>{error}</div>
              </div>
            )}

            {/* Actions */}
            <div className="d-flex flex-column gap-2.5">
              <button
                onClick={handleGenerateClick}
                className="btn btn-teal py-2.5 fw-bold d-flex align-items-center justify-content-center gap-2"
                style={{ borderRadius: '10px' }}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="spinner-border spinner-border-sm" role="status"></span>
                    <span>Generating authorization link...</span>
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-arrow-up-right-from-square"></i>
                    <span>Connect 5Paisa Account</span>
                  </>
                )}
              </button>
              <button
                onClick={onClose}
                className="btn btn-outline-secondary py-2.5 fw-semibold"
                style={{ borderRadius: '10px' }}
                disabled={loading}
              >
                Cancel
              </button>
            </div>

          </div>
        </div>
      </div>
    </>
  );
}
