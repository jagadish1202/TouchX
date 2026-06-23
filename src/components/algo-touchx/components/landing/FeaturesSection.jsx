import React from 'react';
import { Zap, History, Shield } from 'lucide-react';

export default function FeaturesSection() {
  return (
    <section id="features" style={{
      padding: '80px 24px',
      maxWidth: '1200px',
      margin: '0 auto',
      position: 'relative',
      zIndex: 5
    }}>
      <div style={{ textAlign: 'center', marginBottom: '56px' }}>
        <span style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          marginBottom: '16px',
          padding: '6px 16px',
          borderRadius: '9999px',
          background: 'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)',
          color: '#ffffff',
          fontSize: '0.8rem',
          fontWeight: 800,
          textTransform: 'uppercase',
          letterSpacing: '0.12em',
          boxShadow: '0 4px 20px rgba(79, 70, 229, 0.3)',
          border: 'none'
        }}>
          <Zap size={12} fill="#ffffff" /> Powerful Platform
        </span>
        <h2 style={{ fontSize: '2.5rem', fontWeight: 800 }}>Built for modern traders</h2>
        <p style={{ maxWidth: '600px', margin: '12px auto 0 auto' }}>
          Say goodbye to complex setups. Algo Touch delivers features that help you design, test, and run models without hassle.
        </p>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr',
        gap: '24px'
      }} className="features-grid-layout">
        {/* Card 1 */}
        <div className="glass-panel" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'left' }}>
          <div style={{ color: 'var(--secondary)', width: '40px', height: '40px', display: 'flex', alignItems: 'center' }}>
            <Zap size={36} />
          </div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Co-Located Execution</h3>
          <p style={{ margin: 0, fontSize: '0.95rem' }}>
            Our servers sit directly alongside exchange centers, pushing buy/sell scripts in milliseconds to maximize execution accuracy.
          </p>
        </div>
        {/* Card 2 */}
        <div className="glass-panel" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'left' }}>
          <div style={{ color: 'var(--success)', width: '40px', height: '40px', display: 'flex', alignItems: 'center' }}>
            <History size={36} />
          </div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>10+ Years Backtest Data</h3>
          <p style={{ margin: 0, fontSize: '0.95rem' }}>
            Verify strategies against deep historical databases. Inspect simulated P&amp;L curves, max drawdown, and win ratios before risking real capital.
          </p>
        </div>
        {/* Card 3 */}
        <div className="glass-panel" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'left' }}>
          <div style={{ color: '#f59e0b', width: '40px', height: '40px', display: 'flex', alignItems: 'center' }}>
            <Shield size={36} />
          </div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Secure API Keys</h3>
          <p style={{ margin: 0, fontSize: '0.95rem' }}>
            We never hold your funds. Connecting to your brokers utilizes write-only access tokens. You retain full control over your withdrawal rights.
          </p>
        </div>
      </div>
    </section>
  );
}
