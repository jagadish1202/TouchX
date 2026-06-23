import React, { useState } from 'react';

export default function LandingContact({ theme = 'dark' }) {
  const isDark = theme === 'dark';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hoveredCard, setHoveredCard] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name || !email || !message) return;

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
      setName('');
      setEmail('');
      setMessage('');
    }, 1200);
  };

  return (
    <section id="contact" className="py-5 position-relative overflow-hidden" style={{
      backgroundColor: isDark ? '#07090e' : '#ffffff',
      borderBottom: isDark ? '1px solid rgba(255, 255, 255, 0.06)' : '1px solid rgba(0, 0, 0, 0.06)',
      transition: 'background-color 0.8s ease, border-color 0.8s ease'
    }}>
      {/* Decorative blurred backgrounds */}
      {isDark && (
        <div style={{
          position: 'absolute',
          width: '400px',
          height: '400px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(16, 124, 130, 0.1) 0%, rgba(59, 130, 246, 0.01) 70%)',
          bottom: '-10%',
          left: '10%',
          filter: 'blur(120px)',
          pointerEvents: 'none',
          zIndex: 1
        }}></div>
      )}

      <div className="container py-5 position-relative" style={{ zIndex: 5 }}>
        {/* Header */}
        <div className="text-center mb-5 mx-auto animate-fade-in-up" style={{ maxWidth: '700px' }}>
          <div className="inline-flex items-center px-3.5 py-2 rounded-full mb-3" style={{
            background: 'linear-gradient(135deg, rgba(16, 124, 130, 0.2) 0%, rgba(59, 130, 246, 0.2) 100%)',
            border: '1.5px solid rgba(16, 124, 130, 0.4)',
            borderRadius: '20px',
            display: 'inline-flex',
            color: '#90cee2',
            fontSize: '11px',
            letterSpacing: '1px',
            textTransform: 'uppercase',
            fontWeight: '600',
            fontFamily: 'monospace',
            boxShadow: '0 0 20px rgba(16, 124, 130, 0.2)'
          }}>
            Reach Out
          </div>
          <h2 className="fw-extrabold fs-1 mt-2 mb-3" style={{
            fontFamily: "'Space Grotesk', sans-serif",
            color: isDark ? '#ffffff' : '#0f172a',
            letterSpacing: '-0.5px'
          }}>
            Touch With Us
          </h2>
          <p className="lead" style={{
            color: isDark ? '#94a3b8' : '#475569',
            fontSize: '1.05rem',
            lineHeight: '1.6'
          }}>
            Have questions about TouchXTrade? Get in touch with our institutional trading coordinators.
          </p>
        </div>

        <div className="row g-5 align-items-stretch justify-content-center">
          {/* Left Column: Direct Info Card */}
          <div className="col-lg-5 animate-fade-in-up delay-200">
            <div 
              className="p-4.5 h-100 d-flex flex-column justify-content-between text-start"
              style={{
                backgroundColor: isDark ? 'rgba(10, 13, 24, 0.45)' : '#ffffff',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                border: isDark ? '1px solid rgba(255, 255, 255, 0.06)' : '1px solid rgba(0, 0, 0, 0.08)',
                borderRadius: '24px',
                boxShadow: '0 10px 30px rgba(0,0,0,0.05)',
                transition: 'all 0.4s ease',
                padding: '40px'
              }}
            >
              <div>
                <h3 className="fw-bold mb-4" style={{ 
                  fontFamily: "'Space Grotesk', sans-serif", 
                  color: isDark ? '#ffffff' : '#0f172a',
                  fontSize: '1.65rem'
                }}>
                  Direct Communication
                </h3>
                <p className="small mb-5" style={{ color: isDark ? '#94a3b8' : '#475569', fontSize: '14.5px', lineHeight: '1.7' }}>
                  Whether you are an individual derivatives trader, a quantitative analyst, or representing a proprietary trading desk, our team is ready to assist you.
                </p>

                {/* Email Info */}
                <div className="d-flex align-items-center gap-4 mb-4">
                  <div className="d-flex align-items-center justify-content-center rounded-circle" style={{
                    width: '56px',
                    height: '56px',
                    backgroundColor: 'rgba(16, 124, 130, 0.1)',
                    border: '1.5px solid rgba(16, 124, 130, 0.25)',
                    color: '#90cee2'
                  }}>
                    <i className="fa-solid fa-envelope fs-4"></i>
                  </div>
                  <div>
                    <div className="small fw-semibold" style={{ color: isDark ? '#94a3b8' : '#475569' }}>Direct Support Email</div>
                    <a href="mailto:support@touchxtrade.com" className="fw-bold text-decoration-none fs-5" style={{ color: '#90cee2' }}>
                      support@touchxtrade.com
                    </a>
                  </div>
                </div>

                {/* Response Rate */}
                <div className="d-flex align-items-center gap-4 mb-4">
                  <div className="d-flex align-items-center justify-content-center rounded-circle" style={{
                    width: '56px',
                    height: '56px',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    border: '1.5px solid rgba(59, 130, 246, 0.25)',
                    color: '#60a5fa'
                  }}>
                    <i className="fa-solid fa-circle-check fs-4"></i>
                  </div>
                  <div>
                    <div className="small fw-semibold" style={{ color: isDark ? '#94a3b8' : '#475569' }}>Typical Response Time</div>
                    <div className="fw-bold fs-5" style={{ color: isDark ? '#ffffff' : '#0f172a' }}>
                      Under 2 Hours
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-top" style={{ borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)' }}>
                <span className="badge px-3 py-2 rounded-pill" style={{
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  color: '#10b981',
                  border: '1px solid rgba(16, 185, 129, 0.2)',
                  fontSize: '11px',
                  fontWeight: '600'
                }}>
                  <span className="d-inline-block bg-success rounded-circle me-2 animate-pulse" style={{ width: '6px', height: '6px' }}></span>
                  Systems Operational
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Inquiry Form Card */}
          <div className="col-lg-6 animate-fade-in-up delay-400">
            <div 
              className="p-4.5 h-100 text-start"
              style={{
                backgroundColor: isDark ? 'rgba(10, 13, 24, 0.45)' : '#ffffff',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                border: isDark 
                  ? `1px solid ${hoveredCard ? 'rgba(16, 124, 130, 0.4)' : 'rgba(255, 255, 255, 0.06)'}`
                  : `1px solid ${hoveredCard ? 'rgba(16, 124, 130, 0.4)' : 'rgba(0, 0, 0, 0.08)'}`,
                borderRadius: '24px',
                boxShadow: hoveredCard 
                  ? '0 15px 35px rgba(16, 124, 130, 0.15)' 
                  : '0 10px 30px rgba(0,0,0,0.05)',
                transition: 'all 0.4s ease',
                padding: '40px'
              }}
              onMouseEnter={() => setHoveredCard(true)}
              onMouseLeave={() => setHoveredCard(false)}
            >
              {submitted ? (
                <div className="text-center py-5 h-100 d-flex flex-column align-items-center justify-content-center">
                  <div className="d-flex align-items-center justify-content-center rounded-circle mb-4" style={{
                    width: '72px',
                    height: '72px',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    border: '1.5px solid rgba(16, 185, 129, 0.25)',
                    color: '#10b981'
                  }}>
                    <i className="fa-solid fa-circle-check fs-2"></i>
                  </div>
                  <h4 className="fw-bold mb-2" style={{ fontFamily: "'Space Grotesk', sans-serif", color: isDark ? '#ffffff' : '#0f172a' }}>
                    Inquiry Sent Successfully!
                  </h4>
                  <p className="small mb-4" style={{ color: isDark ? '#94a3b8' : '#475569', maxWidth: '350px' }}>
                    Thank you for reaching out. A trading coordinator will contact you at your email address shortly.
                  </p>
                  <button 
                    onClick={() => setSubmitted(false)}
                    className="btn btn-teal px-4 fw-semibold"
                    style={{
                      borderRadius: '10px',
                      background: 'linear-gradient(135deg, #90cee2ff 0%, #117c82ff 100%)',
                      border: 'none',
                      color: '#fff'
                    }}
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="d-flex flex-column h-100 justify-content-between">
                  <div>
                    <h3 className="fw-bold mb-4" style={{ 
                      fontFamily: "'Space Grotesk', sans-serif", 
                      color: isDark ? '#ffffff' : '#0f172a',
                      fontSize: '1.65rem'
                    }}>
                      Send an Inquiry
                    </h3>

                    {/* Name Input */}
                    <div className="mb-3">
                      <label className="form-label small fw-semibold" style={{ color: isDark ? '#94a3b8' : '#475569' }} htmlFor="contact-name">
                        Full Name
                      </label>
                      <input 
                        type="text" 
                        className="form-control"
                        id="contact-name"
                        placeholder="Your name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        style={{
                          backgroundColor: isDark ? 'rgba(7, 9, 14, 0.6)' : '#ffffff',
                          border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.15)',
                          borderRadius: '10px',
                          color: isDark ? '#ffffff' : '#0f172a',
                          padding: '12px',
                          fontSize: '14px'
                        }}
                      />
                    </div>

                    {/* Email Input */}
                    <div className="mb-3 mt-3">
                      <label className="form-label small fw-semibold" style={{ color: isDark ? '#94a3b8' : '#475569' }} htmlFor="contact-email">
                        Email Address
                      </label>
                      <input 
                        type="email" 
                        className="form-control"
                        id="contact-email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        style={{
                          backgroundColor: isDark ? 'rgba(7, 9, 14, 0.6)' : '#ffffff',
                          border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.15)',
                          borderRadius: '10px',
                          color: isDark ? '#ffffff' : '#0f172a',
                          padding: '12px',
                          fontSize: '14px'
                        }}
                      />
                    </div>

                    {/* Message Input */}
                    <div className="mb-4 mt-3">
                      <label className="form-label small fw-semibold" style={{ color: isDark ? '#94a3b8' : '#475569' }} htmlFor="contact-message">
                        Your Message
                      </label>
                      <textarea 
                        className="form-control"
                        id="contact-message"
                        rows="4" 
                        placeholder="Briefly describe your trading operations or inquiries..."
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        required
                        style={{
                          backgroundColor: isDark ? 'rgba(7, 9, 14, 0.6)' : '#ffffff',
                          border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.15)',
                          borderRadius: '10px',
                          color: isDark ? '#ffffff' : '#0f172a',
                          padding: '12px',
                          fontSize: '14px',
                          resize: 'none'
                        }}
                      ></textarea>
                    </div>
                  </div>

                  <button 
                    type="submit" 
                    className="btn w-100 py-3 d-flex align-items-center justify-content-center gap-2 fw-semibold"
                    disabled={loading}
                    style={{
                      borderRadius: '12px',
                      background: 'linear-gradient(135deg, #90cee2ff 0%, #117c82ff 100%)',
                      border: 'none',
                      color: '#ffffff',
                      boxShadow: '0 4px 15px rgba(17, 124, 130, 0.3)'
                    }}
                  >
                    {loading && <span className="spinner-border spinner-border-sm" role="status"></span>}
                    <span>Send Message</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
