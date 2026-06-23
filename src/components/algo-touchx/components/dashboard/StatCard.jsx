import React from 'react';

export default function StatCard({ title, value, subtext, subtextColor, icon, actionText, onActionClick }) {
  return (
    <div className="glass-panel" style={{ padding: '24px', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '136px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        <span>{title}</span>
        {icon && <span style={{ color: 'var(--text-secondary)' }}>{icon}</span>}
      </div>
      
      <h3 style={{ fontSize: '1.85rem', fontWeight: 800, margin: '8px 0 4px 0', fontFamily: 'var(--font-sans)', letterSpacing: '-0.02em' }}>
        {value}
      </h3>
      
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
        {subtext && (
          <span style={{
            fontSize: '0.8rem',
            color: subtextColor || 'var(--text-secondary)',
            fontWeight: 600
          }}>
            {subtext}
          </span>
        )}
        
        {actionText && onActionClick && (
          <span
            onClick={onActionClick}
            style={{ 
              fontSize: '0.8rem', 
              color: 'var(--primary)', 
              fontWeight: 600, 
              cursor: 'pointer', 
              display: 'flex', 
              alignItems: 'center', 
              gap: '2px',
              transition: 'color 0.2s ease'
            }}
            className="card-action-text"
          >
            {actionText}
          </span>
        )}
      </div>
    </div>
  );
}
