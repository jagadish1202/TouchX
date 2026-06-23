import React, { useState, useEffect } from 'react';
import { TrendingUp, User, LogOut, Menu, X, Code, Shield, CreditCard, LayoutDashboard } from 'lucide-react';

export default function Navbar({ currentPage, setCurrentPage, user, setUser }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('');

  useEffect(() => {
    if (currentPage !== 'landing') {
      setActiveSection('');
      return;
    }

    const timeoutId = setTimeout(() => {
      const sectionIds = ['features', 'simulator', 'pricing', 'testimonials'];
      const targets = sectionIds.map(id => document.getElementById(id)).filter(Boolean);
      if (targets.length === 0) return;

      const observerOptions = {
        root: null,
        rootMargin: '-30% 0px -30% 0px',
        threshold: 0.1
      };

      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      }, observerOptions);

      targets.forEach(target => observer.observe(target));

      return () => {
        observer.disconnect();
      };
    }, 100);

    return () => clearTimeout(timeoutId);
  }, [currentPage]);

  const handleNav = (page) => {
    setCurrentPage(page);
    setMobileMenuOpen(false);
  };

  const handleLogout = () => {
    setUser(null);
    setCurrentPage('landing');
    setMobileMenuOpen(false);
  };

  const isDashboard = ['home', 'strategies', 'payments', 'profile'].includes(currentPage);

  return (
    <nav className="glass-panel" style={{
      position: 'sticky',
      top: '16px',
      margin: '0 16px',
      zIndex: 100,
      borderRadius: '12px',
      padding: '8px 24px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: 'var(--bg-card)',
      backdropFilter: 'blur(12px)',
      border: '1px solid var(--border-color)'
    }}>
      {/* Brand Logo */}
      <div
        onClick={() => handleNav(user ? 'home' : 'landing')}
        style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
      >

        <span style={{
          fontSize: '1.25rem',
          fontWeight: 800,
          background: 'linear-gradient(to right, var(--text-primary), var(--text-secondary))',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          fontFamily: 'var(--font-sans)',
          letterSpacing: '-0.03em'
        }}>
          Algo Touch
        </span>
      </div>

      {/* Desktop Menu */}
      <div style={{ display: 'none', gap: '24px', alignItems: 'center' }} className="desktop-flex">
        {!isDashboard ? (
          <>
            <a href="#features" onClick={() => handleNav('landing')} className={`nav-link-item ${activeSection === 'features' ? 'active' : ''}`}>Features</a>
            <a href="#simulator" onClick={() => handleNav('landing')} className={`nav-link-item ${activeSection === 'simulator' ? 'active' : ''}`}>Backtester</a>
            <a href="#pricing" onClick={() => handleNav('landing')} className={`nav-link-item ${activeSection === 'pricing' ? 'active' : ''}`}>Pricing</a>
            <a href="#testimonials" onClick={() => handleNav('landing')} className={`nav-link-item ${activeSection === 'testimonials' ? 'active' : ''}`}>Reviews</a>
          </>
        ) : (
          <>
            <button
              onClick={() => handleNav('home')}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: currentPage === 'home' ? 'var(--secondary)' : 'var(--text-secondary)',
                fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.95rem'
              }}
            >
              <LayoutDashboard size={16} /> Dashboard
            </button>
            <button
              onClick={() => handleNav('strategies')}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: currentPage === 'strategies' ? 'var(--secondary)' : 'var(--text-secondary)',
                fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.95rem'
              }}
            >
              <Code size={16} /> Strategies
            </button>
            <button
              onClick={() => handleNav('payments')}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: currentPage === 'payments' ? 'var(--secondary)' : 'var(--text-secondary)',
                fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.95rem'
              }}
            >
              <CreditCard size={16} /> Wallet
            </button>
            <button
              onClick={() => handleNav('profile')}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: currentPage === 'profile' ? 'var(--secondary)' : 'var(--text-secondary)',
                fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.95rem'
              }}
            >
              <User size={16} /> API Settings
            </button>
          </>
        )}
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'none', gap: '12px', alignItems: 'center' }} className="desktop-flex">
        {user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--success)', display: 'inline-block' }}></span>
              {user.email.split('@')[0]}
            </span>
            {isDashboard && (
              <button onClick={() => handleNav('landing')} className="btn btn-secondary btn-sm">
                Landing Page
              </button>
            )}
            {!isDashboard && (
              <button onClick={() => handleNav('home')} className="btn btn-primary btn-sm">
                Dashboard
              </button>
            )}
            <button onClick={handleLogout} className="btn btn-outline btn-sm" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <LogOut size={14} /> Log Out
            </button>
          </div>
        ) : (
          <>
            <button onClick={() => handleNav('login')} className="btn btn-secondary btn-sm" style={{ padding: '8px 16px' }}>
              Sign In
            </button>
            <button onClick={() => handleNav('signup')} className="btn btn-primary btn-sm" style={{ padding: '8px 18px' }}>
              Get Started
            </button>
          </>
        )}
      </div>

      {/* Mobile Menu Toggle */}
      <div className="mobile-toggle" style={{ display: 'flex' }} onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
        <button style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer' }}>
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileMenuOpen && (
        <div className="glass-panel" style={{
          position: 'absolute',
          top: '60px',
          left: 0,
          right: 0,
          backgroundColor: 'var(--bg-main)',
          borderRadius: '12px',
          border: '1px solid var(--border-color)',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          zIndex: 99
        }}>
          {!isDashboard ? (
            <>
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className={`nav-link-item-mobile ${activeSection === 'features' ? 'active' : ''}`}>Features</a>
              <a href="#simulator" onClick={() => setMobileMenuOpen(false)} className={`nav-link-item-mobile ${activeSection === 'simulator' ? 'active' : ''}`}>Backtester</a>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)} className={`nav-link-item-mobile ${activeSection === 'pricing' ? 'active' : ''}`}>Pricing</a>
              <a href="#testimonials" onClick={() => setMobileMenuOpen(false)} className={`nav-link-item-mobile ${activeSection === 'testimonials' ? 'active' : ''}`}>Reviews</a>
            </>
          ) : (
            <>
              <button onClick={() => handleNav('home')} style={{ background: 'none', border: 'none', textAlign: 'left', color: currentPage === 'home' ? 'var(--secondary)' : 'var(--text-secondary)', padding: '4px 0', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <LayoutDashboard size={16} /> Dashboard
              </button>
              <button onClick={() => handleNav('strategies')} style={{ background: 'none', border: 'none', textAlign: 'left', color: currentPage === 'strategies' ? 'var(--secondary)' : 'var(--text-secondary)', padding: '4px 0', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Code size={16} /> Strategies
              </button>
              <button onClick={() => handleNav('payments')} style={{ background: 'none', border: 'none', textAlign: 'left', color: currentPage === 'payments' ? 'var(--secondary)' : 'var(--text-secondary)', padding: '4px 0', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CreditCard size={16} /> Wallet
              </button>
              <button onClick={() => handleNav('profile')} style={{ background: 'none', border: 'none', textAlign: 'left', color: currentPage === 'profile' ? 'var(--secondary)' : 'var(--text-secondary)', padding: '4px 0', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <User size={16} /> API Settings
              </button>
            </>
          )}

          <hr style={{ border: '0', borderTop: '1px solid var(--border-color)', margin: '8px 0' }} />

          {user ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--success)', display: 'inline-block' }}></span>
                {user.email}
              </span>
              {isDashboard && (
                <button onClick={() => handleNav('landing')} className="btn btn-secondary btn-sm" style={{ width: '100%' }}>
                  Landing Page
                </button>
              )}
              {!isDashboard && (
                <button onClick={() => handleNav('home')} className="btn btn-primary btn-sm" style={{ width: '100%' }}>
                  Dashboard
                </button>
              )}
              <button onClick={handleLogout} className="btn btn-outline btn-sm" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                <LogOut size={14} /> Log Out
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button onClick={() => handleNav('login')} className="btn btn-secondary" style={{ width: '100%' }}>
                Sign In
              </button>
              <button onClick={() => handleNav('signup')} className="btn btn-primary" style={{ width: '100%' }}>
                Get Started
              </button>
            </div>
          )}
        </div>
      )}

      {/* Embedded CSS for Navbar media queries */}
      <style>{`
        @media (min-width: 768px) {
          .desktop-flex {
            display: flex !important;
          }
          .mobile-toggle {
            display: none !important;
          }
        }
      `}</style>
    </nav>
  );
}
