import React from 'react';

export default function DashboardHeader() {
  return (
    <div className="mb-2">
      <h1 
        className="fw-bold mb-0" 
        style={{ 
          fontSize: 'clamp(1.8rem, 5vw, 2.5rem)', 
          fontFamily: "'Space Grotesk', sans-serif", 
          color: 'var(--text-dark)',
          letterSpacing: '-0.02em'
        }}
      >
        Trading Dashboard
      </h1>
      <p className="mb-0" style={{ fontSize: 'clamp(0.95rem, 3vw, 1.1rem)', color: 'var(--text-medium)' }}>
        Welcome to Touch X - Your advanced trading platform
      </p>
    </div>
  );
}
