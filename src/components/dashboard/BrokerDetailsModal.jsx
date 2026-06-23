import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DhanTokenModal from '../brokers/DhanTokenModal';
import ZerodhaTokenModal from '../brokers/ZerodhaTokenModal';
import AngelOneTokenModal from '../brokers/AngelOneTokenModal';
import UpstoxTokenModal from '../brokers/UpstoxTokenModal';
import AliceBlueTokenModal from '../brokers/AliceBlueTokenModal';
import FyersTokenModal from '../brokers/FyersTokenModal';
import GrowwTokenModal from '../brokers/GrowwTokenModal';
import ZebuTokenModal from '../brokers/ZebuTokenModal';
import FivePaisaTokenModal from '../brokers/FivePaisaTokenModal';
import KotakNeoTokenModal from '../brokers/KotakNeoTokenModal';
import BrokerLogo from '../common/BrokerLogo';

export default function BrokerDetailsModal({ broker, onClose, onGenerateToken, onDhanGenerateConsent, onZerodhaGenerateLoginUrl, onAngelOneGenerateLoginUrl, onUpstoxGenerateLoginUrl, onAliceBlueGenerateLoginUrl, onFyersGenerateLoginUrl, onGrowwGenerateLoginUrl, onGrowwGenerateSession, onZebuGenerateLoginUrl, onFivePaisaGenerateLoginUrl, onKotakNeoGenerateLoginUrl, onRemove, triggerToast }) {
  const navigate = useNavigate();
  const [showDhanModal, setShowDhanModal] = useState(false);
  const [showZerodhaModal, setShowZerodhaModal] = useState(false);
  const [showAngelOneModal, setShowAngelOneModal] = useState(false);
  const [showUpstoxModal, setShowUpstoxModal] = useState(false);
  const [showAliceBlueModal, setShowAliceBlueModal] = useState(false);
  const [showFyersModal, setShowFyersModal] = useState(false);
  const [showGrowwModal, setShowGrowwModal] = useState(false);
  const [showZebuModal, setShowZebuModal] = useState(false);
  const [showFivePaisaModal, setShowFivePaisaModal] = useState(false);
  const [showKotakNeoModal, setShowKotakNeoModal] = useState(false);

  if (!broker) return null;

  const isDhan = broker.brokerName?.toLowerCase() === 'dhan';
  const isZerodha = broker.brokerName?.toLowerCase() === 'zerodha';
  const isAngelOne = ['angelone', 'angel one'].includes(broker.brokerName?.toLowerCase());
  const isUpstox = broker.brokerName?.toLowerCase() === 'upstox';
  const isAliceBlue = ['aliceblue', 'alice_blue', 'alice blue'].includes(broker.brokerName?.toLowerCase());
  const isFyers = broker.brokerName?.toLowerCase() === 'fyers';
  const isGroww = broker.brokerName?.toLowerCase() === 'groww';
  const isZebu = broker.brokerName?.toLowerCase() === 'zebu';
  const isFivePaisa = ['fivepaisa', '5paisa'].includes(broker.brokerName?.toLowerCase());
  const isKotakNeo = ['kotak neo', 'kotakneo'].includes(broker.brokerName?.toLowerCase());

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
        <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '420px', width: 'calc(100% - 32px)', margin: '1.5rem auto' }}>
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
              <div className="d-flex align-items-center gap-2">
                <BrokerLogo name={broker.brokerName} size="48px" />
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
              </div>
              <button
                type="button"
                className="btn btn-link p-0 border-0"
                aria-label="Close"
                onClick={onClose}
                style={{
                  color: 'var(--text-medium)',
                  fontSize: '1.3rem',
                  textDecoration: 'none',
                  lineHeight: 1
                }}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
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
                    style={{ backgroundColor: 'rgba(0, 191, 165, 0.1)', color: '#00BFA5', fontSize: '12px', borderRadius: '20px', border: '1px solid rgba(0, 191, 165, 0.2)' }}
                  >
                    ACTIVE
                  </span>
                ) : (
                  <span
                    className="badge border-0 px-3 py-1 fw-bold"
                    style={{ backgroundColor: 'rgba(239, 83, 80, 0.1)', color: '#EF5350', fontSize: '12px', borderRadius: '20px', border: '1px solid rgba(239, 83, 80, 0.2)' }}
                  >
                    INACTIVE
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
                    } else if (isZerodha && onZerodhaGenerateLoginUrl) {
                      setShowZerodhaModal(true);
                    } else if (isAngelOne && onAngelOneGenerateLoginUrl) {
                      setShowAngelOneModal(true);
                    } else if (isUpstox && onUpstoxGenerateLoginUrl) {
                      setShowUpstoxModal(true);
                    } else if (isAliceBlue && onAliceBlueGenerateLoginUrl) {
                      setShowAliceBlueModal(true);
                    } else if (isFyers && onFyersGenerateLoginUrl) {
                      setShowFyersModal(true);
                    } else if (isGroww && onGrowwGenerateSession) {
                      setShowGrowwModal(true);
                    } else if (isZebu && onZebuGenerateLoginUrl) {
                      setShowZebuModal(true);
                    } else if (isFivePaisa && onFivePaisaGenerateLoginUrl) {
                      setShowFivePaisaModal(true);
                    } else if (isKotakNeo && onKotakNeoGenerateLoginUrl) {
                      setShowKotakNeoModal(true);
                    } else {
                      onGenerateToken(broker.id);
                      onClose();
                    }
                  }}
                  className="btn btn-teal py-2.5 px-3 fw-bold flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                  style={{ borderRadius: '10px', fontSize: '15px' }}
                >
                  <i className={`fa-solid ${isDhan ? 'fa-bolt' : isZerodha ? 'fa-bolt' : isAngelOne ? 'fa-bolt' : 'fa-key'}`}></i>
                  Generate Token
                </button>

                {/* Start Terminal Button */}
                <button
                  onClick={() => {
                    localStorage.setItem('touchx_selected_broker_id', broker.id);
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

      {/* Zerodha OAuth Token Generation Modal */}
      {showZerodhaModal && (
        <ZerodhaTokenModal
          broker={broker}
          onGenerateLoginUrl={onZerodhaGenerateLoginUrl}
          onClose={() => {
            setShowZerodhaModal(false);
            onClose();
          }}
        />
      )}

      {/* Angel One OAuth Token Generation Modal */}
      {showAngelOneModal && (
        <AngelOneTokenModal
          broker={broker}
          onGenerateLoginUrl={onAngelOneGenerateLoginUrl}
          onClose={() => {
            setShowAngelOneModal(false);
            onClose();
          }}
        />
      )}

      {/* Upstox OAuth Token Generation Modal */}
      {showUpstoxModal && (
        <UpstoxTokenModal
          broker={broker}
          onGenerateLoginUrl={onUpstoxGenerateLoginUrl}
          onClose={() => {
            setShowUpstoxModal(false);
            onClose();
          }}
        />
      )}

      {/* Alice Blue OAuth Token Generation Modal */}
      {showAliceBlueModal && (
        <AliceBlueTokenModal
          broker={broker}
          onGenerateLoginUrl={onAliceBlueGenerateLoginUrl}
          onClose={() => {
            setShowAliceBlueModal(false);
            onClose();
          }}
        />
      )}

      {/* Fyers OAuth Token Generation Modal */}
      {showFyersModal && (
        <FyersTokenModal
          broker={broker}
          onGenerateLoginUrl={onFyersGenerateLoginUrl}
          onClose={() => {
            setShowFyersModal(false);
            onClose();
          }}
        />
      )}

      {/* Groww Token Generation Modal */}
      {showGrowwModal && (
        <GrowwTokenModal
          broker={broker}
          onGenerateLoginUrl={onGrowwGenerateLoginUrl}
          onGenerateSession={onGrowwGenerateSession}
          onClose={() => {
            setShowGrowwModal(false);
            onClose();
          }}
        />
      )}

      {/* Zebu Token Generation Modal */}
      {showZebuModal && (
        <ZebuTokenModal
          broker={broker}
          onGenerateLoginUrl={onZebuGenerateLoginUrl}
          onClose={() => {
            setShowZebuModal(false);
            onClose();
          }}
        />
      )}

      {/* 5Paisa Token Generation Modal */}
      {showFivePaisaModal && (
        <FivePaisaTokenModal
          broker={broker}
          onGenerateLoginUrl={onFivePaisaGenerateLoginUrl}
          onClose={() => {
            setShowFivePaisaModal(false);
            onClose();
          }}
        />
      )}

      {/* Kotak Neo Token Generation Modal */}
      {showKotakNeoModal && (
        <KotakNeoTokenModal
          broker={broker}
          onClose={() => {
            setShowKotakNeoModal(false);
            onClose();
          }}
        />
      )}
    </>
  );
}
