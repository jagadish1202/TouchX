import React from 'react';
import { Link } from 'react-router-dom';

export default function LandingPricing() {
  return (
    <section className="py-5" style={{ backgroundColor: 'var(--bg-light)', transition: 'background-color 0.8s ease' }}>
      <div className="container py-4">
        <div className="text-center mb-5">
          <h2 className="fw-bold fs-1" style={{ color: 'var(--text-dark)' }}>Choose Your Trading Tier</h2>
          <p style={{ color: 'var(--text-medium)' }}>Start boosting your execution speeds. Swap tiers anytime.</p>
        </div>
        <div className="row justify-content-center g-4">
          {/* TouchX Basic Tier */}
          <div className="col-md-4">
            <div className="card-premium p-4 h-100 text-center d-flex flex-column justify-content-between" style={{ backgroundColor: 'var(--bg-white)', borderColor: 'var(--border)' }}>
              <div>
                <h4 className="fw-bold" style={{ color: 'var(--text-dark)' }}>TouchX Basic</h4>
                <div className="fs-1 fw-bold text-primary my-3" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>₹999<span className="fs-6" style={{ color: 'var(--text-light)' }}>/month</span></div>
                <ul className="list-unstyled text-start small my-4" style={{ color: 'var(--text-medium)' }}>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Market data visualization & analytics</li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Charts, indicators, scanners & alerts</li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Manual trade execution via broker APIs</li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Order and position monitoring</li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Email Support Only</li>
                </ul>
              </div>
              <Link to="/signup" className="btn btn-outline-teal w-100 py-2.5 mt-auto">Get Started</Link>
            </div>
          </div>

          {/* TouchX Pro Tier */}
          <div className="col-md-4">
            <div className="card-premium p-4 h-100 text-center d-flex flex-column justify-content-between border-primary" style={{ backgroundColor: 'var(--bg-white)', borderColor: 'var(--primary)', boxShadow: '0 0 25px rgba(0,255,209,0.12)' }}>
              <div>
                <span className="badge bg-primary text-white fw-bold mb-2">POPULAR</span>
                <h4 className="fw-bold" style={{ color: 'var(--text-dark)' }}>TouchX Pro</h4>
                <div className="fs-1 fw-bold text-primary my-3" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>₹1,499<span className="fs-6" style={{ color: 'var(--text-light)' }}>/month</span></div>
                <ul className="list-unstyled text-start small my-4" style={{ color: 'var(--text-medium)' }}>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> <strong>All features of TouchX Basic</strong></li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Strategy creation & config tools</li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Historical backtesting environment</li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> User-initiated algo execution</li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Strategy performance analytics</li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Email Support Only</li>
                </ul>
              </div>
              <Link to="/signup" className="btn btn-teal w-100 py-2.5 mt-auto">Unlock Pro Flow</Link>
            </div>
          </div>

          {/* TouchX Elite Tier */}
          <div className="col-md-4">
            <div className="card-premium p-4 h-100 text-center d-flex flex-column justify-content-between" style={{ backgroundColor: 'var(--bg-white)', borderColor: 'var(--border)' }}>
              <div>
                <h4 className="fw-bold" style={{ color: 'var(--text-dark)' }}>TouchX Elite</h4>
                <div className="fs-1 fw-bold text-primary my-3" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>₹1,999<span className="fs-6" style={{ color: 'var(--text-light)' }}>/month</span></div>
                <ul className="list-unstyled text-start small my-4" style={{ color: 'var(--text-medium)' }}>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> <strong>All features of TouchX Pro</strong></li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Real-time exposure & margin monitoring</li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Position & portfolio risk dashboards</li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> User-defined risk limits and alerts</li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Automated risk control actions</li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Risk reporting & audit-friendly logs</li>
                  <li className="mb-2.5"><i className="fa-solid fa-circle-check text-primary me-2"></i> Email Support Only</li>
                </ul>
              </div>
              <Link to="/signup" className="btn btn-outline-teal w-100 py-2.5 mt-auto">Go Elite</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
