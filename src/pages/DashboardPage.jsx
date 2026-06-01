import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardHeader from '../components/dashboard/DashboardHeader';
import BrokerGrid from '../components/dashboard/BrokerGrid';
import BrokerDetailsModal from '../components/dashboard/BrokerDetailsModal';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { brokers, generateDailyToken, generateDhanConsent, deleteBroker } = useAuth();

  const [selectedConnectedBroker, setSelectedConnectedBroker] = useState(null);
  const [notifications, setNotifications] = useState([]);

  // Toast trigger function
  const triggerToast = (message, type = 'success') => {
    const id = Math.random().toString();
    setNotifications(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 3500);
  };

  const normalizeName = (name) => {
    let n = name.replace(/\s+/g, '').replace(/_/g, '').toUpperCase();
    if (n === '5PAISA') return 'FIVEPAISA';
    return n;
  };

  // Map each connected broker from AuthContext to its own card
  const connectedBrokersList = brokers.map(b => ({
    id: b.id,
    name: b.brokerName,
    isConnected: true,
    brokerDetails: b
  }));

  // Standard supported brokers list
  const standardBrokers = [
    { name: 'Upstox' },
    { name: 'Zerodha' },
    { name: 'Dhan' },
    { name: 'Angel One' },
    { name: 'Fyers' },
    { name: 'Alice Blue' },
    { name: 'Groww' },
    { name: '5Paisa' },
    { name: 'Motilal Oswal' }
  ];

  // List standard brokers as available if they don't have any connection yet
  const nonConnectedBrokersList = standardBrokers
    .filter(sb => !brokers.some(b => normalizeName(b.brokerName) === normalizeName(sb.name)))
    .map((sb, idx) => ({
      id: `non-${idx}`,
      name: sb.name,
      isConnected: false,
      brokerDetails: null
    }));

  const brokersList = [...connectedBrokersList, ...nonConnectedBrokersList];

  const handleAddBroker = () => {
    navigate('/brokers');
  };

  const handleRefresh = () => {
    // Generate daily token mock for all connected brokers to turn them active
    brokers.forEach(b => {
      if (b.status !== 'active') {
        generateDailyToken(b.id);
      }
    });
  };

  const handleConnectBroker = (id) => {
    const clickedBroker = brokersList.find(b => b.id === id);
    if (clickedBroker) {
      if (clickedBroker.isConnected && clickedBroker.brokerDetails) {
        // Show detail/management modal for connected broker
        setSelectedConnectedBroker(clickedBroker.brokerDetails);
      } else {
        // Prefill selection for configuration page
        navigate(`/brokers?broker=${clickedBroker.name}`);
      }
    } else {
      navigate('/brokers');
    }
  };

  return (
    <div className="container-fluid py-2 px-3" style={{ minHeight: '90vh' }}>
      {/* 1. Modular Dashboard Header */}
      <div className="mb-4">
        <DashboardHeader />
      </div>

      {/* 2. Modular Touch X Reflex Banner */}
      {/* <div className="mb-4">
        <HeroBanner />
      </div> */}

      {/* 3. Modular Interactive Brokers Grid */}
      <BrokerGrid 
        brokersList={brokersList}
        onAddBroker={handleAddBroker}
        onRefresh={handleRefresh}
        onConnectBroker={handleConnectBroker}
      />

      {/* Credentials Inspection & Management Modal */}
      {selectedConnectedBroker && (
        <BrokerDetailsModal 
          broker={selectedConnectedBroker}
          onClose={() => setSelectedConnectedBroker(null)}
          onGenerateToken={generateDailyToken}
          onDhanGenerateConsent={generateDhanConsent}
          onRemove={deleteBroker}
          triggerToast={triggerToast}
        />
      )}

      {/* Toast Alert stack manager - positioned at dashboard level so it stays visible when modal closes */}
      <div className="position-fixed top-0 end-0 p-3" style={{ zIndex: 2000 }}>
        {notifications.map(n => (
          <div
            key={n.id}
            className="alert shadow-lg mb-2 p-3 d-flex align-items-center gap-3"
            style={{
              minWidth: '320px',
              backgroundColor: 'var(--bg-white)',
              border: '1px solid var(--border)',
              borderLeft: n.type === 'danger' ? '4px solid var(--red)' : n.type === 'info' ? '4px solid var(--blue)' : '4px solid var(--green)',
              borderRadius: '6px',
              boxShadow: 'var(--shadow)',
              backdropFilter: 'blur(8px)',
              transition: 'all 0.3s ease'
            }}
          >
            <i 
              className={`fa-solid ${n.type === 'danger' ? 'fa-triangle-exclamation' : 'fa-circle-info'}`}
              style={{
                color: n.type === 'danger' ? 'var(--red)' : n.type === 'info' ? 'var(--blue)' : 'var(--green)',
                fontSize: '18px'
              }}
            ></i>
            <span className="fw-bold small" style={{ color: 'var(--text-dark)' }}>{n.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
