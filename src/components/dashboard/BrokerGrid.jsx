import React from 'react';
import { useNavigate } from 'react-router-dom';
import BrokerCard from './BrokerCard';

export default function BrokerGrid({ brokersList, onAddBroker, onRefresh, onConnectBroker }) {
  const navigate = useNavigate();

  const connectedBrokers = brokersList.filter(b => b.isConnected);
  const nonConnectedBrokers = brokersList.filter(b => !b.isConnected);

  return (
    <div
      className="card p-3 p-sm-4"
      style={{
        backgroundColor: 'var(--bg-white)',
        borderRadius: '16px',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)',
        border: '1px solid var(--border)'
      }}
    >
      {/* Top Action Bar */}
      <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3 mb-4">
        {/* Title and Buttons Group */}
        <div className="d-flex flex-wrap align-items-center gap-2 gap-sm-3 w-100 w-md-auto">
          <h3
            className="fw-bold mb-0 me-2"
            style={{
              color: 'var(--text-dark)',
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: '1.75rem',
              letterSpacing: '-0.02em'
            }}
          >
            Brokers
          </h3>

          <div className="d-flex gap-2">
            {/* Refresh Button */}
            <button
              onClick={onRefresh}
              className="btn d-inline-flex align-items-center gap-2 px-3 py-2 fw-bold"
              style={{
                backgroundColor: 'var(--bg-white)',
                color: 'var(--text-dark)',
                border: '1.5px solid var(--primary)',
                borderRadius: '6px',
                fontSize: '0.95rem',
                transition: 'all 0.2s ease'
              }}
            >
              <i className="fa-solid fa-arrows-rotate"></i>
              Refresh
            </button>

            {/* Add Broker Button */}
            <button
              onClick={onAddBroker}
              className="btn d-inline-flex align-items-center gap-2 px-3 py-2 fw-bold text-white"
              style={{
                backgroundColor: 'var(--primary)',
                border: 'none',
                borderRadius: '6px',
                fontSize: '0.95rem',
                transition: 'all 0.2s ease'
              }}
            >
              <i className="fa-solid fa-plus"></i>
              Add Broker
            </button>
          </div>
        </div>

        {/* Right-Aligned Touch X Window Button */}
        <div className="w-100 w-md-auto d-flex justify-content-start justify-content-md-end">
          <button
            onClick={() => {
              const url = window.location.origin + '/terminal';
              const newWin = window.open(url, '_blank', 'popup=yes,width=1200,height=600,resizable=yes,scrollbars=yes');
              if (!newWin || newWin.closed || typeof newWin.closed === 'undefined') {
                // Popup blocked fallback
                navigate('/terminal');
              } else {
                newWin.focus();
              }
            }}
            className="btn d-inline-flex align-items-center gap-2 fw-bold px-3 py-2"
            style={{
              backgroundColor: 'var(--bg-light)',
              color: 'var(--text-dark)',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              fontSize: '0.95rem',
              boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
            }}
          >
            <i className="fa-solid fa-arrow-up-right-from-square"></i>
            Touch X Window
          </button>
        </div>
      </div>

      {connectedBrokers.length > 0 ? (
        <div className="d-flex flex-column gap-4">
          {/* Connected Brokers Section */}
          <div>
            <div className="d-flex align-items-center gap-2 mb-3">
              <span className="d-inline-block rounded-circle bg-success" style={{ width: '8px', height: '8px', boxShadow: '0 0 8px rgba(40, 167, 69, 0.6)' }}></span>
              <h5 className="fw-semibold text-secondary mb-0" style={{ fontSize: '0.85rem', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                Connected
              </h5>
              <span className="badge bg-success-subtle text-success border border-success-subtle px-2 py-0.5 rounded-pill" style={{ fontSize: '0.72rem' }}>
                {connectedBrokers.length} Active
              </span>
            </div>

            <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-6 g-3">
              {connectedBrokers.map(broker => (
                <div className="col" key={broker.id}>
                  <BrokerCard
                    name={broker.name}
                    isConnected={broker.isConnected}
                    onConnect={() => onConnectBroker(broker.id)}
                    accountTag={broker.brokerDetails?.accountTag}
                    status={broker.brokerDetails?.status}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Premium Divider */}
          <div style={{ borderTop: '1px dashed var(--border)', margin: '5px 0' }}></div>

          {/* Non-Connected / Available Brokers Section */}
          <div>
            <div className="d-flex align-items-center gap-2 mb-3">
              <span className="d-inline-block rounded-circle bg-secondary opacity-50" style={{ width: '8px', height: '8px' }}></span>
              <h5 className="fw-semibold text-secondary mb-0" style={{ fontSize: '0.85rem', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                Not Connected
              </h5>
              <span className="badge bg-light text-secondary border px-2 py-0.5 rounded-pill" style={{ fontSize: '0.72rem' }}>
                {nonConnectedBrokers.length} Available
              </span>
            </div>

            <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-6 g-3">
              {nonConnectedBrokers.map(broker => (
                <div className="col" key={broker.id}>
                  <BrokerCard
                    name={broker.name}
                    isConnected={broker.isConnected}
                    onConnect={() => onConnectBroker(broker.id)}
                    accountTag={broker.brokerDetails?.accountTag}
                    status={broker.brokerDetails?.status}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Flat Grid of All Brokers (none connected yet) */
        <div>
          <div className="d-flex align-items-center gap-2 mb-3">
            <span className="d-inline-block rounded-circle bg-secondary opacity-50" style={{ width: '8px', height: '8px' }}></span>
            <h5 className="fw-semibold text-secondary mb-0" style={{ fontSize: '0.85rem', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              All Available Brokers
            </h5>
            <span className="badge bg-light text-secondary border px-2 py-0.5 rounded-pill" style={{ fontSize: '0.72rem' }}>
              {brokersList.length} total
            </span>
          </div>

          <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-6 g-3">
            {brokersList.map(broker => (
              <div className="col" key={broker.id}>
                <BrokerCard
                  name={broker.name}
                  isConnected={broker.isConnected}
                  onConnect={() => onConnectBroker(broker.id)}
                  accountTag={broker.brokerDetails?.accountTag}
                  status={broker.brokerDetails?.status}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
