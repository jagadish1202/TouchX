import React from 'react';
import { CheckCircle } from 'lucide-react';

export default function PricingSection({ setCurrentPage }) {
  return (
    <section id="pricing" style={{
      padding: '80px 24px',
      maxWidth: '1200px',
      margin: '0 auto',
      position: 'relative',
      zIndex: 5
    }}>
      <div style={{ textAlign: 'center', marginBottom: '48px' }}>
        <span className="badge badge-primary" style={{ marginBottom: '12px' }}>PRICING SCHEME</span>
        <h2 style={{ fontSize: '2.5rem', fontWeight: 800 }}>Flexible Plans for any Trader</h2>
        <p style={{ maxWidth: '600px', margin: '12px auto 24px auto' }}>
          Deploy custom systems at any scale. Pick the package that aligns with your trading volume.
        </p>
      </div>

      {/* Pricing Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr',
        gap: '32px'
      }} className="pricing-grid">
        {/* Card 1 */}
        <div className="glass-panel" style={{ padding: '32px', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Sandbox Free</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Get a taste of algorithmic systems</p>
            <div style={{ marginTop: '16px' }}>
              <span style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>₹0</span>
              <span style={{ color: 'var(--text-secondary)' }}> / month</span>
            </div>
          </div>
          <hr style={{ border: '0', borderTop: '1px solid var(--border-color)', margin: 0 }} />
          <ul style={{ padding: 0, margin: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}><CheckCircle size={16} style={{ color: 'var(--success)' }} /> 2 Active Strategies</li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}><CheckCircle size={16} style={{ color: 'var(--success)' }} /> 1 Broker Connection</li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}><CheckCircle size={16} style={{ color: 'var(--success)' }} /> 15-Min Data Backtests</li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}><CheckCircle size={16} style={{ color: 'var(--success)' }} /> Paper Trading access</li>
          </ul>
          <button onClick={() => setCurrentPage('signup')} className="btn btn-secondary" style={{ width: '100%', marginTop: 'auto' }}>
            Sign Up Free
          </button>
        </div>

        {/* Card 2 - Premium */}
        <div className="glass-panel pulse-primary" style={{ padding: '32px', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '24px', border: '1px solid var(--primary)', backgroundColor: 'rgba(13, 181, 136, 0.03)' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Trader Pro</h3>
              <span className="badge badge-primary">Most Popular</span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Perfect for serious full-time traders</p>
            <div style={{ marginTop: '16px' }}>
              <span style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>₹4,999</span>
              <span style={{ color: 'var(--text-secondary)' }}> / month</span>
            </div>
          </div>
          <hr style={{ border: '0', borderTop: '1px solid var(--border-color)', margin: 0 }} />
          <ul style={{ padding: 0, margin: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}><CheckCircle size={16} style={{ color: 'var(--success)' }} /> Unlimited Active Strategies</li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}><CheckCircle size={16} style={{ color: 'var(--success)' }} /> 3 connected Brokers</li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}><CheckCircle size={16} style={{ color: 'var(--success)' }} /> Full historical backtesting</li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}><CheckCircle size={16} style={{ color: 'var(--success)' }} /> &lt;15ms Latency priority</li>
          </ul>
          <button onClick={() => setCurrentPage('signup')} className="btn btn-primary" style={{ width: '100%', marginTop: 'auto' }}>
            Get Started Pro
          </button>
        </div>

        {/* Card 3 */}
        <div className="glass-panel" style={{ padding: '32px', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Quant Lite</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Custom setups for professional quant developers</p>
            <div style={{ marginTop: '16px' }}>
              <span style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>₹7,999</span>
              <span style={{ color: 'var(--text-secondary)' }}> / month</span>
            </div>
          </div>
          <hr style={{ border: '0', borderTop: '1px solid var(--border-color)', margin: 0 }} />
          <ul style={{ padding: 0, margin: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}><CheckCircle size={16} style={{ color: 'var(--success)' }} /> Custom API Endpoint Webhooks</li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}><CheckCircle size={16} style={{ color: 'var(--success)' }} /> Unlimited Broker connections</li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}><CheckCircle size={16} style={{ color: 'var(--success)' }} /> Dedicated Co-location servers</li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}><CheckCircle size={16} style={{ color: 'var(--success)' }} /> 24/7 dedicated Quant support</li>
          </ul>
          <button onClick={() => alert('Contacting Institutional Sales...')} className="btn btn-secondary" style={{ width: '100%', marginTop: 'auto' }}>
            Contact Sales
          </button>
        </div>
      </div>
    </section>
  );
}
