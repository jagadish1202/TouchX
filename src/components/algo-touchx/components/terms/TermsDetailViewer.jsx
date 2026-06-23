import React from 'react';
import { Landmark, UserCheck, ShieldAlert, CreditCard, Shield, FileText } from 'lucide-react';

export default function TermsDetailViewer({ activeTab }) {
  const renderTabContent = () => {
    switch (activeTab) {
      case 'disclaimer':
        return (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                color: 'var(--danger)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Landmark size={20} />
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#ffffff' }}>Regulatory Disclosures</h3>
            </div>

            {/* TL;DR Highlight */}
            <div style={{
              backgroundColor: 'rgba(239, 68, 68, 0.05)',
              borderLeft: '4px solid var(--danger)',
              padding: '16px',
              borderRadius: '0 8px 8px 0',
              fontSize: '0.9rem',
              lineHeight: 1.5,
              color: 'var(--text-secondary)'
            }}>
              <strong>TL;DR Summary:</strong> AlgoTouchX is a technology tool provider, not a SEBI registered investment advisor or broker. We do not manage capital, recommend stocks, or provide research services.
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', fontSize: '0.9rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
              <div>
                <h4 style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: 700, margin: '0 0 6px 0' }}>1. Nature of Service</h4>
                <p style={{ margin: 0 }}>
                  AlgoTouchX is a Software-as-a-Service (SaaS) platform that provides algorithmic trading automation and execution support tools. AlgoTouchX is a technology provider only and does not manage, control, or make trading decisions on behalf of users.
                </p>
              </div>
              <div>
                <h4 style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: 700, margin: '0 0 6px 0' }}>2. SEBI Compliance & Registration</h4>
                <p style={{ margin: 0 }}>
                  AlgoTouchX is not registered with the Securities and Exchange Board of India (SEBI) as a Registered Investment Advisor (RIA), Research Analyst (RA), Portfolio Manager (PMS), Broker, or Fund Manager. The platform does not provide investment advice, stock recommendations, or research services.
                </p>
              </div>
            </div>
          </div>
        );

      case 'service':
        return (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: 'rgba(6, 182, 212, 0.1)',
                color: '#06b6d4',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <UserCheck size={20} />
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#ffffff' }}>Account & Responsibilities</h3>
            </div>

            {/* TL;DR Highlight */}
            <div style={{
              backgroundColor: 'rgba(6, 182, 212, 0.05)',
              borderLeft: '4px solid #06b6d4',
              padding: '16px',
              borderRadius: '0 8px 8px 0',
              fontSize: '0.9rem',
              lineHeight: 1.5,
              color: 'var(--text-secondary)'
            }}>
              <strong>TL;DR Summary:</strong> All configurations and trades are deployed under your sole direction. You are responsible for managing your risk, maintaining funds, and complying with exchange regulations.
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', fontSize: '0.9rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
              <div>
                <h4 style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: 700, margin: '0 0 6px 0' }}>3. User Responsibility</h4>
                <p style={{ margin: 0 }}>
                  All trading and investment decisions are made solely by the user. Users are responsible for selecting strategies, managing risk parameters, monitoring active positions, maintaining sufficient margin funds, and complying with applicable laws and regulations.
                </p>
              </div>
              <div>
                <h4 style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: 700, margin: '0 0 6px 0' }}>10. Acceptance of Terms</h4>
                <p style={{ margin: 0 }}>
                  By registering, subscribing, making payment, clicking "I Agree," or using AlgoTouchX, the user confirms that they have read, understood, and accepted these Terms & Conditions in full. Users who do not agree with any provision must discontinue use of the platform immediately.
                </p>
              </div>
            </div>
          </div>
        );

      case 'risks':
        return (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                color: '#f59e0b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <ShieldAlert size={20} />
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#ffffff' }}>Risk & Latency Parameters</h3>
            </div>

            {/* TL;DR Highlight */}
            <div style={{
              backgroundColor: 'rgba(245, 158, 11, 0.05)',
              borderLeft: '4px solid #f59e0b',
              padding: '16px',
              borderRadius: '0 8px 8px 0',
              fontSize: '0.9rem',
              lineHeight: 1.5,
              color: 'var(--text-secondary)'
            }}>
              <strong>TL;DR Summary:</strong> Financial markets involve high risks. We do not guarantee returns, and we are not liable for execution slippages, broker API reboots, or hardware connectivity failures.
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', fontSize: '0.9rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
              <div>
                <h4 style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: 700, margin: '0 0 6px 0' }}>4. Risk Acknowledgment</h4>
                <p style={{ margin: 0 }}>
                  Trading and investing in financial markets involve substantial risk, including the possibility of losing the entire invested capital. Users acknowledge and accept all risks associated with market participation.
                </p>
              </div>
              <div>
                <h4 style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: 700, margin: '0 0 6px 0' }}>5. Backtest Simulations</h4>
                <p style={{ margin: 0 }}>
                  Any historical, simulated, paper-trading, or backtested results are for informational purposes only. AlgoTouchX does not guarantee profits, returns, accuracy, or protection against losses.
                </p>
              </div>
              <div>
                <h4 style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: 700, margin: '0 0 6px 0' }}>6. Technical Outages & Slippage</h4>
                <p style={{ margin: 0 }}>
                  AlgoTouchX shall not be liable for losses arising from market volatility, slippage, rejected orders, broker API failures, exchange outages, internet issues, server downtime, software errors, or other technical disruptions.
                </p>
              </div>
            </div>
          </div>
        );

      case 'billing':
        return (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                color: 'var(--success)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <CreditCard size={20} />
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#ffffff' }}>Billings & Liability Limits</h3>
            </div>

            {/* TL;DR Highlight */}
            <div style={{
              backgroundColor: 'rgba(16, 185, 129, 0.05)',
              borderLeft: '4px solid var(--success)',
              padding: '16px',
              borderRadius: '0 8px 8px 0',
              fontSize: '0.9rem',
              lineHeight: 1.5,
              color: 'var(--text-secondary)'
            }}>
              <strong>TL;DR Summary:</strong> Subscriptions are non-refundable. Our total liability is restricted to the maximum extent permissible by law.
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', fontSize: '0.9rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
              <div>
                <h4 style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: 700, margin: '0 0 6px 0' }}>7. Subscription Fees & Refunds</h4>
                <p style={{ margin: 0 }}>
                  Platform access may require payment of subscription or maintenance fees. All payments made to AlgoTouchX are final and non-refundable unless otherwise required by applicable law.
                </p>
              </div>
              <div>
                <h4 style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: 700, margin: '0 0 6px 0' }}>8. Third-Party Integrations</h4>
                <p style={{ margin: 0 }}>
                  AlgoTouchX may integrate with brokers, exchanges, APIs, and other third-party services. AlgoTouchX is not responsible for failures, delays, outages, or inaccuracies caused by such third parties.
                </p>
              </div>
              <div>
                <h4 style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: 700, margin: '0 0 6px 0' }}>9. Limitation of Liability</h4>
                <p style={{ margin: 0 }}>
                  To the maximum extent permitted by law, AlgoTouchX, its owners, developers, employees, affiliates, and service providers shall not be liable for any direct, indirect, incidental, consequential, or financial losses arising from the use of the platform.
                </p>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div style={{
      backgroundColor: 'rgba(10, 20, 40, 0.35)',
      border: '1px solid var(--border-color)',
      borderRadius: '16px',
      padding: '32px',
      minHeight: '400px'
    }}>
      {renderTabContent()}
    </div>
  );
}
