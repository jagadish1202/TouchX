import React from 'react';
import SupportResources from '../components/support/SupportResources';
import ContactSupport from '../components/support/ContactSupport';

export default function SupportPage() {
  return (
    <div className="container-fluid py-4" style={{ minHeight: '90vh' }}>
      <div className="mb-4">
        <h1 className="fw-bold text-dark mb-1" style={{ fontSize: '2.2rem', fontFamily: 'Space Grotesk, sans-serif' }}>
          TouchX Support Desk
        </h1>
        <p className="text-muted mb-0" style={{ fontSize: '0.95rem' }}>
          Get answers to platform inquiries and access immediate technical support logs.
        </p>
      </div>

      <div className="row g-4">
        {/* Left: FAQs list */}
        <div className="col-xl-7 col-lg-6 col-md-12">
          <SupportResources />
        </div>

        {/* Right: Raise support ticket form */}
        <div className="col-xl-5 col-lg-6 col-md-12">
          <ContactSupport />
        </div>
      </div>
    </div>
  );
}
