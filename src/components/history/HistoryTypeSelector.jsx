import React from 'react';
import { Sparkles, Shield, Cpu } from 'lucide-react';

export default function HistoryTypeSelector({ activeType, setActiveType }) {
  const types = [
    { 
      id: 'paper', 
      label: 'Paper Trade History', 
      icon: <Sparkles size={16} />, 
      color: 'var(--teal)',
      bgActive: 'rgba(0, 150, 136, 0.08)',
      borderColor: 'rgba(0, 150, 136, 0.3)'
    },
    { 
      id: 'real', 
      label: 'Real Trade History', 
      icon: <Shield size={16} />, 
      color: 'var(--primary)',
      bgActive: 'rgba(0, 122, 255, 0.08)',
      borderColor: 'rgba(0, 122, 255, 0.3)'
    },
    { 
      id: 'auto', 
      label: 'Auto Trade History', 
      icon: <Cpu size={16} />, 
      color: '#9c27b0',
      bgActive: 'rgba(156, 39, 176, 0.08)',
      borderColor: 'rgba(156, 39, 176, 0.3)'
    }
  ];

  return (
    <div 
      className="d-flex flex-wrap gap-2 mb-4 p-2 border" 
      style={{ 
        borderRadius: '16px', 
        backgroundColor: 'var(--bg-white)', 
        borderColor: 'var(--border)' 
      }}
    >
      {types.map((t) => {
        const isActive = activeType === t.id;
        return (
          <button
            key={t.id}
            onClick={() => setActiveType(t.id)}
            className="btn d-flex align-items-center gap-2 px-4 py-2.5 fw-semibold border transition-all"
            style={{
              borderRadius: '10px',
              fontSize: '14.5px',
              backgroundColor: isActive ? t.bgActive : 'transparent',
              color: isActive ? t.color : 'var(--text-secondary)',
              borderColor: isActive ? t.borderColor : 'transparent',
              boxShadow: isActive ? '0 4px 12px rgba(0,0,0,0.02)' : 'none',
              transform: isActive ? 'scale(1.01)' : 'scale(1)',
              transition: 'all 0.2s ease'
            }}
          >
            <span style={{ color: isActive ? t.color : 'var(--text-light)' }}>
              {t.icon}
            </span>
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
