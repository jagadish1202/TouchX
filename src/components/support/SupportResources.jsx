import React, { useState } from 'react';

export default function SupportResources() {
  const [activeIndex, setActiveIndex] = useState(null);

  const faqs = [
    {
      q: 'What is the TouchX Reflex Multiplier?',
      a: 'The Reflex Multiplier scales your trades proportionally across all active linked brokers. For instance, setting a multiplier of 5x executes 5 orders instead of 1 across your authorized broker accounts concurrently, maximizing strategy efficiency.'
    },
    {
      q: 'How do I generate a Daily Token for my broker?',
      a: 'Navigate to the "Dashboard" and select the broker card you wish to validate. Click the "Generate Daily Token" button in the configure settings menu, sign in with your broker credentials, and the session status will turn valid instantly.'
    },
    {
      q: 'Are subscription payments recurring?',
      a: 'Yes, subscription plans (Basic, Pro, Elite) are billed on a recurring 30-day billing cycle. You can upgrade, downgrade, or cancel your auto-renewal anytime from the Smart Plans billing panel.'
    },
    {
      q: 'Is there a limit on how many broker integrations I can configure?',
      a: 'The Basic Plan supports up to 2 concurrently linked broker accounts. If you scale up to the Pro or Elite subscription tier, you get unlimited active broker connections with low-latency execution routing.'
    }
  ];

  const toggleAccordion = (index) => {
    setActiveIndex(activeIndex === index ? null : index);
  };

  return (
    <div 
      className="card border-0 p-4" 
      style={{ 
        backgroundColor: 'var(--bg-white)', 
        borderRadius: '16px',
        boxShadow: '0 4px 15px rgba(0,0,0,0.02)',
        border: '1px solid var(--border)'
      }}
    >
      <h4 className="fw-bold mb-3 text-dark" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
        Frequently Asked Questions
      </h4>
      <p className="text-secondary small mb-4">
        Need quick solutions? Browse our most common queries regarding broker setups, API tokens, and algo triggers.
      </p>

      <div className="accordion accordion-flush" id="faqAccordion">
        {faqs.map((faq, index) => {
          const isOpen = activeIndex === index;
          return (
            <div 
              key={index} 
              className="accordion-item bg-transparent border-0 mb-3"
              style={{ borderRadius: '12px', overflow: 'hidden' }}
            >
              <h2 className="accordion-header">
                <button 
                  onClick={() => toggleAccordion(index)}
                  className={`accordion-button border-0 px-4 py-3 fw-semibold d-flex justify-content-between align-items-center w-100 text-start`}
                  style={{
                    backgroundColor: isOpen ? 'var(--secondary)' : 'var(--bg-light)',
                    color: isOpen ? 'var(--primary)' : 'var(--text-medium)',
                    fontSize: '0.92rem',
                    borderRadius: '12px',
                    transition: 'all 0.25s ease',
                    boxShadow: 'none'
                  }}
                  type="button"
                >
                  <span>{faq.q}</span>
                  <i 
                    className={`fa-solid fa-chevron-down ms-2 text-secondary`}
                    style={{ 
                      transform: isOpen ? 'rotate(180deg)' : 'none', 
                      transition: 'transform 0.25s ease',
                      fontSize: '0.8rem' 
                    }}
                  ></i>
                </button>
              </h2>
              <div 
                className={`accordion-collapse`}
                style={{ 
                  maxHeight: isOpen ? '250px' : '0', 
                  overflow: 'hidden', 
                  transition: 'max-height 0.3s ease'
                }}
              >
                <div 
                  className="accordion-body px-4 py-3 text-secondary small border border-top-0"
                  style={{ 
                    backgroundColor: 'var(--bg-white)',
                    borderBottomLeftRadius: '12px', 
                    borderBottomRightRadius: '12px',
                    borderColor: 'var(--border)',
                    lineHeight: '1.6'
                  }}
                >
                  {faq.a}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
