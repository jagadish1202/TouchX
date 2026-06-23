import React, { useState } from 'react';
import {
  TrendingUp, LayoutDashboard, Code, CreditCard, User,
  LogOut, Globe, Menu, X
} from 'lucide-react';

export default function Sidebar({ currentPage, setCurrentPage, user, setUser }) {
  const [isOpen, setIsOpen] = useState(false);

  const handleNav = (page) => {
    setCurrentPage(page);
    setIsOpen(false);
  };

  const handleLogout = () => {
    setUser(null);
    setCurrentPage('landing');
    setIsOpen(false);
  };

  const menuItems = [
    { id: 'home', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
    { id: 'strategies', label: 'Strategies', icon: <Code size={18} /> },
    { id: 'payments', label: ' Broker', icon: <CreditCard size={18} /> },
    { id: 'profile', label: ' Settings', icon: <User size={18} /> }
  ];

  return (
    <>
      {/* Mobile Burger Header (visible only on mobile when sidebar is closed) */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: '60px',
          backgroundColor: 'var(--bg-card)',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          zIndex: 90
        }}
        className="mobile-header"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            background: 'linear-gradient(135deg, #0db588 0%, #06b6d4 100%)',
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff'
          }}>
            <TrendingUp size={16} />
          </div>
          <span style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-primary)' }}>Algo Touch</span>
        </div>
        <button
          onClick={() => setIsOpen(!isOpen)}
          style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer' }}
        >
          <Menu size={24} />
        </button>
      </div>

      {/* Sidebar Container */}
      <div
        className={`sidebar-container ${isOpen ? 'sidebar-open' : ''}`}
        style={{
          width: '260px',
          height: '100vh',
          position: 'sticky',
          top: 0,
          backgroundColor: 'var(--bg-card)',
          backdropFilter: 'blur(16px)',
          borderRight: '1px solid var(--border-color)',
          padding: '24px 16px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          zIndex: 100,
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
          {/* Logo Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div
              onClick={() => handleNav('home')}
              style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
            >
              <div style={{
                background: 'linear-gradient(135deg, #0db588 0%, #06b6d4 100%)',
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: '0 0 12px rgba(20, 184, 166, 0.4)'
              }}>
                <TrendingUp size={20} />
              </div>
              <span style={{
                fontSize: '1.2rem',
                fontWeight: 800,
                background: 'linear-gradient(to right, var(--text-primary), var(--text-secondary))',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                letterSpacing: '-0.02em'
              }}>
                Algo Touch
              </span>
            </div>
            {/* Close button inside mobile slide-out */}
            <button
              onClick={() => setIsOpen(false)}
              className="mobile-close"
              style={{ display: 'none', background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Navigation Links */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {menuItems.map(item => (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  border: '1px solid transparent',
                  cursor: 'pointer',
                  fontFamily: 'var(--font-sans)',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  transition: 'all 0.2s',
                  backgroundColor: currentPage === item.id ? 'var(--primary-bg)' : 'transparent',
                  borderColor: currentPage === item.id ? 'var(--primary)' : 'transparent',
                  color: currentPage === item.id ? 'var(--primary)' : 'var(--text-secondary)',
                  textAlign: 'left'
                }}
                className="sidebar-link-btn"
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Section */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* Back to landing */}
          <button
            onClick={() => handleNav('landing')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 16px',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              cursor: 'pointer',
              backgroundColor: 'rgba(255, 255, 255, 0.02)',
              color: 'var(--text-secondary)',
              fontSize: '0.85rem',
              fontWeight: 500,
              width: '100%',
              textAlign: 'left'
            }}
            className="sidebar-link-btn"
          >
            <Globe size={16} />
            <span>Go to Landing Page</span>
          </button>

          <hr style={{ border: '0', borderTop: '1px solid var(--border-color)', margin: 0 }} />

          {/* User card and logout */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                backgroundColor: 'var(--primary-bg)',
                color: 'var(--primary)',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.9rem',
                border: '1px solid var(--primary)'
              }}>
                {user?.name ? user.name.split(' ').map(n => n[0]).join('') : (user?.email ? user.email[0].toUpperCase() : 'U')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user?.name || user?.email?.split('@')[0] || 'Trader'}
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user?.email || 'active@sandbox.com'}
                </span>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="btn btn-outline btn-sm"
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '8px 16px'
              }}
            >
              <LogOut size={14} /> Log Out
            </button>
          </div>
        </div>
      </div>

      {/* Embedded CSS for sidebar styles */}
      <style>{`
        .mobile-header {
          display: none !important;
        }
        @media (max-width: 768px) {
          .mobile-header {
            display: flex !important;
          }
          .mobile-close {
            display: block !important;
          }
          .sidebar-container {
            position: fixed !important;
            left: -260px !important;
            top: 0 !important;
            height: 100vh !important;
            z-index: 101 !important;
            box-shadow: 10px 0 30px rgba(0,0,0,0.5) !important;
          }
          .sidebar-open {
            left: 0 !important;
          }
          body {
            padding-top: 60px !important;
          }
        }
        .sidebar-link-btn:hover {
          color: var(--text-primary) !important;
          background-color: rgba(13, 181, 136, 0.08) !important;
        }
      `}</style>
    </>
  );
}
