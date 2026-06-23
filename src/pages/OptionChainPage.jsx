import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import OptionChain from '../components/terminal/OptionChain';

export default function OptionChainPage() {
  const { brokers } = useAuth();
  const location = useLocation();

  // Extract initial parameters from query string
  const queryParams = new URLSearchParams(location.search);
  const initialSymbol = queryParams.get('symbol') || 'SENSEX';
  const initialBrokerId = queryParams.get('brokerId') || '';
  const initialExpiry = queryParams.get('expiry') || '';

  const [localSymbol, setLocalSymbol] = useState(initialSymbol);
  const [localExpiry, setLocalExpiry] = useState(initialExpiry);
  const [localExpiries, setLocalExpiries] = useState([]);

  // Resolve the active broker
  const activeBrokers = (brokers || []).filter(b => b.status === 'active');
  const resolvedBroker =
    activeBrokers.find(b => b.id === initialBrokerId) ||
    activeBrokers[0] ||
    null;

  // Listen for symbol/expiry updates from the parent window
  useEffect(() => {
    const handleMessage = (event) => {
      // Ensure origin is same
      if (event.origin !== window.location.origin) return;

      if (event.data && event.data.type === 'UPDATE_SYMBOL') {
        const { symbol: newSymbol, expiry: newExpiry, expiries: newExpiries } = event.data;
        if (newSymbol) setLocalSymbol(newSymbol);
        if (newExpiry) setLocalExpiry(newExpiry);
        if (newExpiries) setLocalExpiries(newExpiries);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Handle option selection in standalone mode: postMessage to opener
  const handleSelectOption = (idxSymbol, strike, optionType, expiry, securityId) => {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(
        {
          type: 'SELECT_OPTION_CHAIN_STRIKE',
          symbol: idxSymbol,
          strike,
          optionType,
          expiry,
          securityId
        },
        window.location.origin
      );
    }
  };

  return (
    <div className="terminal-view theme-light w-100 min-vh-100" style={{ backgroundColor: 'var(--bg-panel)' }}>
      <OptionChain
        symbol={localSymbol}
        activeBroker={resolvedBroker}
        parentExpiry={localExpiry}
        parentExpiries={localExpiries}
        isStandalone={true}
        onSelectOption={handleSelectOption}
      />
    </div>
  );
}
