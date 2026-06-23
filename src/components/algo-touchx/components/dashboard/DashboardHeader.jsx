import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';

export default function DashboardHeader({ user, onRefresh }) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState(new Date().toLocaleTimeString());

  const handleRefresh = async () => {
    setIsRefreshing(true);
    if (onRefresh) {
      await onRefresh();
    }
    // Simulate minor delay for spin effect
    setTimeout(() => {
      setIsRefreshing(false);
      setLastRefreshed(new Date().toLocaleTimeString());
    }, 600);
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }} className="dash-header">
      <div>
        <h2 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Dashboard Overview</h2>
        <p style={{ fontSize: '0.9rem', margin: '4px 0 0 0', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)' }}>
          <span>Welcome back, {user ? user.email.split('@')[0] : 'Trader'}</span>
          <span style={{ color: 'var(--text-muted)' }}>•</span>
          <span>Live pipeline engine active</span>
          <span style={{ color: 'var(--text-muted)' }}>•</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Updated: {lastRefreshed}</span>
        </p>
      </div>
      <button
        onClick={handleRefresh}
        className="btn btn-secondary btn-sm"
        style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: '95px', justifyContent: 'center' }}
        disabled={isRefreshing}
      >
        <RefreshCw 
          size={14} 
          className={isRefreshing ? 'spin-anim' : ''} 
          style={{ transition: 'transform 0.5s ease', transform: isRefreshing ? 'rotate(360deg)' : 'none' }}
        /> 
        {isRefreshing ? 'Refreshed' : 'Refresh'}
      </button>
      <style>{`
        @keyframes spin {
          100% { transform: rotate(360deg); }
        }
        .spin-anim {
          animation: spin 0.6s linear infinite;
        }
      `}</style>
    </div>
  );
}
