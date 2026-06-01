import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function Sidebar({ isOpen, closeSidebar }) {
  const { brokers, subscription } = useAuth();
  const navigate = useNavigate();
  
  const activeBrokersCount = brokers.filter(b => b.status === 'active').length;
  const validTokensCount = brokers.filter(b => b.tokenGeneratedAt).length;

  return (
    <div className={`sidebar-premium ${isOpen ? 'active' : ''}`}>
      <div className="d-flex justify-content-between align-items-center mb-4 d-lg-none">
        <span className="fs-5 fw-bold text-white">Menu</span>
        <button className="btn btn-sm btn-outline-teal" onClick={closeSidebar}>
          <i className="fa-solid fa-xmark"></i>
        </button>
      </div>

      <div className="mb-4 d-none d-lg-block">
        <div className="p-3 bg-dark rounded border border-secondary text-center">
          <i className="fa-solid fa-wallet text-primary fs-3 mb-2"></i>
          <div className="small text-muted">Unified Live Balance</div>
          <div className="fs-5 fw-bold text-success">₹14,892.40</div>
        </div>
      </div>

      <nav className="nav flex-column">
        <NavLink 
          to="/dashboard" 
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={closeSidebar}
        >
          <i className="fa-solid fa-gauge"></i>Dashboard
        </NavLink>

        <span 
          style={{ cursor: subscription?.active ? 'pointer' : 'not-allowed' }}
          className={`nav-link ${!subscription?.active ? 'disabled opacity-50' : ''}`}
          onClick={() => {
            if (!subscription?.active) return;
            closeSidebar();
            const url = window.location.origin + '/terminal';
            const newWin = window.open(url, '_blank', 'popup=yes,width=1600,height=900,resizable=yes,scrollbars=yes');
            if (!newWin || newWin.closed || typeof newWin.closed === 'undefined') {
              // Popup blocked fallback
              navigate('/terminal');
            } else {
              newWin.focus();
            }
          }}
        >
          <i className="fa-solid fa-terminal"></i>Trading Terminal
        </span>

        <NavLink 
          to="/brokers" 
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={closeSidebar}
        >
          <i className="fa-solid fa-building-columns"></i>Brokers
          {brokers.length > 0 && (
            <span className="badge bg-secondary float-end mt-1 rounded-pill">{brokers.length}</span>
          )}
        </NavLink>

        <NavLink 
          to="/favorites" 
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={closeSidebar}
        >
          <i className="fa-solid fa-star"></i>Watchlist & Favs
        </NavLink>

        <NavLink 
          to="/subscription" 
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={closeSidebar}
        >
          <i className="fa-solid fa-credit-card"></i>Subscription Plans
        </NavLink>
      </nav>

      <div className="position-absolute bottom-0 start-0 w-100 p-3 text-center border-top border-secondary bg-dark-slate d-none d-lg-block">
        <div className="small text-muted mb-1">Broker Authentication</div>
        <div className="d-flex justify-content-center gap-2">
          <span className="badge bg-dark border border-secondary" title="Active Brokers">
            <i className="fa-solid fa-plug text-primary me-1"></i>{activeBrokersCount}
          </span>
          <span className="badge bg-dark border border-secondary" title="Authenticated Sessions">
            <i className="fa-solid fa-key text-success me-1"></i>{validTokensCount}
          </span>
        </div>
        <div className="text-secondary mt-2" style={{ fontSize: '10px' }}>
          Platform Server Local time: {new Date().toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
}
