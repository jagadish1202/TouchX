import React from 'react';
import { Star, Quote } from 'lucide-react';

export default function TestimonialsSection() {
  const testimonials = [
    {
      name: "Rajesh K.",
      role: "System Developer",
      location: "Mumbai",
      text: "Algo Touch slashed our execution latency to sub-12ms. The zero-code builder is incredibly robust, allowing us to deploy complex options strategies in minutes.",
      rating: 5
    },
    {
      name: "Ananya S.",
      role: "Option Trader",
      location: "Bangalore",
      text: "The co-located server execution gives me piece of mind. No slippage issues during opening hour volatility spikes. Best quant utility in India.",
      rating: 5
    },
    {
      name: "Vikram M.",
      role: "Quantitative Analyst",
      location: "Delhi",
      text: "We backtest and deploy co-located pipelines on NIFTY/BANKNIFTY. Sandbox testing has been extremely close to live market fills. Exceptional platform.",
      rating: 5
    }
  ];

  return (
    <section id="testimonials" style={{
      padding: '80px 24px',
      backgroundColor: 'rgba(15, 23, 42, 0.01)',
      borderTop: '1px solid var(--border-color)',
      borderBottom: '1px solid var(--border-color)',
      position: 'relative',
      zIndex: 5
    }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <span className="badge badge-secondary" style={{ marginBottom: '12px' }}>CLIENT FEEDBACK</span>
          <h2 style={{ fontSize: '2.5rem', fontWeight: 800 }}>Trusted by Indian traders</h2>
          <p style={{ maxWidth: '600px', margin: '12px auto 0 auto', color: 'var(--text-secondary)' }}>
            Indian system developers and day traders choose Algo Touch for its institutional-grade execution speed, reliability, and ease of use.
          </p>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr',
          gap: '24px',
          marginTop: '40px'
        }} className="testimonials-grid">
          {testimonials.map((t, idx) => (
            <div key={idx} className="glass-panel" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '16px', position: 'relative' }}>
              <Quote size={40} style={{ color: 'var(--primary-bg)', position: 'absolute', top: '16px', right: '16px', opacity: 0.2 }} />
              
              <div style={{ display: 'flex', gap: '4px' }}>
                {Array(t.rating).fill(0).map((_, i) => (
                  <Star key={i} size={16} fill="var(--warning)" stroke="var(--warning)" />
                ))}
              </div>

              <p style={{ fontSize: '0.95rem', margin: 0, fontStyle: 'italic', lineHeight: '1.6', color: 'var(--text-primary)' }}>
                "{t.text}"
              </p>

              <div style={{ marginTop: 'auto', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
                <h4 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>{t.name}</h4>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{t.role} • {t.location}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
