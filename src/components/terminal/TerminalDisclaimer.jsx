import React from 'react';

function TerminalDisclaimer() {
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  return (
    <div 
      className="terminal-disclaimer" 
      style={{
        backgroundColor: 'var(--bg-panel)',
        borderRadius: '8px',
        border: 'none',
        padding: '16px 20px',
        marginTop: '12px',
        marginBottom: '20px',
        boxShadow: '0 4px 15px rgba(0, 0, 0, 0.02)',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '20px'
      }}
    >
      <div style={{ flexGrow: 1 }}>
        <h6 
          style={{ 
            color: 'var(--text)', 
            fontWeight: '700', 
            fontSize: '13px', 
            textTransform: 'uppercase', 
            letterSpacing: '0.5px',
            marginBottom: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <i className="fa-solid fa-triangle-exclamation" style={{ color: '#ffb300' }}></i>
          Important Notes & Disclaimer
        </h6>
        <ul 
          className="mb-0"
          style={{ 
            margin: 0, 
            paddingLeft: '20px', 
            color: 'var(--text-muted)', 
            fontSize: '14px', 
            lineHeight: '1.6' 
          }}
        >
          <li style={{ marginBottom: '6px', color: 'var(--text)' }}>
            Stoploss and Trailing Stoploss feature will only work if TouchX trading window is opened.
          </li>
          <li style={{ marginBottom: '6px', color: 'var(--text)' }}>
            Stoploss and Trailing Stoploss will be removed if TouchX window has been reloaded.
          </li>
          <li style={{ marginBottom: '6px', color: 'var(--text)' }}>
            We are not responsible for any of Losses you may incur by using TouchX.
          </li>
          <li style={{ color: 'var(--text)' }}>
            We are not SEBI registered investment/financial applications. Please consult your investment/financial
            adviser before trading/investing.
          </li>
        </ul>
      </div>
      
      <div style={{ flexShrink: 0 }}>
        <button 
          onClick={scrollToTop}
          className="btn"
          style={{
            borderColor: 'var(--border)',
            color: 'var(--text)',
            borderRadius: '6px',
            padding: '8px 14px',
            fontSize: '12px',
            fontWeight: 'bold',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            backgroundColor: 'var(--bg-soft)',
            border: '1.5px solid var(--border)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--text)';
            e.currentTarget.style.color = 'var(--bg-panel)';
            e.currentTarget.style.borderColor = 'var(--text)';
            e.currentTarget.style.transform = 'translateY(-2px)';
            e.currentTarget.style.boxShadow = '0 4px 10px rgba(0, 0, 0, 0.1)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--bg-soft)';
            e.currentTarget.style.color = 'var(--text)';
            e.currentTarget.style.borderColor = 'var(--border)';
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          <i className="fa-solid fa-arrow-up"></i>
        </button>
      </div>
    </div>
  );
}

export default React.memo(TerminalDisclaimer);

