import React from 'react';

export default function LandingFooter() {
  return (
    <footer className="py-4 border-top" style={{ backgroundColor: 'var(--bg-white)', borderColor: 'var(--border)', transition: 'background-color 0.8s ease, border-color 0.8s ease' }}>
      <div className="container text-center small" style={{ color: 'var(--text-medium)' }}>
        <p className="mb-1">&copy; {new Date().getFullYear()} TouchX. All rights reserved.</p>
        <p style={{ fontSize: '11px', maxWidth: '800px', margin: '0 auto', color: 'var(--text-light)' }}>
          Disclaimer: Trading carries substantial capital risks. API integration issues, system latency, or external connection outages may impact executions. Please trade responsibly.
        </p>
      </div>
    </footer>
  );
}
