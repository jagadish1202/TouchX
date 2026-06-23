import React from 'react';
import { Link } from 'react-router-dom';
import TouchXLogo from '../common/TouchXLogo';

export default function LandingNavbar({ theme }) {
  const handleNavClick = (e, href) => {
    if (href.startsWith('/#') && window.location.pathname === '/') {
      e.preventDefault();
      const targetId = href.replace('/#', '');
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
        window.history.pushState(null, '', href);
      }
    }
  };

  return (
    <nav className="navbar navbar-expand-lg py-2 px-4 sticky-top" style={{ 
      backgroundColor: 'rgba(7, 9, 14, 0.45)', 
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
      borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
      transition: 'all 0.5s ease',
      zIndex: 1050
    }}>
      <div className="container-fluid">
        <Link className="navbar-brand d-flex align-items-center" to="/" style={{ textDecoration: 'none' }}>
          <TouchXLogo height="36px" showIcon={false} text="TouchXTrade" />
        </Link>

        <button 
          className="navbar-toggler border-0" 
          type="button" 
          data-bs-toggle="collapse" 
          data-bs-target="#navbarNav" 
          aria-controls="navbarNav" 
          aria-expanded="false" 
          aria-label="Toggle navigation"
          style={{ filter: 'invert(1)' }}
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        <div className="collapse navbar-collapse justify-content-center" id="navbarNav">
          <ul className="navbar-nav gap-4 my-3 my-lg-0">
            {[
              { label: 'About us', href: '/about', isSpa: true },
              { label: 'Products', href: '/products', isSpa: true },
              { label: 'Pricing', href: '/#pricing' },
              { label: 'Touch With us', href: '/contact', isSpa: true }
            ].map((item) => (
              <li className="nav-item" key={item.label}>
                {item.isSpa ? (
                  <Link 
                    className="nav-link px-1 py-0 d-inline-block" 
                    to={item.href}
                    style={{
                      color: '#94a3b8',
                      fontFamily: 'Space Grotesk, sans-serif',
                      fontSize: '14.5px',
                      fontWeight: '500',
                      transition: 'color 0.2s ease',
                      cursor: 'pointer'
                    }}
                    onMouseOver={(e) => e.target.style.color = '#ffffff'}
                    onMouseOut={(e) => e.target.style.color = '#94a3b8'}
                  >
                    {item.label}
                  </Link>
                ) : (
                  <a 
                    className="nav-link px-1 py-0 d-inline-block" 
                    href={item.href}
                    onClick={(e) => handleNavClick(e, item.href)}
                    style={{
                      color: '#94a3b8',
                      fontFamily: 'Space Grotesk, sans-serif',
                      fontSize: '14.5px',
                      fontWeight: '500',
                      transition: 'color 0.2s ease',
                      cursor: 'pointer'
                    }}
                    onMouseOver={(e) => e.target.style.color = '#ffffff'}
                    onMouseOut={(e) => e.target.style.color = '#94a3b8'}
                  >
                    {item.label}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="d-flex align-items-center gap-3">
          <Link to="/login" className="btn btn-outline-teal px-4 btn-sm" style={{ borderRadius: '8px' }}>Log in</Link>
          <Link to="/signup" className="btn btn-teal px-4 btn-sm" style={{ 
            borderRadius: '8px', 
            background: 'linear-gradient(135deg, #90cee2ff 0%, #117c82ff 100%)',
            border: 'none',
            color: '#fff',
            fontWeight: '600'
          }}>Get Started</Link>
        </div>
      </div>
    </nav>
  );
}
