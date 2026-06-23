import React from 'react';
import { ShieldCheck } from 'lucide-react';

export default function BrokerConnectionsCard({ brokers, onConnectBroker }) {
  return (
    <div className="glass-panel" style={{ padding: '24px' }}>
      <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '16px' }}>Broker connections</h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {brokers.map(broker => (
          <div key={broker.id} style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            borderRadius: '8px',
            backgroundColor: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid var(--border-color)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '6px',
                backgroundColor: broker.connected ? 'var(--primary-bg)' : 'rgba(255, 255, 255, 0.04)',
                color: broker.connected ? 'var(--primary)' : 'var(--text-secondary)',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid',
                borderColor: broker.connected ? 'var(--primary)' : 'var(--border-color)'
              }}>
                {broker.logo}
              </div>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{broker.name}</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {broker.connected && (
                <span style={{ fontSize: '0.8rem', color: 'var(--success)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <ShieldCheck size={14} /> Connected
                </span>
              )}
              <button
                onClick={() => onConnectBroker(broker.id)}
                className={`btn btn-sm ${broker.connected ? 'btn-outline' : 'btn-primary'}`}
                style={{ padding: '4px 10px', fontSize: '0.8rem' }}
              >
                {broker.connected ? 'Disconnect' : 'Connect'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
