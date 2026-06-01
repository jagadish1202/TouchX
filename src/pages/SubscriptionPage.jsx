import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import StatusBanner from '../components/subscription/StatusBanner';
import PricingTierCard from '../components/subscription/PricingTierCard';

export default function SubscriptionPage() {
  const { subscription, updateSubscription } = useAuth();
  const [checkoutLoading, setCheckoutLoading] = useState(null);
  const [message, setMessage] = useState(null);

  const handleCheckout = async (plan, price, durationDays) => {
    setCheckoutLoading(plan);
    setMessage(null);

    try {
      // Simulate Payment Gateway modal launch & success response
      await new Promise(resolve => setTimeout(resolve, 1500));

      updateSubscription(plan, durationDays);
      setMessage({ type: 'success', text: `Successfully activated ${plan}! Enjoy enhanced trading parameters.` });
    } catch (err) {
      setMessage({ type: 'danger', text: 'Payment verification failed. Please try again.' });
    } finally {
      setCheckoutLoading(null);
    }
  };

  const basicFeatures = [
    { text: 'Market data visualization and analytics' },
    { text: 'Charts, indicators, scanners, and alerts' },
    { text: 'Manual trade execution via broker APIs' },
    { text: 'Order and position monitoring' },
    { text: 'Email Support Only' }
  ];

  const proFeatures = [
    { text: 'All features of TouchX Basic' },
    { text: 'Strategy creation and configuration tools' },
    { text: 'Historical backtesting environment' },
    { text: 'User-initiated algo execution' },
    { text: 'Strategy performance analytics' },
    { text: 'Email Support Only.' }
  ];

  const eliteFeatures = [
    { text: 'All features of TouchX Pro' },
    { text: 'Real-time exposure and margin monitoring' },
    { text: 'Position and portfolio risk dashboards' },
    { text: 'User-defined risk limits and alerts' },
    { text: 'Automated risk control actions (pause, restrict, notify based on thresholds)' },
    { text: 'Risk reporting and audit-friendly logs' },
    { text: 'Email Support Only.' }
  ];

  return (
    <div className="container-fluid">
      <div className="text-center mb-5 mt-3">
        <h2 className="fw-bold text-dark mb-1" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>TouchX Smart Execution Plans</h2>
        <p className="text-secondary">Unlock visual algo pipelines, multi-broker terminal routing, and responsive strategy models.</p>
      </div>

      {message && (
        <div className={`alert alert-${message.type} border-0 max-w-md mx-auto mb-4 p-3 text-center`} style={{ maxWidth: '650px', borderRadius: '10px' }}>
          <span>{message.text}</span>
        </div>
      )}

      {/* 2. Pricing Grid */}
      <div className="row g-4 justify-content-center">
        {/* Modular Basic Plan */}
        <PricingTierCard 
          planName="TouchX Basic"
          subtitle="Per Month"
          price={999}
          features={basicFeatures}
          isActive={subscription?.plan === 'TouchX Basic'}
          isLoading={checkoutLoading === 'TouchX Basic'}
          onCheckout={() => handleCheckout('TouchX Basic', 999, 30)}
          isPopular={false}
        />

        {/* Modular Pro Plan */}
        <PricingTierCard 
          planName="TouchX Pro"
          subtitle="Per Month"
          price={1499}
          features={proFeatures}
          isActive={subscription?.plan === 'TouchX Pro'}
          isLoading={checkoutLoading === 'TouchX Pro'}
          onCheckout={() => handleCheckout('TouchX Pro', 1499, 30)}
          isPopular={true}
        />

        {/* Modular Elite Plan */}
        <PricingTierCard 
          planName="TouchX Elite"
          subtitle="Per Month"
          price={1999}
          features={eliteFeatures}
          isActive={subscription?.plan === 'TouchX Elite'}
          isLoading={checkoutLoading === 'TouchX Elite'}
          onCheckout={() => handleCheckout('TouchX Elite', 1999, 30)}
          isPopular={false}
        />
      </div>
    </div>
  );
}
