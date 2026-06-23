import React, { useState } from 'react';
import DhanTokenModal from './DhanTokenModal';
import ZerodhaTokenModal from './ZerodhaTokenModal';
import AngelOneTokenModal from './AngelOneTokenModal';
import ZebuTokenModal from './ZebuTokenModal';
import FivePaisaTokenModal from './FivePaisaTokenModal';

export default function ConnectedBrokersList({ brokers, onAuthorize, onDelete, onDhanGenerateConsent, onZerodhaGenerateLoginUrl, onAngelOneGenerateLoginUrl, onZebuGenerateLoginUrl, onFivePaisaGenerateLoginUrl }) {
  const [dhanModalBroker, setDhanModalBroker] = useState(null);
  const [zerodhaModalBroker, setZerodhaModalBroker] = useState(null);
  const [angelOneModalBroker, setAngelOneModalBroker] = useState(null);
  const [zebuModalBroker, setZebuModalBroker] = useState(null);
  const [fivePaisaModalBroker, setFivePaisaModalBroker] = useState(null);

  const handleAuthorizeClick = (broker) => {
    const name = broker.brokerName?.toLowerCase();
    if (name === 'dhan') {
      setDhanModalBroker(broker);
    } else if (name === 'zerodha') {
      setZerodhaModalBroker(broker);
    } else if (name === 'angelone' || name === 'angel one') {
      setAngelOneModalBroker(broker);
    } else if (name === 'zebu') {
      setZebuModalBroker(broker);
    } else if (name === 'fivepaisa' || name === '5paisa') {
      setFivePaisaModalBroker(broker);
    } else {
      onAuthorize(broker.id);
    }
  };

  return (
    <>
    <div className="card border-0 p-4" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)' }}>
      <div className="d-flex align-items-center mb-3 pb-3 border-bottom border-light">
        <i className="fa-solid fa-list-check me-2 text-primary"></i>
        <span className="fw-bold text-dark fs-6" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Connected Broker Directory</span>
      </div>

      {brokers.length === 0 ? (
        <div className="text-center py-5">
          <i className="fa-solid fa-network-wired text-muted fs-1 mb-3"></i>
          <h5 className="text-dark fw-bold">No Connected Brokers</h5>
          <p className="text-secondary small mb-0">Complete the form on the left to securely link your first broker portfolio.</p>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="table align-middle mb-0" style={{ color: 'var(--text-dark)' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border)', color: 'var(--text-medium)' }}>
                <th className="fw-semibold small">Broker</th>
                <th className="fw-semibold small">Client Reference</th>
                <th className="fw-semibold small">Token Date</th>
                <th className="fw-semibold small">Actions</th>
              </tr>
            </thead>
            <tbody>
              {brokers.map(b => (
                <tr key={b.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td>
                    <strong style={{ color: 'var(--text-dark)' }}>{b.brokerName}</strong>
                    <div className="small text-muted" style={{ fontSize: '11px' }}>{b.accountLabel}</div>
                  </td>
                  <td><code>{b.brokerClientId}</code></td>
                  <td>
                    {b.tokenValid ? (
                      <span className="badge bg-success bg-opacity-15 text-success border border-success border-opacity-10 px-2 py-1">
                        Active ({b.tokenDate})
                      </span>
                    ) : (
                      <span className="badge bg-danger bg-opacity-15 text-danger border border-danger border-opacity-10 px-2 py-1">
                        Re-Auth Needed
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="d-flex gap-2">
                      {!b.tokenValid && (
                        <button 
                          onClick={() => handleAuthorizeClick(b)}
                          className="btn btn-teal btn-sm py-1.5 px-2.5 d-flex align-items-center gap-1"
                          title={['dhan', 'zerodha', 'angelone', 'angel one', 'zebu', 'fivepaisa', '5paisa'].includes(b.brokerName?.toLowerCase()) ? `Generate ${b.brokerName} Token via OAuth` : 'Authorize session for today'}
                          style={{ borderRadius: '6px', fontSize: '0.78rem' }}
                        >
                          <i className={`fa-solid ${['dhan', 'zerodha', 'angelone', 'angel one', 'zebu', 'fivepaisa', '5paisa'].includes(b.brokerName?.toLowerCase()) ? 'fa-bolt' : 'fa-key'}`}></i>
                          {['dhan', 'zerodha', 'angelone', 'angel one', 'zebu', 'fivepaisa', '5paisa'].includes(b.brokerName?.toLowerCase()) && <span>Generate Token</span>}
                        </button>
                      )}
                      <button 
                        onClick={() => onDelete(b.id)}
                        className="btn btn-outline-danger btn-sm py-1.5 px-2.5"
                        title="Remove connection parameters"
                        style={{ borderRadius: '6px' }}
                      >
                        <i className="fa-solid fa-trash-can"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>

    {/* Dhan OAuth Token Generation Modal */}
    {dhanModalBroker && (
      <DhanTokenModal
        broker={dhanModalBroker}
        onGenerateConsent={onDhanGenerateConsent}
        onClose={() => setDhanModalBroker(null)}
      />
    )}

    {/* Zerodha OAuth Token Generation Modal */}
    {zerodhaModalBroker && (
      <ZerodhaTokenModal
        broker={zerodhaModalBroker}
        onGenerateLoginUrl={onZerodhaGenerateLoginUrl}
        onClose={() => setZerodhaModalBroker(null)}
      />
    )}

    {/* Angel One OAuth Token Generation Modal */}
    {angelOneModalBroker && (
      <AngelOneTokenModal
        broker={angelOneModalBroker}
        onGenerateLoginUrl={onAngelOneGenerateLoginUrl}
        onClose={() => setAngelOneModalBroker(null)}
      />
    )}

    {/* Zebu OAuth Token Generation Modal */}
    {zebuModalBroker && (
      <ZebuTokenModal
        broker={zebuModalBroker}
        onGenerateLoginUrl={onZebuGenerateLoginUrl}
        onClose={() => setZebuModalBroker(null)}
      />
    )}

    {/* 5Paisa OAuth Token Generation Modal */}
    {fivePaisaModalBroker && (
      <FivePaisaTokenModal
        broker={fivePaisaModalBroker}
        onGenerateLoginUrl={onFivePaisaGenerateLoginUrl}
        onClose={() => setFivePaisaModalBroker(null)}
      />
    )}
    </>
  );
}
