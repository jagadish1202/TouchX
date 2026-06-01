import React from 'react';

export default function StatusBanner({ subscription }) {
  return (
    <div 
      className="card border-0 p-4 mb-5 text-center mx-auto" 
      style={{ 
        maxWidth: '650px', 
        backgroundColor: 'var(--bg-white)',
        borderRadius: '16px',
        boxShadow: '0 4px 15px rgba(0,0,0,0.02)',
        border: '1px solid var(--border)'
      }}
    >
      <span className="text-secondary small text-uppercase fw-semibold" style={{ letterSpacing: '1px' }}>Your Current Status</span>
      <h4 className="fw-bold text-dark mt-1 mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
        {subscription?.active ? `${subscription.plan} Active` : 'No Active Subscription'}
      </h4>
      {subscription?.active ? (
        <p className="text-secondary small mb-0">
          Active session expires on: <strong>{new Date(subscription.endsAt).toLocaleDateString()}</strong> &bull; Unlimited order routes enabled.
        </p>
      ) : (
        <p className="text-danger small mb-0">
          Access to the Unified Trading Terminal and Broker Sessions is restricted. Select a plan below.
        </p>
      )}
    </div>
  );
}
