import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../utils/api';

export default function KotakNeoTokenModal({ broker, onClose }) {
  const { fetchBrokers } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Login fields
  const [totp, setTotp] = useState('');
  const [mpin, setMpin] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await api.post(`/api/v1/brokers/${broker.id}/kotakneo/totp-login`, {
        totp,
        mpin
      });

      if (res.success) {
        setSuccess('Kotak Neo session activated successfully!');
        // Refresh broker state in AuthContext
        if (fetchBrokers) {
          await fetchBrokers();
        }
        setTimeout(() => {
          onClose();
        }, 1500);
      } else {
        setError(res.message || 'Kotak Neo login failed. Please check your TOTP and MPIN.');
        setLoading(false);
      }
    } catch (err) {
      setError(err.message || 'Kotak Neo login failed. Please check your credentials.');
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
        <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '440px' }}>
          <div className="modal-content border-0 p-4 shadow-lg" style={{ borderRadius: '20px', backgroundColor: 'var(--bg-white)' }}>

            {/* Header */}
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h4 className="fw-bold mb-0" style={{ color: 'var(--text-dark)', fontFamily: 'Space Grotesk, sans-serif' }}>
                <i className="fa-solid fa-key me-2 text-teal"></i>
                Kotak Neo Session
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

            {error && (
              <div className="alert alert-danger py-2.5 px-3 small rounded-3 mb-4 d-flex align-items-center gap-2">
                <i className="fa-solid fa-circle-exclamation"></i>
                <div>{error}</div>
              </div>
            )}

            {success && (
              <div className="alert alert-success py-2.5 px-3 small rounded-3 mb-4 d-flex align-items-center gap-2">
                <i className="fa-solid fa-circle-check"></i>
                <div>{success}</div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
              <p className="small text-muted mb-1">
                Enter your TOTP from your authenticator app and your 6-digit MPIN to generate a Kotak Neo trading session.
              </p>

              <div>
                <label className="form-label small fw-semibold" style={{ color: 'var(--text)' }}>
                  Client ID (UCC)
                </label>
                <input
                  type="text"
                  className="form-control bg-light"
                  value={broker.clientId || broker.client_id || ''}
                  readOnly
                  style={{ borderRadius: '8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '14px' }}
                />
              </div>

              <div>
                <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>
                  TOTP Code
                </label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Enter 6-digit TOTP from authenticator"
                  value={totp}
                  onChange={(e) => setTotp(e.target.value)}
                  style={{ borderRadius: '8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '14px' }}
                  required
                  disabled={loading}
                  maxLength={6}
                  autoComplete="one-time-code"
                />
              </div>

              <div>
                <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>
                  MPIN
                </label>
                <input
                  type="password"
                  className="form-control"
                  placeholder="Enter 6-digit MPIN"
                  value={mpin}
                  onChange={(e) => setMpin(e.target.value)}
                  style={{ borderRadius: '8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '14px' }}
                  required
                  disabled={loading}
                  maxLength={6}
                />
              </div>

              <div className="d-flex flex-column gap-2 mt-2">
                <button
                  type="submit"
                  className="btn btn-teal py-2.5 fw-bold d-flex align-items-center justify-content-center gap-2"
                  style={{ borderRadius: '10px' }}
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm" role="status"></span>
                      <span>Authenticating...</span>
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-key"></i>
                      <span>Generate Session</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            <button
              onClick={onClose}
              className="btn btn-outline-secondary py-2.5 fw-semibold mt-3 w-100"
              style={{ borderRadius: '10px' }}
              disabled={loading}
            >
              Close
            </button>

          </div>
        </div>
      </div>
    </>
  );
}
