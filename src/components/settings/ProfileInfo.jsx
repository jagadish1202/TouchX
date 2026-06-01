import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';

export default function ProfileInfo() {
  const { user, updateUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || 'John Doe');
  const [email, setEmail] = useState(user?.email || 'john@example.com');
  const [phone, setPhone] = useState(user?.phone || '98765 43210');
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setSuccessMsg('');

    setTimeout(() => {
      updateUser({ fullName, email, phone });
      setLoading(false);
      setSuccessMsg('Profile information updated successfully!');
    }, 800);
  };

  return (
    <div
      className="card border-0 p-4 h-100"
      style={{
        backgroundColor: 'var(--bg-white)',
        borderRadius: '16px',
        boxShadow: '0 4px 15px rgba(0,0,0,0.02)',
        border: '1px solid var(--border)'
      }}
    >
      <div className="d-flex align-items-center gap-3 mb-4">
        <div
          className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white fs-3"
          style={{ width: '64px', height: '64px', backgroundColor: 'var(--primary)' }}
        >
          {fullName.split(' ').map(n => n[0]).join('').toUpperCase()}
        </div>
        <div>
          <h4 className="fw-bold mb-1 text-dark" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
            Profile Details
          </h4>
          <span className="badge-teal" style={{ fontSize: '0.7rem' }}>Authorized Trader</span>
        </div>
      </div>

      {successMsg && (
        <div className="alert alert-success border-0 small p-2.5 mb-3 text-center" style={{ borderRadius: '8px' }}>
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="row g-3">
          <div className="col-12">
            <label className="form-label small fw-semibold text-medium" htmlFor="fullname-input">Full Name</label>
            <input
              type="text"
              className="form-control"
              id="fullname-input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              style={{ fontSize: '0.875rem' }}
            />
          </div>

          <div className="col-md-6 col-12">
            <label className="form-label small fw-semibold text-medium" htmlFor="email-input">Email Address</label>
            <input
              type="email"
              className="form-control"
              id="email-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={{ fontSize: '0.875rem' }}
            />
          </div>

          <div className="col-md-6 col-12">
            <label className="form-label small fw-semibold text-medium" htmlFor="phone-input">Phone Number</label>
            <div className="input-group">
              <span className="input-group-text" style={{ fontSize: '0.85rem' }}>+91</span>
              <input
                type="text"
                className="form-control"
                id="phone-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                style={{ fontSize: '0.875rem' }}
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="btn btn-teal w-100 mt-4 py-2.5 d-flex align-items-center justify-content-center gap-2 fw-semibold"
          disabled={loading}
          style={{ borderRadius: '10px', color: '#ffffff' }}
        >
          {loading && <span className="spinner-border spinner-border-sm" role="status"></span>}
          <span>Update Profile Data</span>
        </button>
      </form>
    </div>
  );
}
