import React, { useState } from 'react';

export default function ContactSupport() {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!subject || !message) return;

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
      setSubject('');
      setMessage('');
    }, 1200);
  };

  return (
    <div 
      className="card border-0 p-4 h-100" 
      style={{ 
        backgroundColor: 'var(--bg-white)', 
        borderRadius: '16px',
        boxShadow: '0 4px 15px rgba(0,0,0,0.02)',
        border: '1px solid var(--border)'
      }}
    >
      <h4 className="fw-bold mb-3 text-dark" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
        Contact TouchX Help Desk
      </h4>
      <p className="text-secondary small mb-4">
        Can't find the answers in our resource deck? Open a priority assistance ticket below.
      </p>

      {submitted ? (
        <div className="text-center py-4 px-3 bg-light rounded-4" style={{ border: '1px dashed var(--border)' }}>
          <i className="fa-solid fa-circle-check fs-2 text-success mb-2"></i>
          <h5 className="fw-bold text-dark mb-1">Ticket Raised Successfully!</h5>
          <p className="text-secondary small mb-3">Our institutional trading coordinators will respond via email shortly.</p>
          <button 
            onClick={() => setSubmitted(false)}
            className="btn btn-teal btn-sm fw-semibold"
            style={{ borderRadius: '8px' }}
          >
            Submit Another Ticket
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label small fw-semibold text-medium" htmlFor="subject-input">Subject</label>
            <input 
              type="text" 
              className="form-control"
              id="subject-input"
              placeholder="e.g. Daily Token generation error"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              style={{ fontSize: '0.875rem' }}
            />
          </div>
          <div className="mb-4">
            <label className="form-label small fw-semibold text-medium" htmlFor="message-textarea">Description</label>
            <textarea 
              className="form-control"
              id="message-textarea"
              rows="4" 
              placeholder="Provide a summary of the technical challenge you're encountering..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              style={{ fontSize: '0.875rem' }}
            ></textarea>
          </div>

          <button 
            type="submit" 
            className="btn btn-teal w-100 py-2.5 d-flex align-items-center justify-content-center gap-2 fw-semibold"
            disabled={loading}
            style={{ borderRadius: '10px', color: '#ffffff' }}
          >
            {loading && <span className="spinner-border spinner-border-sm" role="status"></span>}
            <span>Open Assistance Ticket</span>
          </button>
        </form>
      )}

      <div className="mt-4 pt-3 border-top d-flex align-items-center gap-3">
        <div className="p-2.5 bg-light rounded-circle text-teal" style={{ color: 'var(--primary)' }}>
          <i className="fa-solid fa-envelope fs-5"></i>
        </div>
        <div>
          <div className="small fw-semibold text-dark">Direct Support Email</div>
          <div className="text-muted small">support@touchxtrade.com</div>
        </div>
      </div>
    </div>
  );
}
