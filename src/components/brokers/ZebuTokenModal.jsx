import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../utils/api';

export default function ZebuTokenModal({ broker, onClose }) {
  const { fetchBrokers } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Base login fields
  const [password, setPassword] = useState('');
  const [twoFa, setTwoFa] = useState('');

  const handleBaseSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await api.post(`/api/v1/brokers/${broker.id}/zebu/base-login`, {
        password,
        two_fa: twoFa
      });

      if (res.success) {
        setSuccess('Logged in successfully! Re-activating broker session...');
        // Refresh broker state in AuthContext
        if (fetchBrokers) {
          await fetchBrokers();
        }
        setTimeout(() => {
          onClose();
        }, 1500);
      } else {
        setError(res.message || 'Zebu Base login failed. Please check your password/TOTP.');
        setLoading(false);
      }
    } catch (err) {
      setError(err.message || 'Zebu Base login failed. Please check your credentials.');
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
                Zebu Session Manager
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

            <form onSubmit={handleBaseSubmit} className="d-flex flex-column gap-3">
              <p className="small text-muted mb-1">
                Authenticate directly via standard password and 2FA TOTP/PIN verification code.
              </p>

              <div>
                <label className="form-label small fw-semibold" style={{ color: 'var(--text)' }}>
                  Client ID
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
                  Broker Password
                </label>
                <input
                  type="password"
                  className="form-control"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ borderRadius: '8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '14px' }}
                  required
                  disabled={loading}
                />
              </div>

              <div>
                <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>
                  TOTP/PAN/DOB
                </label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Enter 2FA TOTP/PAN/DOB"
                  value={twoFa}
                  onChange={(e) => setTwoFa(e.target.value)}
                  style={{ borderRadius: '8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '14px' }}
                  required
                  disabled={loading}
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
                      <span>Logging in...</span>
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-key"></i>
                      <span>Authenticate Session</span>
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
