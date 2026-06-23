import React, { useState } from 'react';

export default function TouchForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [userRole, setUserRole] = useState('Retail Trader');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setError('Please fill in all required fields.');
      return;
    }
    setError('');
    setLoading(true);

    // Simulate API request response
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    }, 1500);
  };

  return (
    <div 
      className="p-4 p-md-5 h-100"
      style={{
        backgroundColor: 'rgba(10, 13, 24, 0.45)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '24px',
        boxShadow: '0 15px 35px rgba(0, 0, 0, 0.2)',
        transition: 'transform 0.3s ease, border-color 0.3s ease'
      }}
    >
      <h3 className="fw-bold mb-3 text-white" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
        Send Us a Message
      </h3>
      <p className="small mb-4" style={{ color: '#94a3b8' }}>
        Fill out the details below and a coordinator will get back to you shortly.
      </p>

      {submitted ? (
        <div className="text-center py-5 animate-fade-in">
          <div className="d-inline-flex align-items-center justify-content-center rounded-circle mb-4" style={{
            width: '80px',
            height: '80px',
            backgroundColor: 'rgba(16, 124, 130, 0.15)',
            border: '2px solid #00bfa5',
            color: '#00bfa5'
          }}>
            <i className="fa-solid fa-paper-plane fs-2"></i>
          </div>
          <h4 className="fw-bold text-white mb-2">Message Sent!</h4>
          <p className="small px-3" style={{ color: '#94a3b8' }}>
            Thank you for reaching out to TouchX. A support representative or trading coordinator will contact you at your email address within the next 2 hours.
          </p>
          <button 
            onClick={() => setSubmitted(false)}
            className="btn btn-outline-teal btn-sm mt-3 px-4"
            style={{ borderRadius: '8px' }}
          >
            Send Another Message
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          {error && (
            <div className="alert alert-danger d-flex align-items-center py-2 px-3 mb-4 rounded-3 border-0 small" style={{ backgroundColor: 'rgba(239, 83, 80, 0.15)', color: '#ef5350' }}>
              <i className="fa-solid fa-circle-exclamation me-2"></i>
              {error}
            </div>
          )}

          <div className="row g-3">
            <div className="col-md-6">
              <div className="form-group mb-3">
                <label className="form-label small fw-semibold text-muted mb-1" htmlFor="touch-name">
                  Full Name <span style={{ color: '#ef5350' }}>*</span>
                </label>
                <input
                  type="text"
                  id="touch-name"
                  className="form-control text-white bg-transparent py-2.5 px-3"
                  style={{
                    border: '1.5px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: '10px',
                    outline: 'none',
                    fontSize: '14.5px',
                    transition: 'all 0.3s ease'
                  }}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter name"
                  required
                />
              </div>
            </div>

            <div className="col-md-6">
              <div className="form-group mb-3">
                <label className="form-label small fw-semibold text-muted mb-1" htmlFor="touch-email">
                  Email Address <span style={{ color: '#ef5350' }}>*</span>
                </label>
                <input
                  type="email"
                  id="touch-email"
                  className="form-control text-white bg-transparent py-2.5 px-3"
                  style={{
                    border: '1.5px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: '10px',
                    outline: 'none',
                    fontSize: '14.5px',
                    transition: 'all 0.3s ease'
                  }}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </div>
            </div>

            <div className="col-md-6">
              <div className="form-group mb-3">
                <label className="form-label small fw-semibold text-muted mb-1" htmlFor="touch-role">
                  I am a...
                </label>
                <select
                  id="touch-role"
                  className="form-select text-white bg-transparent py-2.5 px-3"
                  style={{
                    border: '1.5px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: '10px',
                    outline: 'none',
                    fontSize: '14.5px',
                    transition: 'all 0.3s ease',
                    colorScheme: 'dark'
                  }}
                  value={userRole}
                  onChange={(e) => setUserRole(e.target.value)}
                >
                  <option value="Retail Trader" className="bg-dark text-white">Retail Trader</option>
                  <option value="Quantitative Analyst" className="bg-dark text-white">Quantitative Analyst</option>
                  <option value="Proprietary Desk" className="bg-dark text-white">Proprietary Trading Desk</option>
                  <option value="Broker Partner" className="bg-dark text-white">Broker / Partner</option>
                  <option value="Developer" className="bg-dark text-white">Developer / API Consumer</option>
                </select>
              </div>
            </div>

            <div className="col-md-6">
              <div className="form-group mb-3">
                <label className="form-label small fw-semibold text-muted mb-1" htmlFor="touch-subject">
                  Subject
                </label>
                <input
                  type="text"
                  id="touch-subject"
                  className="form-control text-white bg-transparent py-2.5 px-3"
                  style={{
                    border: '1.5px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: '10px',
                    outline: 'none',
                    fontSize: '14.5px',
                    transition: 'all 0.3s ease'
                  }}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Account Creation, Subscription Billing"
                />
              </div>
            </div>

            <div className="col-12">
              <div className="form-group mb-4">
                <label className="form-label small fw-semibold text-muted mb-1" htmlFor="touch-message">
                  Message <span style={{ color: '#ef5350' }}>*</span>
                </label>
                <textarea
                  id="touch-message"
                  rows="5"
                  className="form-control text-white bg-transparent py-2.5 px-3"
                  style={{
                    border: '1.5px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: '10px',
                    outline: 'none',
                    fontSize: '14.5px',
                    transition: 'all 0.3s ease',
                    resize: 'none'
                  }}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write your message here..."
                  required
                ></textarea>
              </div>
            </div>

            <div className="col-12">
              <button
                type="submit"
                disabled={loading}
                className="btn btn-teal w-100 py-2.5 text-center d-flex align-items-center justify-content-center gap-2"
                style={{
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #90cee2ff 0%, #117c82ff 100%)',
                  border: 'none',
                  fontSize: '15px',
                  fontWeight: '600',
                  letterSpacing: '0.5px'
                }}
              >
                {loading ? (
                  <>
                    <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                    Transmitting Message...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-paper-plane"></i>
                    Send Message
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
