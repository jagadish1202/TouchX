import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';

export default function SecurityCard() {
  const { changePassword } = useAuth();
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState(null);

  // Requirements state
  const [reqs, setReqs] = useState({
    length: false,
    uppercase: false,
    numberSpecial: false
  });

  useEffect(() => {
    setReqs({
      length: newPass.length >= 8,
      uppercase: /[A-Z]/.test(newPass),
      numberSpecial: /[0-9!@#$%^&*(),.?":{}|<>]/.test(newPass)
    });
  }, [newPass]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setMsg(null);

    if (!reqs.length || !reqs.uppercase || !reqs.numberSpecial) {
      setMsg({ type: 'danger', text: 'New password does not meet requirements.' });
      return;
    }

    if (newPass !== confirmPass) {
      setMsg({ type: 'danger', text: 'Confirm password does not match.' });
      return;
    }

    setLoading(true);
    setTimeout(() => {
      changePassword(currentPass, newPass);
      setLoading(false);
      setMsg({ type: 'success', text: 'Password modified successfully!' });
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
    }, 1000);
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
      <h4 className="fw-bold mb-3 text-dark" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
        Change Password
      </h4>
      <p className="text-secondary small mb-4">
        Ensure your trading terminal access keys remain secure by changing your password periodically.
      </p>

      {msg && (
        <div className={`alert alert-${msg.type} border-0 small p-2.5 mb-3 text-center`} style={{ borderRadius: '8px' }}>
          {msg.text}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="mb-3 position-relative">
          <label className="form-label small fw-semibold text-medium" htmlFor="current-pass-input">Current Password</label>
          <input 
            type={showCurrent ? 'text' : 'password'} 
            className="form-control pe-5"
            id="current-pass-input"
            value={currentPass}
            onChange={(e) => setCurrentPass(e.target.value)}
            required
            style={{ fontSize: '0.875rem' }}
          />
          <button 
            type="button" 
            className="btn position-absolute border-0 p-0 text-secondary"
            onClick={() => setShowCurrent(!showCurrent)}
            style={{ right: '15px', top: '38px', background: 'none' }}
            aria-label="Toggle Password Visibility"
          >
            <i className={`fa-solid ${showCurrent ? 'fa-eye-slash' : 'fa-eye'}`}></i>
          </button>
        </div>

        <div className="mb-3 position-relative">
          <label className="form-label small fw-semibold text-medium" htmlFor="new-pass-input">New Password</label>
          <input 
            type={showNew ? 'text' : 'password'} 
            className="form-control pe-5"
            id="new-pass-input"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            required
            style={{ fontSize: '0.875rem' }}
          />
          <button 
            type="button" 
            className="btn position-absolute border-0 p-0 text-secondary"
            onClick={() => setShowNew(!showNew)}
            style={{ right: '15px', top: '38px', background: 'none' }}
            aria-label="Toggle Password Visibility"
          >
            <i className={`fa-solid ${showNew ? 'fa-eye-slash' : 'fa-eye'}`}></i>
          </button>
        </div>

        {/* Live Validations */}
        <div className="p-3 bg-light rounded-3 mb-3 border" style={{ borderColor: 'var(--border)' }}>
          <div className="small fw-semibold text-dark mb-2">Password Requirements:</div>
          <ul className="list-unstyled mb-0" style={{ fontSize: '0.8rem' }}>
            <li className="d-flex align-items-center gap-2 mb-1.5">
              <i className={`fa-solid ${reqs.length ? 'fa-circle-check text-success' : 'fa-circle-xmark text-danger'}`}></i>
              <span className={reqs.length ? 'text-success fw-medium' : 'text-secondary'}>At least 8 characters long</span>
            </li>
            <li className="d-flex align-items-center gap-2 mb-1.5">
              <i className={`fa-solid ${reqs.uppercase ? 'fa-circle-check text-success' : 'fa-circle-xmark text-danger'}`}></i>
              <span className={reqs.uppercase ? 'text-success fw-medium' : 'text-secondary'}>Contains at least one uppercase letter</span>
            </li>
            <li className="d-flex align-items-center gap-2">
              <i className={`fa-solid ${reqs.numberSpecial ? 'fa-circle-check text-success' : 'fa-circle-xmark text-danger'}`}></i>
              <span className={reqs.numberSpecial ? 'text-success fw-medium' : 'text-secondary'}>Contains at least one number or special character</span>
            </li>
          </ul>
        </div>

        <div className="mb-4 position-relative">
          <label className="form-label small fw-semibold text-medium" htmlFor="confirm-pass-input">Confirm New Password</label>
          <input 
            type={showConfirm ? 'text' : 'password'} 
            className="form-control pe-5"
            id="confirm-pass-input"
            value={confirmPass}
            onChange={(e) => setConfirmPass(e.target.value)}
            required
            style={{ fontSize: '0.875rem' }}
          />
          <button 
            type="button" 
            className="btn position-absolute border-0 p-0 text-secondary"
            onClick={() => setShowConfirm(!showConfirm)}
            style={{ right: '15px', top: '38px', background: 'none' }}
            aria-label="Toggle Password Visibility"
          >
            <i className={`fa-solid ${showConfirm ? 'fa-eye-slash' : 'fa-eye'}`}></i>
          </button>
        </div>

        <button 
          type="submit" 
          className="btn btn-teal w-100 py-2.5 d-flex align-items-center justify-content-center gap-2 fw-semibold"
          disabled={loading}
          style={{ borderRadius: '10px', color: '#ffffff' }}
        >
          {loading && <span className="spinner-border spinner-border-sm" role="status"></span>}
          <span>Update Security Password</span>
        </button>
      </form>
    </div>
  );
}
