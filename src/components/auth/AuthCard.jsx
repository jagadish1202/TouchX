import React from 'react';

export default function AuthCard({ children, maxWidth = '420px', className = '', style = {} }) {
  return (
    <div 
      className={`card p-4 w-100 shadow-lg ${className}`} 
      style={{ 
        maxWidth: maxWidth, 
        backgroundColor: 'var(--bg-white)',
        borderColor: 'var(--border)',
        borderRadius: '16px',
        border: '1px solid var(--border)',
        transition: 'all 0.3s ease',
        backdropFilter: 'blur(10px)',
        ...style
      }}
    >
      {children}
    </div>
  );
}

