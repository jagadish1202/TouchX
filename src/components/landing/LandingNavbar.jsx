import React from 'react';
import { Link } from 'react-router-dom';
import TouchXLogo from '../common/TouchXLogo';

export default function LandingNavbar({ theme, onToggleTheme }) {
  return (
    <nav className="navbar navbar-expand-lg py-3 px-4 sticky-top border-bottom" style={{ backgroundColor: 'var(--bg-white)', borderColor: 'var(--border)', transition: 'background-color 0.8s ease, border-color 0.8s ease' }}>
      <div className="container">
        <Link className="navbar-brand d-flex align-items-center" to="/">
          <TouchXLogo />
        </Link>
        <div className="d-flex align-items-center gap-2">
          <button 
            onClick={onToggleTheme} 
            className="btn btn-outline-teal px-0 btn-sm d-flex align-items-center justify-content-center"
            style={{ borderRadius: '10px', width: '38px', height: '38px', transition: 'all 0.2s ease' }}
            title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          >
            <i className={`fa-solid ${theme === 'light' ? 'fa-moon' : 'fa-sun'}`}></i>
          </button>
          <Link to="/login" className="btn btn-outline-teal px-4 btn-sm">Login</Link>
          <Link to="/signup" className="btn btn-teal px-4 btn-sm">Get Started</Link>
        </div>
      </div>
    </nav>
  );
}
