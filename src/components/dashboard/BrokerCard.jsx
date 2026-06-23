import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BrokerLogo from '../common/BrokerLogo';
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

const brokerMetadata = {
  upstox: {
    gradient: 'linear-gradient(135deg, #3f2273 0%, #200f3b 100%)'
  },
  zerodha: {
    gradient: 'linear-gradient(135deg, #ff5722 0%, #d84315 100%)'
  },
  dhan: {
    gradient: 'linear-gradient(135deg, #00bfa5 0%, #004d40 100%)'
  },
  angelone: {
    gradient: 'linear-gradient(135deg, #0d47a1 0%, #1565c0 100%)'
  },
  fyers: {
    gradient: 'linear-gradient(135deg, #2e7d32 0%, #1b5e20 100%)'
  },
  aliceblue: {
    gradient: 'linear-gradient(135deg, #1565c0 0%, #0d47a1 100%)'
  },
  fivepaisa: {
    gradient: 'linear-gradient(135deg, #e65100 0%, #bf360c 100%)'
  },
  kotakneo: {
    gradient: 'linear-gradient(135deg, #d32f2f 0%, #b71c1c 100%)'
  },
  groww: {
    gradient: 'linear-gradient(135deg, #00d09c 0%, #00796b 100%)'
  }
};

export default function BrokerCard({ name, isConnected, onConnect, accountTag, status, brokerDetails, onGenerateToken, onDhanGenerateConsent, onZerodhaGenerateLoginUrl, onAngelOneGenerateLoginUrl, onUpstoxGenerateLoginUrl, onAliceBlueGenerateLoginUrl, onFyersGenerateLoginUrl, onGrowwGenerateLoginUrl, onGrowwGenerateSession, onZebuGenerateLoginUrl, onFivePaisaGenerateLoginUrl, onKotakNeoGenerateLoginUrl, onStartTerminal, triggerToast }) {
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
  const isDhan = brokerDetails?.brokerName?.toLowerCase() === 'dhan';
  const isZerodha = brokerDetails?.brokerName?.toLowerCase() === 'zerodha';
  const isAngelOne = ['angelone', 'angel one'].includes(brokerDetails?.brokerName?.toLowerCase());
  const isUpstox = brokerDetails?.brokerName?.toLowerCase() === 'upstox';
  const isAliceBlue = ['aliceblue', 'alice_blue', 'alice blue'].includes(brokerDetails?.brokerName?.toLowerCase());
  const isFyers = brokerDetails?.brokerName?.toLowerCase() === 'fyers';
  const isGroww = brokerDetails?.brokerName?.toLowerCase() === 'groww';
  const isZebu = brokerDetails?.brokerName?.toLowerCase() === 'zebu';
  const isFivePaisa = ['fivepaisa', '5paisa'].includes(brokerDetails?.brokerName?.toLowerCase());
  const isKotakNeo = ['kotak neo', 'kotakneo'].includes(brokerDetails?.brokerName?.toLowerCase());

  const norm = (name || '').toLowerCase().replace(/\s+/g, '').replace(/_/g, '').replace('-', '');
  const meta = brokerMetadata[norm] || {
    gradient: 'linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%)',
    tags: 'Standard Connection',
    desc: 'Secure trading integration with low latency execution and sync.'
  };

  const handleGenerateToken = (e) => {
    e.stopPropagation();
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
    } else if (onGenerateToken && brokerDetails?.id) {
      onGenerateToken(brokerDetails.id);
    }
  };

  const handleStartTerminal = (e) => {
    e.stopPropagation();
    if (brokerDetails?.id) {
      localStorage.setItem('touchx_selected_broker_id', brokerDetails.id);
    }
    if (onStartTerminal) {
      onStartTerminal();
    }
    if (triggerToast) {
      triggerToast(`${brokerDetails?.brokerName || name} Broker Activated Successfully`, 'success');
    }
  };

  return (
    <>
      <div className="broker-card-wrapper">
        <style dangerouslySetInnerHTML={{ __html: `
        .broker-card-wrapper {
          width: 100%;
          margin-bottom: 16px;
        }

        .broker-card-inner {
          border-radius: 14px;
          background-color: var(--bg-white);
          border: none;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.015);
          transition: all 0.22s ease-in-out;
          overflow: hidden;
          text-align: left;
          display: flex;
          flex-direction: column;
        }

        .broker-card-inner:hover {
          transform: translateY(-4px);
          box-shadow: 0 10px 25px rgba(0, 128, 128, 0.08);
        }

        .broker-card-top-strip {
          height: 5px;
        }

        .broker-card-header {
          padding: 12px 12px 6px 12px;
          background: var(--bg-white);
          display: flex;
          flex-direction: column;
          align-items: center;
          position: relative;
        }

        .broker-card-actions {
          padding: 6px 12px 12px 12px;
          border-top: none;
          background-color: var(--bg-white);
        }

        .btn-action-primary {
          background-color: var(--primary);
          color: white !important;
          border: none;
          border-radius: 8px;
          padding: 5px 8px;
          font-weight: 600;
          font-size: 11px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          transition: all 0.2s ease;
          cursor: pointer;
        }

        .btn-action-primary:hover:not(:disabled) {
          background-color: var(--primary-light);
          transform: translateY(-1px);
        }

        .btn-action-secondary {
          background-color: var(--bg-light);
          color: var(--text-dark) !important;
          border: 1.5px solid var(--border);
          border-radius: 8px;
          padding: 5px 8px;
          font-weight: 600;
          font-size: 11px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          transition: all 0.2s ease;
          cursor: pointer;
        }

        .btn-action-secondary:hover:not(:disabled) {
          background-color: var(--border);
          transform: translateY(-1px);
        }
        ` }} />

      <div className="broker-card-inner">
        <div className="broker-card-top-strip" style={{ background: meta.gradient }} />

        <div className="broker-card-header">
          {/* Top Status & Configure Strip */}
          <div className="d-flex justify-content-between align-items-center w-100 mb-1">
            <span 
              className="badge rounded-pill fw-bold text-uppercase"
              style={{
                fontSize: '8.5px',
                padding: '3px 6px',
                backgroundColor: isConnected 
                  ? (status === 'active' ? 'rgba(0, 191, 165, 0.1)' : 'rgba(120, 144, 156, 0.1)')
                  : 'rgba(120, 144, 156, 0.05)',
                color: isConnected 
                  ? (status === 'active' ? '#00BFA5' : 'var(--text-light)')
                  : 'var(--text-light)',
                border: `1.5px solid ${
                  isConnected 
                    ? (status === 'active' ? 'rgba(0, 191, 165, 0.2)' : 'rgba(120, 144, 156, 0.2)')
                    : 'rgba(120, 144, 156, 0.1)'
                }`
              }}
            >
              {isConnected ? (status || 'CONNECTED') : 'AVAILABLE'}
            </span>

            {/* Configure details cog in the top right corner */}
            <button 
              className="btn bg-transparent border-0 p-0 text-muted d-flex align-items-center justify-content-center"
              onClick={onConnect} 
              title="Configure API Keys"
              style={{ width: '20px', height: '20px', outline: 'none' }}
            >
              <i className="fa-solid fa-gear" style={{ fontSize: '11px' }}></i>
            </button>
          </div>

          {/* Broker Logo */}
          <div className="d-flex align-items-center justify-content-center my-1" style={{ height: '36px' }}>
            <BrokerLogo name={name} size="32px" />
          </div>

          {/* Account Label tag */}
          <div className="mt-1 text-truncate text-center w-100" style={{ fontSize: '11px', color: 'var(--text-medium)', fontWeight: '500' }}>
            {isConnected ? (accountTag || 'Active Connection') : 'Get connected'}
          </div>
        </div>

        {/* Action Panel: Generate Token and Start Buttons visible at all times */}
        <div className="broker-card-actions">
          {isConnected ? (
            <div className="d-flex gap-2">
              <button 
                className="btn-action-secondary flex-grow-1" 
                onClick={handleGenerateToken}
                title="Generate Session Token"
              >
                <i className="fa-solid fa-key" style={{ fontSize: '9px' }}></i>
                <span>Token</span>
              </button>
              <button 
                className="btn-action-primary flex-grow-1" 
                onClick={handleStartTerminal}
                disabled={status !== 'active'}
                style={{
                  opacity: status === 'active' ? 1 : 0.5,
                  cursor: status === 'active' ? 'pointer' : 'not-allowed'
                }}
                title={status === 'active' ? 'Open Trading Terminal' : 'Generate token first'}
              >
                <i className="fa-solid fa-play" style={{ fontSize: '9px' }}></i>
                <span>Start</span>
              </button>
            </div>
          ) : (
            <button 
              className="btn-action-primary w-100 justify-content-center" 
              onClick={onConnect}
              style={{ background: meta.gradient }}
            >
              <i className="fa-solid fa-plus"></i>
              <span>Configure &amp; Link</span>
            </button>
          )}
        </div>
      </div>
    </div>

      {/* Dhan OAuth Modal */}
      {showDhanModal && brokerDetails && (
        <DhanTokenModal
          broker={brokerDetails}
          onGenerateConsent={onDhanGenerateConsent}
          onClose={() => setShowDhanModal(false)}
        />
      )}

      {/* Zerodha OAuth Modal */}
      {showZerodhaModal && brokerDetails && (
        <ZerodhaTokenModal
          broker={brokerDetails}
          onGenerateLoginUrl={onZerodhaGenerateLoginUrl}
          onClose={() => setShowZerodhaModal(false)}
        />
      )}

      {/* Angel One OAuth Modal */}
      {showAngelOneModal && brokerDetails && (
        <AngelOneTokenModal
          broker={brokerDetails}
          onGenerateLoginUrl={onAngelOneGenerateLoginUrl}
          onClose={() => setShowAngelOneModal(false)}
        />
      )}

      {/* Upstox OAuth Modal */}
      {showUpstoxModal && brokerDetails && (
        <UpstoxTokenModal
          broker={brokerDetails}
          onGenerateLoginUrl={onUpstoxGenerateLoginUrl}
          onClose={() => setShowUpstoxModal(false)}
        />
      )}

      {/* Alice Blue OAuth Modal */}
      {showAliceBlueModal && brokerDetails && (
        <AliceBlueTokenModal
          broker={brokerDetails}
          onGenerateLoginUrl={onAliceBlueGenerateLoginUrl}
          onClose={() => setShowAliceBlueModal(false)}
        />
      )}

      {/* Fyers OAuth Modal */}
      {showFyersModal && brokerDetails && (
        <FyersTokenModal
          broker={brokerDetails}
          onGenerateLoginUrl={onFyersGenerateLoginUrl}
          onClose={() => setShowFyersModal(false)}
        />
      )}

      {/* Groww Token Modal */}
      {showGrowwModal && brokerDetails && (
        <GrowwTokenModal
          broker={brokerDetails}
          onGenerateLoginUrl={onGrowwGenerateLoginUrl}
          onGenerateSession={onGrowwGenerateSession}
          onClose={() => setShowGrowwModal(false)}
        />
      )}

      {/* Zebu Token Modal */}
      {showZebuModal && brokerDetails && (
        <ZebuTokenModal
          broker={brokerDetails}
          onGenerateLoginUrl={onZebuGenerateLoginUrl}
          onClose={() => setShowZebuModal(false)}
        />
      )}

      {/* 5Paisa Token Modal */}
      {showFivePaisaModal && brokerDetails && (
        <FivePaisaTokenModal
          broker={brokerDetails}
          onGenerateLoginUrl={onFivePaisaGenerateLoginUrl}
          onClose={() => setShowFivePaisaModal(false)}
        />
      )}

      {/* Kotak Neo Token Modal */}
      {showKotakNeoModal && brokerDetails && (
        <KotakNeoTokenModal
          broker={brokerDetails}
          onClose={() => setShowKotakNeoModal(false)}
        />
      )}
    </>
  );
}
