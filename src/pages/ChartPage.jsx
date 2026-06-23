import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ChartWidget from '../components/terminal/ChartWidget';

export default function ChartPage() {
  const [searchParams] = useSearchParams();
  const symbol = searchParams.get('symbol') || 'SENSEX';
  const securityId = searchParams.get('security_id');
  const { brokers } = useAuth();
  
  // Auto-select active broker or first available broker
  const activeBroker = brokers?.find(b => b.status === 'active') || brokers?.[0] || null;

  return (
    <div style={{ width: '100vw', height: '100vh', backgroundColor: '#0c0c0c', padding: 0, margin: 0, overflow: 'hidden' }}>
      <ChartWidget
        symbol={symbol}
        chartSecurityId={securityId}
        globalMTM={0.0}
        positions={[]}
        activeBroker={activeBroker}
        onLtpUpdate={() => {}}
      />
    </div>
  );
}
