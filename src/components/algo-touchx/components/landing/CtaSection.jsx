import React from 'react';
import { ArrowRight } from 'lucide-react';

export default function CtaSection({ setCurrentPage }) {
  return (
    <section style={{
      padding: '80px 24px',
      position: 'relative',
      zIndex: 5
    }}>
      <div className="glass-panel animate-float" style={{
        maxWidth: '800px',
        margin: '0 auto',
        padding: '60px 40px',
        textAlign: 'center',
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border-color-hover)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '24px'
      }}>
        <h2 style={{ fontSize: '2.5rem', fontWeight: 800 }}>Deploy your first logic script today</h2>
        <p style={{ maxWidth: '500px', margin: 0, color: 'var(--text-secondary)' }}>
          Sign up for the sandbox. Get 2 active pipelines connected to paper brokers immediately. No card required.
        </p>
        <button onClick={() => setCurrentPage('signup')} className="btn btn-primary" style={{ padding: '14px 28px', fontSize: '1rem' }}>
          Get Started For Free <ArrowRight size={18} />
        </button>
      </div>
    </section>
  );
}
