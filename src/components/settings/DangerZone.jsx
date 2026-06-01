import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

export default function DangerZone() {
  const { deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);
  const [typedConfirm, setTypedConfirm] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleDelete = () => {
    if (typedConfirm !== 'DELETE') {
      setErrorMsg('Please type DELETE exactly to confirm.');
      return;
    }
    setErrorMsg('');
    deleteAccount();
    setShowModal(false);
    navigate('/');
  };

  return (
    <div 
      className="card border-0 p-4 h-100" 
      style={{ 
        backgroundColor: '#ffffff', 
        borderRadius: '16px',
        boxShadow: '0 4px 15px rgba(0,0,0,0.02)',
        border: '1px solid #fee2e2'
      }}
    >
      <h4 className="fw-bold mb-1 text-danger" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
        Danger Zone
      </h4>
      <p className="text-secondary small mb-4">
        Permanently delete your authorized TouchX credentials, broker integrations, and linked active subscription packages.
      </p>

      <div className="p-3 bg-light rounded-3 mb-4 border border-danger-subtle" style={{ backgroundColor: '#fff5f5' }}>
        <div className="small fw-semibold text-danger mb-1">Warning: This action is irreversible.</div>
        <p className="mb-0 text-secondary small" style={{ fontSize: '0.78rem', lineHeight: '1.5' }}>
          Deleting your profile will immediately shut down all running Reflex algo strategies and terminate broker access keys completely.
        </p>
      </div>

      <button 
        type="button" 
        onClick={() => {
          setTypedConfirm('');
          setErrorMsg('');
          setShowModal(true);
        }}
        className="btn btn-danger w-100 py-2.5 fw-semibold"
        style={{ borderRadius: '10px' }}
      >
        Delete TouchX Account
      </button>

      {/* Custom Secure Deletion Modal */}
      {showModal && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(7, 9, 14, 0.7)', backdropFilter: 'blur(8px)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '20px', backgroundColor: '#ffffff' }}>
              <div className="modal-header border-bottom-0 px-4 pt-4 pb-0 d-flex justify-content-between align-items-center">
                <h5 className="modal-title fw-bold text-danger" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                  Are you absolutely sure?
                </h5>
                <button 
                  type="button" 
                  className="btn-close" 
                  onClick={() => setShowModal(false)}
                  style={{ filter: 'grayscale(1)' }}
                ></button>
              </div>
              <div className="modal-body px-4 py-4 text-secondary small">
                <p className="mb-3 text-medium">
                  This will permanently terminate your workspace profile, active linked broker ports, and sub-billing data.
                </p>
                <div className="mb-3">
                  <label className="form-label fw-semibold text-medium" htmlFor="delete-confirm-input">
                    Please type <strong className="text-dark">DELETE</strong> below to confirm:
                  </label>
                  <input 
                    type="text" 
                    className="form-control bg-white text-dark border-secondary"
                    id="delete-confirm-input"
                    placeholder="Type DELETE"
                    value={typedConfirm}
                    onChange={(e) => setTypedConfirm(e.target.value)}
                    style={{ fontSize: '0.875rem' }}
                  />
                  {errorMsg && <div className="text-danger small mt-1.5 fw-semibold">{errorMsg}</div>}
                </div>
              </div>
              <div className="modal-footer border-top-0 px-4 pb-4 pt-0 d-flex gap-2">
                <button 
                  type="button" 
                  className="btn btn-secondary flex-grow-1 py-2 fw-semibold" 
                  onClick={() => setShowModal(false)}
                  style={{ borderRadius: '8px' }}
                >
                  Cancel
                </button>
                <button 
                  type="button" 
                  className="btn btn-danger flex-grow-1 py-2 fw-semibold" 
                  onClick={handleDelete}
                  disabled={typedConfirm !== 'DELETE'}
                  style={{ borderRadius: '8px' }}
                >
                  Confirm Deletion
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
