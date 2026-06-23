import React, { useState } from 'react';
import BrokerHeader from '../../../components/algo-touchx/components/broker/BrokerHeader';
import WalletCard from '../../../components/algo-touchx/components/broker/WalletCard';
import BrokerConnectionsCard from '../../../components/algo-touchx/components/broker/BrokerConnectionsCard';
import TransactionsTable from '../../../components/algo-touchx/components/broker/TransactionsTable';

export default function PaymentsPage() {
  const [balance, setBalance] = useState(0.00);
  const [transactions, setTransactions] = useState([]);

  // Broker Connections State
  const [brokers, setBrokers] = useState([
    { id: 'dhan', name: 'Dhan', logo: 'D', connected: false },
    { id: 'zerodha', name: 'Zerodha Kite', logo: 'Z', connected: false },
    { id: 'fyers', name: 'Fyers', logo: 'F', connected: false },
    { id: 'angel', name: 'Angel One', logo: 'A', connected: false }
  ]);

  const handleDeposit = (amount) => {
    setBalance(prev => prev + amount);
    setTransactions(prev => [
      {
        id: `TX-${Math.floor(1000 + Math.random() * 9000)}`,
        type: 'Deposit',
        amount: amount,
        status: 'Success',
        date: new Date().toLocaleDateString(undefined, { month: 'short', day: '2-digit', year: 'numeric' })
      },
      ...prev
    ]);
  };

  const handleWithdraw = (amount) => {
    setBalance(prev => prev - amount);
    setTransactions(prev => [
      {
        id: `TX-${Math.floor(1000 + Math.random() * 9000)}`,
        type: 'Withdrawal',
        amount: -amount,
        status: 'Success',
        date: new Date().toLocaleDateString(undefined, { month: 'short', day: '2-digit', year: 'numeric' })
      },
      ...prev
    ]);
  };

  const handleConnectBroker = (id) => {
    setBrokers(prev => prev.map(broker => {
      if (broker.id === id) {
        if (broker.connected) {
          if (confirm(`Disconnect from ${broker.name}?`)) {
            return { ...broker, connected: false };
          }
        } else {
          return { ...broker, connected: true };
        }
      }
      return broker;
    }));
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto', textAlign: 'left' }}>
      {/* Page Title */}
      <BrokerHeader />

      {/* Top Section: Wallet and Broker Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '32px', marginBottom: '32px' }} className="wallet-grid">
        {/* Wallet Balance Card */}
        <WalletCard balance={balance} onDeposit={handleDeposit} onWithdraw={handleWithdraw} />

        {/* Broker Integrations Card */}
        <BrokerConnectionsCard brokers={brokers} onConnectBroker={handleConnectBroker} />
      </div>

      {/* Transaction Logs Table */}
      <TransactionsTable transactions={transactions} />

      <style>{`
        @media (min-width: 768px) {
          .wallet-grid {
            grid-template-columns: 1.2fr 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}
