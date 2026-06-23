import React, { useState } from 'react';
import { TrendingUp, Send, Check, MessageSquare } from 'lucide-react';

export default function Footer({ setCurrentPage }) {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setEmail('');
      setTimeout(() => setSubscribed(false), 5000);
    }
  };

  return (
    <footer style={{
      borderTop: '1px solid var(--border-color)',
      backgroundColor: 'rgba(6, 8, 15, 0.95)',
      padding: '64px 32px 32px 32px',
      position: 'relative',
      zIndex: 10,
      marginTop: 'auto'
    }}>
      {/* Decorative Gradient Line */}
      <div style={{
        position: 'absolute',
        top: 0,
        left: '10%',
        right: '10%',
        height: '1px',
        background: 'linear-gradient(90deg, transparent 0%, var(--primary) 50%, transparent 100%)'
      }}></div>

      <div style={{
        maxWidth: '1200px',
        margin: '0 auto',
        display: 'grid',
        gridTemplateColumns: '1fr',
        gap: '40px'
      }} className="footer-grid">
        
        {/* Company & Risk */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }} onClick={() => setCurrentPage('landing')}>
            <div style={{
              background: 'linear-gradient(135deg, #0db588 0%, #06b6d4 100%)',
              width: '32px',
              height: '32px',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff'
            }}>
              <TrendingUp size={18} />
            </div>
            <span style={{
              fontSize: '1.15rem',
              fontWeight: 800,
              color: '#ffffff',
              letterSpacing: '-0.02em'
            }}>
              Algo Touch
            </span>
          </div>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', margin: 0, maxWidth: '320px' }}>
            Next-generation algorithmic trading hub. Simplify complex backtests, design logic with no code, and trade automatically.
          </p>
          <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
            <a href="https://x.com" target="_blank" rel="noreferrer" style={{ color: 'var(--text-secondary)', padding: '6px', borderRadius: '4px', backgroundColor: 'rgba(255,255,255,0.03)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} className="social-icon-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
            </a>
            <a href="https://github.com" target="_blank" rel="noreferrer" style={{ color: 'var(--text-secondary)', padding: '6px', borderRadius: '4px', backgroundColor: 'rgba(255,255,255,0.03)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} className="social-icon-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.464-1.11-1.464-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.579.688.481C19.137 20.164 22 16.418 22 12c0-5.523-4.477-10-10-10z"/></svg>
            </a>
            <a href="https://discord.com" target="_blank" rel="noreferrer" style={{ color: 'var(--text-secondary)', padding: '6px', borderRadius: '4px', backgroundColor: 'rgba(255,255,255,0.03)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} className="social-icon-btn">
              <MessageSquare size={16} />
            </a>
            <a href="https://linkedin.com" target="_blank" rel="noreferrer" style={{ color: 'var(--text-secondary)', padding: '6px', borderRadius: '4px', backgroundColor: 'rgba(255,255,255,0.03)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} className="social-icon-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.779-1.75-1.75s.784-1.75 1.75-1.75 1.75.779 1.75 1.75-.784 1.75-1.75 1.75zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>
            </a>
          </div>
        </div>

        {/* Links */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '24px' }} className="footer-links-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Platform</h4>
            <a href="#features" onClick={() => setCurrentPage('landing')} style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Features</a>
            <a href="#simulator" onClick={() => setCurrentPage('landing')} style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Backtesting</a>
            <a href="#pricing" onClick={() => setCurrentPage('landing')} style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Pricing Plans</a>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Legal</h4>
            <span onClick={() => setCurrentPage('terms')} style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>Terms of Service</span>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>Privacy Policy</span>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>Risk Disclosure</span>
          </div>
        </div>

        {/* Newsletter Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Stay Updated
          </h4>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
            Receive trading tips, strategy insights, and broker updates.
          </p>
          <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '8px', maxWidth: '360px' }}>
            <input
              type="email"
              placeholder="Enter your email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              style={{ padding: '8px 12px', fontSize: '0.85rem', borderRadius: '6px' }}
            />
            <button type="submit" className="btn btn-primary" style={{ padding: '8px 16px', borderRadius: '6px', flexShrink: 0 }}>
              {subscribed ? <Check size={16} /> : <Send size={16} />}
            </button>
          </form>
          {subscribed && (
            <span style={{ color: 'var(--success)', fontSize: '0.8rem', fontWeight: 500 }}>
              Successfully subscribed to newsletters!
            </span>
          )}
        </div>
      </div>

      {/* Disclaimers & Risk Warning */}
      <hr style={{ border: '0', borderTop: '1px solid var(--border-color)', margin: '40px 0 24px 0' }} />
      
      <div style={{
        maxWidth: '1200px',
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        fontSize: '0.75rem',
        color: 'var(--text-muted)',
        lineHeight: '1.5'
      }}>
        <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          <strong>Risk Warning:</strong> Trading in financial markets (especially leveraged algorithmic trading, derivatives, options, and futures) involves substantial risks. The algorithms provided or simulated on Algo Touch are for informational and educational purposes. Past performance is not indicative of future yields. Algo Touch does not act as a financial advisor or registered broker.
        </p>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          alignItems: 'center',
          marginTop: '8px'
        }}>
          <span>© {new Date().getFullYear()} Algo Touch. All rights reserved.</span>
          <span>Made with ❤️ for automated traders.</span>
        </div>
      </div>

      {/* Media Query Styles */}
      <style>{`
        @media (min-width: 768px) {
          .footer-grid {
            grid-template-columns: 2fr 2fr 2fr !important;
          }
          .footer-links-grid {
            grid-template-columns: repeat(2, 1fr) !important;
          }
        }
        .social-icon-btn:hover {
          color: var(--primary) !important;
          background-color: rgba(139, 92, 246, 0.1) !important;
        }
      `}</style>
    </footer>
  );
}
