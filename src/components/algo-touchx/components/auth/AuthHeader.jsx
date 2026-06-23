import React from 'react';

export default function AuthHeader({ marginBottom = '32px' }) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      textAlign: 'center',
      marginBottom: marginBottom,
      zIndex: 2
    }}>
      <h1 style={{
        fontSize: '3.5rem',
        fontWeight: 900,
        letterSpacing: '0.25rem',
        margin: '0 0 8px 0',
        fontFamily: 'var(--font-mono)',
        filter: 'drop-shadow(0 0 20px rgba(255, 255, 255, 0.15))',
        display: 'flex',
        gap: '12px',
        justifyContent: 'center'
      }}>
        <span style={{
          background: 'linear-gradient(to bottom, #FFFFFF 40%, #e2e8f0 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          ALGO
        </span>
        <span style={{
          background: 'linear-gradient(to bottom, #06b6d4 20%, #0098b0 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          TOUCHX
        </span>
      </h1>
      <p style={{
        fontSize: '0.85rem',
        fontWeight: 700,
        color: '#94A3B8',
        textTransform: 'uppercase',
        letterSpacing: '0.2em',
        margin: 0
      }}>
        Secure Analytics Platform
      </p>
    </div>
  );
}
