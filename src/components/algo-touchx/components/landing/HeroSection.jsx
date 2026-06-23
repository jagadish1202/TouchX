import React from 'react';
import { Zap, ArrowRight } from 'lucide-react';

export default function HeroSection({ user, setCurrentPage }) {
  return (
    <section style={{
      padding: '100px 24px 60px 24px',
      maxWidth: '1200px',
      margin: '0 auto',
      display: 'grid',
      gridTemplateColumns: '1fr',
      alignItems: 'center',
      gap: '48px',
      position: 'relative',
      zIndex: 5
    }} className="hero-grid">
      <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Badge */}
        <div style={{ display: 'flex' }}>
          <span className="badge badge-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Zap size={12} /> Live API Integration
          </span>
        </div>

        <h1 style={{
          fontSize: '3.75rem',
          lineHeight: '1.1',
          letterSpacing: '-0.03em',
          background: 'linear-gradient(to right, var(--text-primary), var(--text-secondary))',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          margin: 0
        }}>
          Automate Your Edge.<br />
          <span style={{
            background: 'linear-gradient(to right, #0db588, #06b6d4)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent'
          }}>
            Zero Code Required.
          </span>
        </h1>

        <p style={{ margin: 0, fontSize: '1.15rem', color: 'var(--text-secondary)', maxWidth: '520px' }}>
          Algo Touch connects directly to your brokers. Build, backtest, and run automated systems in minutes. Experience institutional-grade co-located speed from a unified browser window.
        </p>

        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          {user ? (
            <button onClick={() => setCurrentPage('home')} className="btn btn-primary">
              Go to Dashboard <ArrowRight size={16} />
            </button>
          ) : (
            <>
              <button onClick={() => setCurrentPage('signup')} className="btn btn-primary">
                Start Trading Free <ArrowRight size={16} />
              </button>
              <button onClick={() => {
                const element = document.getElementById('simulator');
                element?.scrollIntoView({ behavior: 'smooth' });
              }} className="btn btn-secondary">
                Try Simulator
              </button>
            </>
          )}
        </div>

        {/* Quick Metrics */}
        <div style={{
          display: 'flex',
          gap: '32px',
          marginTop: '16px',
          borderTop: '1px solid var(--border-color)',
          paddingTop: '24px'
        }}>
          <div>
            <h3 style={{ fontSize: '1.5rem', fontWeight: 800 }}>&lt;12ms</h3>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Execution Latency</span>
          </div>
          <div>
            <h3 style={{ fontSize: '1.5rem', fontWeight: 800 }}>₹1.2M+</h3>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Simulated Backtests</span>
          </div>
          <div>
            <h3 style={{ fontSize: '1.5rem', fontWeight: 800 }}>99.99%</h3>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Uptime Guarantee</span>
          </div>
        </div>
      </div>

      {/* Hero Interactive Chart Mockup */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div className="glass-panel" style={{
          width: '100%',
          maxWidth: '520px',
          padding: '24px',
          backgroundColor: 'var(--bg-card)',
          boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
          position: 'relative'
        }}>
          {/* Window Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <div style={{ display: 'flex', gap: '6px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#ef4444' }}></span>
              <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#f59e0b' }}></span>
              <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#10b981' }}></span>
            </div>
            <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>
              <span className="pulse-dot" style={{
                width: '6px',
                height: '6px',
                backgroundColor: 'var(--success)',
                borderRadius: '50%',
                display: 'inline-block',
                marginRight: '6px',
                animation: 'float 2s infinite'
              }}></span>
              Engine Connected
            </span>
          </div>

          {/* Live Chart Visualizer */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <div>
                <h4 style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: 500 }}>NIFTY 50 PIPELINE</h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>23,152.80</span>
                  <span style={{ color: 'var(--success)', fontSize: '0.85rem', fontWeight: 600 }}>+1.25%</span>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>STRATEGY</span>
                <div style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.9rem' }}>SuperTrend Crossover</div>
              </div>
            </div>

            {/* Graphic Chart representation */}
            <div style={{
              height: '180px',
              width: '100%',
              backgroundColor: 'rgba(15, 23, 42, 0.02)',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              position: 'relative',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              {/* Horizontal Grid lines */}
              <div style={{ width: '100%', height: '100%', position: 'absolute', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '16px 0', opacity: 0.15 }}>
                <hr style={{ border: '0', borderTop: '1px dashed var(--border-color)', width: '100%', margin: 0 }} />
                <hr style={{ border: '0', borderTop: '1px dashed var(--border-color)', width: '100%', margin: 0 }} />
                <hr style={{ border: '0', borderTop: '1px dashed var(--border-color)', width: '100%', margin: 0 }} />
                <hr style={{ border: '0', borderTop: '1px dashed var(--border-color)', width: '100%', margin: 0 }} />
              </div>

              {/* SVG Curve */}
              <svg width="100%" height="100%" viewBox="0 0 400 150" style={{ position: 'absolute', top: 0, left: 0 }}>
                <defs>
                  <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {/* Filled Path */}
                <path d="M 0,150 L 0,110 Q 50,85 100,105 T 200,60 T 300,75 T 400,30 L 400,150 Z" fill="url(#chartGrad)" />
                {/* Stroke Line */}
                <path d="M 0,110 Q 50,85 100,105 T 200,60 T 300,75 T 400,30" fill="none" stroke="var(--primary)" strokeWidth="3" />

                {/* Signal Nodes */}
                <circle cx="150" cy="80" r="5" fill="var(--success)" />
                <circle cx="300" cy="75" r="5" fill="var(--danger)" />
              </svg>

              {/* Floating Signal Badges */}
              <div style={{ position: 'absolute', top: '90px', left: '120px', backgroundColor: 'var(--success-bg)', border: '1px solid var(--success)', padding: '2px 8px', borderRadius: '4px', fontSize: '0.65rem', color: 'var(--success)', fontWeight: 700 }}>
                BUY SIGNAL
              </div>
              <div style={{ position: 'absolute', top: '45px', left: '260px', backgroundColor: 'var(--danger-bg)', border: '1px solid var(--danger)', padding: '2px 8px', borderRadius: '4px', fontSize: '0.65rem', color: 'var(--danger)', fontWeight: 700 }}>
                SELL SIGNAL
              </div>
            </div>

            {/* Execution Feed */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>LATEST ACTIVITY LOGS</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', backgroundColor: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                <span style={{ color: 'var(--success)' }}>✔ NIFTY Buy Order Filled</span>
                <span style={{ color: 'var(--text-secondary)' }}>@ 23,124.50</span>
                <span style={{ color: 'var(--text-muted)' }}>18:24:12</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', backgroundColor: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                <span style={{ color: 'var(--danger)' }}>✔ NIFTY Sell Order Filled</span>
                <span style={{ color: 'var(--text-secondary)' }}>@ 23,158.00</span>
                <span style={{ color: 'var(--text-muted)' }}>18:25:40</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
