import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DhanTokenModal from '../brokers/DhanTokenModal';

export default function BrokerDetailsModal({ broker, onClose, onGenerateToken, onDhanGenerateConsent, onRemove, triggerToast }) {
  const navigate = useNavigate();
  const [showDhanModal, setShowDhanModal] = useState(false);

  if (!broker) return null;

  const isDhan = broker.brokerName?.toLowerCase() === 'dhan';

  // Mask client ID to match the screenshot exactly (e.g. 11****17)
  const maskClientId = (id) => {
    if (!id) return "N/A";
    if (id.length <= 4) return id;
    const start = id.slice(0, 2);
    const end = id.slice(-2);
    return `${start}****${end}`;
  };

  return (
    <>
      {/* Dark backdrop overlay */}
      <div
        className="modal-backdrop fade show"
        onClick={onClose}
        style={{ zIndex: 1040, backgroundColor: 'rgba(11, 74, 75, 0.45)' }}
      ></div>

      {/* Modal Container */}
      <div
        className="modal fade show d-block"
        tabIndex="-1"
        role="dialog"
        style={{
          zIndex: 1050,
          backgroundColor: 'transparent',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <div className="modal-dialog modal-dialog-centered my-0" style={{ maxWidth: '420px', width: '100%' }}>
          <div
            className="modal-content border-0 p-4 shadow-lg"
            style={{
              borderRadius: '20px',
              backgroundColor: 'var(--bg-white)',
              boxShadow: '0 10px 30px rgba(0,0,0,0.1)'
            }}
          >
            {/* Header */}
            <div className="d-flex justify-content-between align-items-center mb-4">
              <h3
                className="fw-bold mb-0 text-uppercase"
                style={{
                  color: 'var(--text-dark)',
                  fontFamily: 'Space Grotesk, sans-serif',
                  letterSpacing: '0.5px',
                  fontSize: '1.6rem'
                }}
              >
                {broker.brokerName}
              </h3>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={onClose}
                style={{ filter: 'invert(15%) sepia(95%) saturate(300%)' }}
              ></button>
            </div>

            {/* Details List */}
            <div className="mb-4" style={{ fontSize: '15px', color: 'var(--text-medium)', lineHeight: '1.8' }}>
              <div className="mb-2">
                <strong style={{ color: 'var(--text-dark)' }}>Account Tag:</strong> {broker.accountTag}
              </div>
              <div className="mb-2">
                <strong style={{ color: 'var(--text-dark)' }}>Client ID:</strong> {maskClientId(broker.clientId)}
              </div>
              <div className="mb-2 d-flex align-items-center gap-2">
                <strong style={{ color: 'var(--text-dark)' }}>Status:</strong>
                {broker.status === 'active' ? (
                  <span
                    className="badge border-0 px-3 py-1 fw-bold"
                    style={{ backgroundColor: 'var(--bg-light)', color: '#00BFA5', fontSize: '12px', borderRadius: '20px' }}
                  >
                    ACTIVE
                  </span>
                ) : (
                  <span
                    className="badge border-0 px-3 py-1 fw-bold"
                    style={{ backgroundColor: '#FFEBEE', color: '#EF5350', fontSize: '12px', borderRadius: '20px' }}
                  >
                    RE-AUTH NEEDED
                  </span>
                )}
              </div>
              <div className="mb-2">
                <strong style={{ color: 'var(--text-dark)' }}>Last Token:</strong> {broker.tokenGeneratedAt ? new Date(broker.tokenGeneratedAt).toLocaleString() : 'Never'}
              </div>
              <div className="mb-3">
                <strong style={{ color: 'var(--text-dark)' }}>Connected:</strong> {broker.createdAt ? new Date(broker.createdAt).toLocaleString() : 'N/A'}
              </div>
            </div>

            {/* Divider */}
            <hr className="my-3" style={{ borderColor: 'var(--border)' }} />

            {/* Actions Grid */}
            <div className="d-flex flex-column gap-3">
              <div className="d-flex gap-3">
                {/* Generate Token Button */}
                <button
                  onClick={() => {
                    if (isDhan && onDhanGenerateConsent) {
                      setShowDhanModal(true);
                    } else {
                      onGenerateToken(broker.id);
                      onClose();
                    }
                  }}
                  className="btn btn-teal py-2.5 px-3 fw-bold flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                  style={{ borderRadius: '10px', fontSize: '15px' }}
                >
                  <i className={`fa-solid ${isDhan ? 'fa-bolt' : 'fa-key'}`}></i>
                  Generate Token
                </button>

                {/* Start Terminal Button */}
                <button
                  onClick={() => {
                    triggerToast(`${broker.brokerName} Broker Activated Successfully`, 'success');
                    onClose();
                  }}
                  className="btn py-2.5 px-3 fw-bold flex-grow-1 d-flex align-items-center justify-content-center gap-2 text-white"
                  style={{
                    borderRadius: '10px',
                    fontSize: '15px',
                    backgroundColor: 'var(--primary-dark)',
                    border: '1px solid var(--border)'
                  }}
                >
                  <i className="fa-solid fa-play"></i>
                  Start
                </button>
              </div>

              {/* Remove Broker Button */}
              <button
                onClick={() => {
                  if (window.confirm(`Are you sure you want to remove ${broker.brokerName} configuration parameters?`)) {
                    onRemove(broker.id);
                    onClose();
                  }
                }}
                className="btn py-2.5 fw-bold d-flex align-items-center justify-content-center gap-2"
                style={{
                  borderRadius: '10px',
                  fontSize: '15px',
                  backgroundColor: 'var(--bg-light)',
                  color: 'var(--text-dark)',
                  border: '1px solid var(--border)'
                }}
              >
                <i className="fa-solid fa-trash-can"></i>
                Remove Broker
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Dhan OAuth Token Generation Modal */}
      {showDhanModal && (
        <DhanTokenModal
          broker={broker}
          onGenerateConsent={onDhanGenerateConsent}
          onClose={() => {
            setShowDhanModal(false);
            onClose();
          }}
        />
      )}
    </>
  );
}
