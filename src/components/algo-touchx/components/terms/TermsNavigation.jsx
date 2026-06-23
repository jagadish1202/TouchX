import React from 'react';
import { Landmark, UserCheck, ShieldAlert, CreditCard } from 'lucide-react';

export default function TermsNavigation({ activeTab, onTabSelect }) {
  const menuItems = [
    {
      id: 'disclaimer',
      title: 'SEBI Disclaimer',
      description: 'Compliance & status rules',
      icon: <Landmark size={18} />
    },
    {
      id: 'service',
      title: 'User Obligations',
      description: 'Service & capital guides',
      icon: <UserCheck size={18} />
    },
    {
      id: 'risks',
      title: 'Trading Risks',
      description: 'API & slippage latency',
      icon: <ShieldAlert size={18} />
    },
    {
      id: 'billing',
      title: 'Fees & Liability',
      description: 'Refunds & liability caps',
      icon: <CreditCard size={18} />
    }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {menuItems.map(item => {
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onTabSelect(item.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              width: '100%',
              padding: '16px',
              borderRadius: '12px',
              border: '1px solid',
              borderColor: isActive ? 'var(--primary)' : 'var(--border-color)',
              backgroundColor: isActive ? 'rgba(13, 181, 136, 0.04)' : 'rgba(255, 255, 255, 0.01)',
              color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'all 0.25s ease',
              outline: 'none'
            }}
            onMouseEnter={(e) => {
              if (!isActive) {
                e.currentTarget.style.borderColor = 'var(--border-color-hover)';
                e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.03)';
                e.currentTarget.style.color = '#ffffff';
              }
            }}
            onMouseLeave={(e) => {
              if (!isActive) {
                e.currentTarget.style.borderColor = 'var(--border-color)';
                e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.01)';
                e.currentTarget.style.color = 'var(--text-secondary)';
              }
            }}
          >
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              backgroundColor: isActive ? 'rgba(13, 181, 136, 0.1)' : 'rgba(255, 255, 255, 0.03)',
              color: isActive ? 'var(--primary)' : 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              {item.icon}
            </div>

            <div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: isActive ? '#ffffff' : 'inherit' }}>
                {item.title}
              </div>
              <div style={{ fontSize: '0.75rem', color: isActive ? 'rgba(255, 255, 255, 0.6)' : 'var(--text-muted)', marginTop: '2px' }}>
                {item.description}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
