import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardHeader from '../components/dashboard/DashboardHeader';
import BrokerGrid from '../components/dashboard/BrokerGrid';
import BrokerDetailsModal from '../components/dashboard/BrokerDetailsModal';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { brokers, generateDailyToken, generateDhanConsent, generateZerodhaLoginUrl, generateAngelOneLoginUrl, generateUpstoxLoginUrl, generateAliceBlueLoginUrl, generateFyersLoginUrl, generateGrowwLoginUrl, generateGrowwSession, generateZebuLoginUrl, generateFivePaisaLoginUrl, generateKotakNeoLoginUrl, deleteBroker, loadingBrokers, fetchBrokers } = useAuth();

  const [selectedConnectedBroker, setSelectedConnectedBroker] = useState(null);
  const [notifications, setNotifications] = useState([]);

  // Dashboard page must strictly load and display in light theme
  React.useEffect(() => {
    const originalTheme = localStorage.getItem('touchx_global_theme') || 'light';
    
    document.body.classList.add('theme-light');
    document.body.classList.remove('theme-dark');

    return () => {
      // Restore user's preferred global theme on navigation away
      if (originalTheme === 'dark') {
        document.body.classList.add('theme-dark');
        document.body.classList.remove('theme-light');
      } else {
        document.body.classList.add('theme-light');
        document.body.classList.remove('theme-dark');
      }
    };
  }, []);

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

  // Data API Given Brokers — brokers that provide their own data API
  const dataApiBrokers = [
    { name: 'Dhan' },
    { name: 'Angel One' },
    { name: 'Upstox' },
    { name: 'Zebu' },
    { name: 'Alice Blue' },
    { name: 'Zerodha' },
    { name: 'Fyers' },
    { name: '5Paisa' },
    { name: 'Kotak Neo' }
  ];

  // TouchX Data Using Brokers — brokers that use TouchX's data feed
  const touchxDataBrokers = [
    { name: 'Groww' },
    { name: 'Motilal Oswal' }
  ];

  const allStandardBrokers = [...dataApiBrokers, ...touchxDataBrokers];

  // List standard brokers as available if they don't have any connection yet
  const nonConnectedBrokersList = allStandardBrokers
    .filter(sb => !brokers.some(b => normalizeName(b.brokerName) === normalizeName(sb.name)))
    .map((sb, idx) => ({
      id: `non-${idx}`,
      name: sb.name,
      isConnected: false,
      brokerDetails: null
    }));

  const brokersList = [...connectedBrokersList, ...nonConnectedBrokersList];

  // Helpers to categorize brokers
  const dataApiBrokerNames = dataApiBrokers.map(b => normalizeName(b.name));
  const touchxDataBrokerNames = touchxDataBrokers.map(b => normalizeName(b.name));

  const handleAddBroker = () => {
    navigate('/brokers');
  };

  const handleRefresh = async () => {
    // Re-fetch broker data from backend (picks up auto-expiry status changes)
    await fetchBrokers();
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
      {loadingBrokers ? (
        <div 
          className="card p-5 text-center d-flex flex-column align-items-center justify-content-center"
          style={{
            backgroundColor: 'var(--bg-white)',
            borderRadius: '16px',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)',
            border: '1px solid var(--border)',
            minHeight: '350px'
          }}
        >
          <div 
            className="spinner-border mb-3" 
            role="status"
            style={{ 
              color: 'var(--primary)', 
              width: '3.5rem', 
              height: '3.5rem',
              borderWidth: '0.25em'
            }}
          >
            <span className="visually-hidden">Loading...</span>
          </div>
          <h5 className="fw-semibold text-secondary" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
            Fetching configured brokers...
          </h5>
          <p className="small text-muted mb-0">Securing environment keys</p>
        </div>
      ) : (
        <BrokerGrid 
          brokersList={brokersList}
          dataApiBrokerNames={dataApiBrokerNames}
          touchxDataBrokerNames={touchxDataBrokerNames}
          normalizeName={normalizeName}
          onAddBroker={handleAddBroker}
          onRefresh={handleRefresh}
          onConnectBroker={handleConnectBroker}
          onGenerateToken={generateDailyToken}
          onDhanGenerateConsent={generateDhanConsent}
          onZerodhaGenerateLoginUrl={generateZerodhaLoginUrl}
          onAngelOneGenerateLoginUrl={generateAngelOneLoginUrl}
          onUpstoxGenerateLoginUrl={generateUpstoxLoginUrl}
          onAliceBlueGenerateLoginUrl={generateAliceBlueLoginUrl}
          onFyersGenerateLoginUrl={generateFyersLoginUrl}
          onGrowwGenerateLoginUrl={generateGrowwLoginUrl}
          onGrowwGenerateSession={generateGrowwSession}
          onZebuGenerateLoginUrl={generateZebuLoginUrl}
          onFivePaisaGenerateLoginUrl={generateFivePaisaLoginUrl}
          onKotakNeoGenerateLoginUrl={generateKotakNeoLoginUrl}
          triggerToast={triggerToast}
        />
      )}

      {/* Credentials Inspection & Management Modal */}
      {selectedConnectedBroker && (
        <BrokerDetailsModal 
          broker={selectedConnectedBroker}
          onClose={() => setSelectedConnectedBroker(null)}
          onGenerateToken={generateDailyToken}
          onDhanGenerateConsent={generateDhanConsent}
          onZerodhaGenerateLoginUrl={generateZerodhaLoginUrl}
          onAngelOneGenerateLoginUrl={generateAngelOneLoginUrl}
          onUpstoxGenerateLoginUrl={generateUpstoxLoginUrl}
          onAliceBlueGenerateLoginUrl={generateAliceBlueLoginUrl}
          onFyersGenerateLoginUrl={generateFyersLoginUrl}
          onGrowwGenerateLoginUrl={generateGrowwLoginUrl}
          onGrowwGenerateSession={generateGrowwSession}
          onZebuGenerateLoginUrl={generateZebuLoginUrl}
          onFivePaisaGenerateLoginUrl={generateFivePaisaLoginUrl}
          onKotakNeoGenerateLoginUrl={generateKotakNeoLoginUrl}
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
