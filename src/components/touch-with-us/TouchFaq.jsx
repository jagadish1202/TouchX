import React, { useState } from 'react';

export default function TouchFaq() {
  const [activeIndex, setActiveIndex] = useState(null);

  const faqs = [
    {
      q: 'How fast is the broker API routing latency on TouchXTrade?',
      a: 'Our server infrastructure routing is optimized for speed. Typical execution logs show under 15ms routing overhead. Real latency depends on your selected broker\'s API endpoints (e.g. Dhan, Zerodha, Alice Blue).'
    },
    {
      q: 'Do you offer custom subscriptions for proprietary trading desks?',
      a: 'Yes, we provide institutional accounts with custom API request limits, webhook endpoints, and dedicated multi-broker setups. Please use the contact form and select "Proprietary Desk" to consult a quantitative coordinator.'
    },
    {
      q: 'How do I authorize Dhan or other brokers for paper-trading?',
      a: 'You can navigate to the Add Broker page from your dashboard. We support secure OAuth flow for leading brokers. Once logged in, your access token is stored securely for one-day session validity as per regulatory guidelines.'
    },
    {
      q: 'Are there options for developer API sandbox testing?',
      a: 'Yes, we provide a complete simulator mode for backtesting and custom scripts. You can access the documentation via the Support resources or email dev support for webhook sandbox keys.'
    },
    {
      q: 'Can I set up webhook triggers for custom trading scripts?',
      a: 'Absolutely. TouchXTrade integrates with Webhook alerts. You can hook alerts from TradingView or custom Python scripts to trigger instantaneous order routing to your active broker portfolios.'
    }
  ];

  const handleToggle = (index) => {
    setActiveIndex(activeIndex === index ? null : index);
  };

  return (
    <div className="py-5 position-relative">
      <div className="container">
        <div className="text-center mb-5 mx-auto" style={{ maxWidth: '650px' }}>
          <h3 className="fw-bold fs-2 text-white mb-3" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            Frequently Asked Questions
          </h3>
          <p className="small text-muted" style={{ fontSize: '14.5px', lineHeight: '1.6' }}>
            Find immediate answers to questions concerning setups, latency, security, and partnership integrations.
          </p>
        </div>

        <div className="row justify-content-center">
          <div className="col-lg-8">
            <div className="d-flex flex-column gap-3">
              {faqs.map((faq, index) => {
                const isOpen = activeIndex === index;
                return (
                  <div 
                    key={index}
                    style={{
                      backgroundColor: 'rgba(10, 13, 24, 0.4)',
                      backdropFilter: 'blur(10px)',
                      WebkitBackdropFilter: 'blur(10px)',
                      border: '1px solid rgba(255, 255, 255, 0.05)',
                      borderRadius: '16px',
                      overflow: 'hidden',
                      transition: 'all 0.3s ease'
                    }}
                  >
                    <button
                      onClick={() => handleToggle(index)}
                      className="w-100 py-3.5 px-4 text-start border-0 bg-transparent d-flex align-items-center justify-content-between text-white"
                      style={{ outline: 'none' }}
                    >
                      <span className="fw-semibold" style={{ fontSize: '14.5px', fontFamily: "'Space Grotesk', sans-serif" }}>
                        {faq.q}
                      </span>
                      <i 
                        className={`fa-solid fa-chevron-down ms-3 transition-transform small`}
                        style={{ 
                          transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 0.3s ease',
                          color: '#90cee2'
                        }}
                      ></i>
                    </button>
                    
                    <div 
                      style={{
                        maxHeight: isOpen ? '200px' : '0px',
                        overflow: 'hidden',
                        transition: 'max-height 0.3s cubic-bezier(0, 1, 0, 1)'
                      }}
                    >
                      <div className="px-4 pb-4 pt-0 small text-muted text-start" style={{ lineHeight: '1.6', fontSize: '13.5px' }}>
                        {faq.a}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
