import React from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import TouchXLogo from './TouchXLogo';

export default function Navbar({ toggleSidebar }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [theme, setTheme] = React.useState(() => {
    const isManuallySet = localStorage.getItem('touchx_theme_manually_set') === 'true';
    return isManuallySet ? (localStorage.getItem('touchx_global_theme') || 'light') : 'light';
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  React.useEffect(() => {
    if (theme === 'dark') {
      document.body.classList.add('theme-dark');
      document.body.classList.remove('theme-light');
    } else {
      document.body.classList.add('theme-light');
      document.body.classList.remove('theme-dark');
    }
    localStorage.setItem('touchx_global_theme', theme);
  }, [theme]);

  const toggleGlobalTheme = () => {
    localStorage.setItem('touchx_theme_manually_set', 'true');
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const getNavLinkStyle = (isActive) => {
    if (!isActive) {
      return {
        backgroundColor: 'transparent',
        color: 'var(--text-medium)',
        borderRadius: '9999px',
        transition: 'all 0.2s ease',
        paddingLeft: '1.25rem',
        paddingRight: '1.25rem',
        fontSize: '1rem'
      };
    }

    if (theme === 'light') {
      return {
        backgroundColor: '#047f8dff',
        color: '#ffffff',
        borderRadius: '9999px',
        transition: 'all 0.2s ease',
        paddingLeft: '1.25rem',
        paddingRight: '1.25rem',
        fontSize: '1rem',
        fontWeight: '600',
        boxShadow: '0 4px 12px rgba(15, 23, 42, 0.12)'
      };
    } else {
      return {
        backgroundColor: 'rgba(0, 180, 180, 0.12)',
        color: 'var(--primary)',
        borderRadius: '9999px',
        transition: 'all 0.2s ease',
        paddingLeft: '1.25rem',
        paddingRight: '1.25rem',
        fontSize: '1rem',
        fontWeight: '600',
        border: '1px solid rgba(0, 180, 180, 0.2)'
      };
    }
  };

  return (
    <nav
      className="navbar navbar-expand-lg navbar-light py-2 px-4 sticky-top mb-2"
      style={{
        backgroundColor: 'var(--bg-white)',
        borderBottom: '1px solid var(--border)',
        boxShadow: '0 2px 4px rgba(0, 0, 0, 0.02)'
      }}
    >
      <div className="container-fluid">
        {/* Mobile Toggle Drawer Hamburger */}
        <button
          className="btn btn-outline-secondary d-lg-none me-3"
          type="button"
          onClick={() => setIsMobileMenuOpen(true)}
          aria-label="Toggle navigation"
          style={{ borderColor: 'var(--border)', color: 'var(--text-medium)' }}
        >
          <i className="fa-solid fa-bars"></i>
        </button>

        {/* Brand Logo with Custom TouchX Logo Component */}
        <Link className="navbar-brand d-flex align-items-center me-4" to="/dashboard" style={{ textDecoration: 'none' }}>
          <TouchXLogo height="46px" />
        </Link>

        {/* Center Menu Links (Dashboard, Reflex, Smart Plans, Support) */}
        <div className="collapse navbar-collapse justify-content-center d-none d-lg-flex" id="navbarNav">
          <div className="d-flex align-items-center gap-3">
            <NavLink
              to="/dashboard"
              className="nav-link px-3 py-2 fw-semibold"
              style={({ isActive }) => getNavLinkStyle(isActive)}
            >
              Dashboard
            </NavLink>

            <NavLink
              to="/reflex"
              className="nav-link px-3 py-2 fw-semibold"
              style={({ isActive }) => getNavLinkStyle(isActive)}
            >
              Reflex
            </NavLink>

            <NavLink
              to="/subscription"
              className="nav-link px-3 py-2 fw-semibold"
              style={({ isActive }) => getNavLinkStyle(isActive)}
            >
              Smart Plans
            </NavLink>

            <NavLink
              to="/support"
              className="nav-link px-3 py-2 fw-semibold"
              style={({ isActive }) => getNavLinkStyle(isActive)}
            >
              Support
            </NavLink>
          </div>
        </div>

        {/* Right Elements: Dark Mode Crescent Moon & Circular NJ Letter Badge */}
        <div className="d-flex align-items-center gap-4">
          {/* Dark Mode Icon (hidden on light-only internal pages) */}
          {!['/dashboard', '/reflex', '/subscription', '/support', '/settings'].includes(location.pathname) && (
            <button
              className="btn p-0 border-0"
              onClick={toggleGlobalTheme}
              aria-label="Toggle Dark Mode"
              style={{ color: theme === 'dark' ? 'var(--primary)' : 'var(--text-dark)', fontSize: '16px' }}
            >
              <i className={theme === 'dark' ? 'bi bi-sun text-warning' : 'fa-solid fa-moon'}></i>
            </button>
          )}

          {/* Circle Profile Badge */}
          {user ? (
            <div className="dropdown">
              <button
                className="btn p-0 border-0 rounded-circle d-flex align-items-center justify-content-center fw-bold text-white"
                type="button"
                id="userProfileDropdown"
                data-bs-toggle="dropdown"
                aria-expanded="false"
                style={{
                  width: '40px',
                  height: '40px',
                  backgroundColor: 'var(--primary)',
                  border: '1px solid var(--border)',
                  fontSize: '0.95rem'
                }}
              >
                {user.fullName ? user.fullName.split(' ').map(n => n[0]).join('').toUpperCase() : 'NJ'}
              </button>
              <ul
                className="dropdown-menu dropdown-menu-end border-0 shadow mt-2 p-2"
                aria-labelledby="userProfileDropdown"
                style={{
                  borderRadius: '10px',
                  minWidth: '220px',
                  backgroundColor: 'var(--bg-white)',
                  border: '1px solid var(--border)'
                }}
              >
                <li className="px-3 py-2 border-bottom mb-2" style={{ borderColor: 'var(--border) !important' }}>
                  <div className="fw-bold" style={{ fontSize: '15px', color: 'var(--text-dark)' }}>{user.fullName || 'John Doe'}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-light)' }}>{user.email}</div>
                </li>
                <li>
                  <Link
                    className="dropdown-item py-2 d-flex align-items-center gap-2 rounded fw-semibold"
                    to="/settings"
                    style={{ fontSize: '14px', color: 'var(--text-dark)' }}
                  >
                    <i className="fa-solid fa-user-gear"></i>Settings
                  </Link>
                </li>
                <li>
                  <Link
                    className="dropdown-item py-2 d-flex align-items-center gap-2 rounded fw-semibold"
                    to="/invoices"
                    style={{ fontSize: '14px', color: 'var(--text-dark)' }}
                  >
                    <i className="fa-solid fa-file-invoice"></i>Invoices
                  </Link>
                </li>
                <li>
                  <Link
                    className="dropdown-item py-2 d-flex align-items-center gap-2 rounded fw-semibold"
                    to="/auto-trade-history"
                    style={{ fontSize: '14px', color: 'var(--text-dark)' }}
                  >
                    <i className="fa-solid fa-clock-rotate-left"></i>Trade History
                  </Link>
                </li>
                <li>
                  <button
                    className="dropdown-item py-2 d-flex align-items-center gap-2 rounded fw-semibold"
                    onClick={handleLogout}
                    style={{ fontSize: '14px', color: '#EF5350' }}
                  >
                    <i className="fa-solid fa-right-from-bracket"></i>Logout
                  </button>
                </li>
              </ul>
            </div>
          ) : (
            <div className="d-flex gap-2">
              <Link to="/login" className="btn btn-outline-teal px-3 fw-semibold" style={{ fontSize: '14px' }}>Login</Link>
              <Link to="/signup" className="btn btn-teal px-3 fw-semibold" style={{ fontSize: '14px' }}>Sign Up</Link>
            </div>
          )}
        </div>
      </div>

      {/* Full-Screen Frosted Glass Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex flex-column p-4 justify-content-between animate__animated animate__fadeIn"
          style={{
            zIndex: 9999,
            backgroundColor: theme === 'dark' ? 'rgba(11, 15, 15, 0.95)' : 'rgba(255, 255, 255, 0.97)',
            backdropFilter: 'blur(20px)',
            transition: 'all 0.3s ease',
            fontFamily: 'Space Grotesk, sans-serif'
          }}
        >
          {/* Top Bar with Brand Logo and Close Button */}
          <div className="d-flex align-items-center justify-content-between w-100">
            <TouchXLogo />
            <button
              className="btn btn-outline-secondary rounded-circle d-flex align-items-center justify-content-center p-2"
              onClick={() => setIsMobileMenuOpen(false)}
              style={{ width: '40px', height: '40px', border: '1px solid var(--border)', color: 'var(--text-medium)' }}
            >
              <i className="fa-solid fa-xmark fs-5"></i>
            </button>
          </div>

          {/* Centered Navigation Links with Large Fonts */}
          <div className="d-flex flex-column gap-4 align-items-center justify-content-center my-auto">
            <NavLink
              to="/dashboard"
              className="nav-link px-4 py-2 fw-bold text-center"
              onClick={() => setIsMobileMenuOpen(false)}
              style={({ isActive }) => ({
                color: isActive ? 'var(--primary)' : 'var(--text-dark)',
                fontSize: '2rem',
                letterSpacing: '-0.5px',
                transition: 'all 0.2s ease',
                textDecoration: isActive ? 'underline' : 'none',
                textUnderlineOffset: '8px'
              })}
            >
              Dashboard
            </NavLink>

            <NavLink
              to="/reflex"
              className="nav-link px-4 py-2 fw-bold text-center"
              onClick={() => setIsMobileMenuOpen(false)}
              style={({ isActive }) => ({
                color: isActive ? 'var(--primary)' : 'var(--text-dark)',
                fontSize: '2rem',
                letterSpacing: '-0.5px',
                transition: 'all 0.2s ease',
                textDecoration: isActive ? 'underline' : 'none',
                textUnderlineOffset: '8px'
              })}
            >
              Reflex
            </NavLink>

            <NavLink
              to="/subscription"
              className="nav-link px-4 py-2 fw-bold text-center"
              onClick={() => setIsMobileMenuOpen(false)}
              style={({ isActive }) => ({
                color: isActive ? 'var(--primary)' : 'var(--text-dark)',
                fontSize: '2rem',
                letterSpacing: '-0.5px',
                transition: 'all 0.2s ease',
                textDecoration: isActive ? 'underline' : 'none',
                textUnderlineOffset: '8px'
              })}
            >
              Smart Plans
            </NavLink>

            <NavLink
              to="/support"
              className="nav-link px-4 py-2 fw-bold text-center"
              onClick={() => setIsMobileMenuOpen(false)}
              style={({ isActive }) => ({
                color: isActive ? 'var(--primary)' : 'var(--text-dark)',
                fontSize: '2rem',
                letterSpacing: '-0.5px',
                transition: 'all 0.2s ease',
                textDecoration: isActive ? 'underline' : 'none',
                textUnderlineOffset: '8px'
              })}
            >
              Support
            </NavLink>
          </div>

          {/* Bottom Profile Details and Switcher */}
          {user && (
            <div
              className="w-100 p-3 d-flex flex-column align-items-center gap-3 border-top"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="d-flex align-items-center gap-3 justify-content-center">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white fs-5"
                  style={{ width: '48px', height: '48px', backgroundColor: 'var(--primary)' }}
                >
                  {user.fullName ? user.fullName[0].toUpperCase() : 'N'}
                </div>
                <div className="text-center text-sm-start">
                  <div className="fw-bold text-dark fs-6">{user.fullName || 'User'}</div>
                  <div className="text-secondary small">{user.email}</div>
                </div>
              </div>
              <button
                className="btn btn-outline-danger px-5 py-2.5 fw-bold"
                onClick={handleLogout}
                style={{ borderRadius: '12px', fontSize: '0.95rem' }}
              >
                <i className="fa-solid fa-right-from-bracket me-2"></i>
                Sign Out
              </button>
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
