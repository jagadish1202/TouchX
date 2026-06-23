import React from 'react';

export default function TermsContent() {
  const sections = [
    {
      title: "1. Nature of Service",
      text: "AlgoTouch is a Software-as-a-Service (SaaS) platform that provides algorithmic trading automation and execution support tools. AlgoTouch is a technology provider only and does not manage, control, or make trading decisions on behalf of users."
    },
    {
      title: "2. Regulatory Disclaimer",
      text: "AlgoTouch is not registered with SEBI as a Registered Investment Advisor (RIA), Research Analyst (RA), Portfolio Manager (PMS), Broker, or Fund Manager. The platform does not provide investment advice, stock recommendations, or research services."
    },
    {
      title: "3. User Responsibility",
      text: "All trading and investment decisions are made solely by the user. Users are responsible for selecting strategies, managing risk, monitoring positions, maintaining sufficient funds, and complying with applicable laws and regulations."
    },
    {
      title: "4. Risk Acknowledgment",
      text: "Trading and investing in financial markets involve substantial risk, including the possibility of losing the entire invested capital. Users acknowledge and accept all risks associated with market participation."
    },
    {
      title: "5. No Profit Guarantee",
      text: "Any historical, simulated, paper-trading, or backtested results are for informational purposes only. AlgoTouch does not guarantee profits, returns, accuracy, or protection against losses."
    },
    {
      title: "6. Technical & Execution Disclaimer",
      text: "AlgoTouch shall not be liable for losses arising from market volatility, slippage, rejected orders, broker API failures, exchange outages, internet issues, server downtime, software errors, or other technical disruptions."
    },
    {
      title: "7. Subscription Fees & No Refund Policy",
      text: "Platform access may require payment of subscription or maintenance fees. All payments made to AlgoTouch are final and non-refundable unless otherwise required by applicable law."
    },
    {
      title: "8. Third-Party Services",
      text: "AlgoTouch may integrate with brokers, exchanges, APIs, and other third-party services. AlgoTouch is not responsible for failures, delays, outages, or inaccuracies caused by such third parties."
    },
    {
      title: "9. Limitation of Liability",
      text: "To the maximum extent permitted by law, AlgoTouch, its owners, developers, employees, affiliates, and service providers shall not be liable for any direct, indirect, incidental, consequential, or financial losses arising from the use of the platform."
    },
    {
      title: "10. Acceptance of Terms",
      text: "By registering, subscribing, making payment, clicking \"I Agree,\" or using AlgoTouch, the user confirms that they have read, understood, and accepted these Terms & Conditions in full. Users who do not agree with any provision must discontinue use of the platform immediately."
    }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px', color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.6' }}>
      {sections.map((section, index) => (
        <section key={index}>
          <h3 style={{ fontSize: '1.15rem', color: '#ffffff', fontWeight: 700, margin: '0 0 8px 0' }}>
            {section.title}
          </h3>
          <p style={{ margin: 0 }}>
            {section.text}
          </p>
        </section>
      ))}
    </div>
  );
}
