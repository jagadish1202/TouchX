import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SidebarDropdown from './SidebarDropdown';

const NAV_SECTIONS = [
  {
    label: 'Dashboard',
    icon: 'fa-solid fa-gauge-high',
    path: '/option-analytics-dashboard'
  },
  {
    label: 'Equity',
    icon: 'fa-solid fa-file-invoice',
    isDropdown: true,
    subItems: [
      { label: 'Pre open market', path: '/pre-open-market' },
      { label: 'Open & High-low', path: '/under-development' },
      { label: 'Index Contribution', path: '/under-development' },
      { label: 'Sector Stats', path: '/under-development' },
      { label: 'Sector Heatmap', path: '/under-development' },
      { label: 'Equity Returns', path: '/under-development' },
      { label: 'Delivery Data', path: '/under-development' },
      { label: 'Announcement', path: '/under-development' }
    ]
  },
  { divider: true },
  {
    label: 'Option Chain',
    icon: 'fa-solid fa-link',
    path: '/option-chain',
    newTab: true
  },
  {
    label: 'Terminal',
    icon: 'fa-solid fa-terminal',
    path: '/terminal'
  }
];

export default function AnalyticsSidebar({ activeSection, onSectionClick, isDashboardActive = false }) {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [equityOpen, setEquityOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close the dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setEquityOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleClick = (item) => {
    if (item.isDropdown) {
      setEquityOpen(!equityOpen);
      return;
    }

    if (item.path) {
      if (item.newTab) {
        window.open(item.path, '_blank');
      } else {
        navigate(item.path);
      }
    } else if (item.section) {
      if (onSectionClick) {
        onSectionClick(item.section);
      } else {
        navigate(`/option-analytics?section=${item.section}`);
      }
    }
  };

  return (
    <aside
      className={`analytics-sidebar ${collapsed ? 'analytics-sidebar--collapsed' : ''}`}
    >
      <style>{`
        .analytics-sidebar__sub-item {
          display: flex;
          align-items: center;
          gap: 8px;
          background: none;
          border: none;
          color: #546e7a;
          font-size: 0.75rem;
          font-weight: 600;
          text-align: left;
          padding: 5px 8px;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.2s ease;
          width: 100%;
        }

        .analytics-sidebar__sub-item:hover {
          background-color: #e0f2f1;
          color: var(--primary, #008080);
        }

        .sub-badge {
          font-size: 0.6rem;
          font-weight: 700;
          background-color: #ef5350;
          color: #ffffff;
          padding: 1px 5px;
          border-radius: 10px;
          margin-left: auto;
        }

        /* Floating Dropdown always opening on the right side of sidebar */
        .analytics-sidebar__floating-dropdown {
          position: absolute;
          left: 100%;
          top: 0;
          margin-left: 6px;
          background-color: #ffffff;
          border: 1px solid #b2dfdb;
          border-radius: 8px;
          box-shadow: 0 10px 25px rgba(0, 128, 128, 0.12);
          padding: 6px;
          z-index: 1000;
          min-width: 170px;
          display: flex;
          flex-direction: column;
          gap: 2px;
          animation: slideInLeft 0.15s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .floating-dropdown__header {
          font-size: 0.75rem;
          font-weight: 800;
          color: #0b4a4b;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          padding: 4px 8px;
          border-bottom: 1px dashed rgba(178, 223, 219, 0.5);
          margin-bottom: 4px;
        }

        .analytics-sidebar__nav {
          overflow: visible !important;
        }

        @keyframes slideInLeft {
          from {
            opacity: 0;
            transform: translateX(-5px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
      `}</style>

      {/* Logo / Brand */}
      <div className="analytics-sidebar__brand" onClick={() => navigate('/dashboard')}>
        <div className="analytics-sidebar__logo">
          <span className="analytics-sidebar__logo-icon">
            <i className="fa-solid fa-chart-pie"></i>
          </span>
          {!collapsed && (
            <span className="analytics-sidebar__logo-text">
              Touch<span style={{ color: 'var(--primary)' }}>X</span>
            </span>
          )}
        </div>
      </div>

      {/* Toggle */}
      <button
        className="analytics-sidebar__toggle"
        onClick={() => {
          setCollapsed(!collapsed);
          setEquityOpen(false); // Close equity menu on collapse/expand toggles
        }}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        <i className={`fa-solid ${collapsed ? 'fa-angles-right' : 'fa-angles-left'}`}></i>
      </button>

      {/* Navigation */}
      <nav className="analytics-sidebar__nav">
        {NAV_SECTIONS.map((item, idx) => {
          if (item.divider) {
            return <div key={`div-${idx}`} className="analytics-sidebar__divider" />;
          }

          const isActive = (item.section && item.section === activeSection) || (item.path === '/option-analytics-dashboard' && isDashboardActive);
          const isDashboard = item.path === '/option-analytics-dashboard';

          if (item.isDropdown) {
            return (
              <div 
                key={item.label}
                ref={dropdownRef}
                style={{ position: 'relative' }}
              >
                <button
                  className={`analytics-sidebar__item ${equityOpen ? 'analytics-sidebar__item--active' : ''}`}
                  onClick={() => handleClick(item)}
                >
                  <i className={item.icon}></i>
                  {!collapsed && (
                    <>
                      <span>{item.label}</span>
                      <i 
                        className={`fa-solid fa-chevron-${equityOpen ? 'right' : 'right'}`}
                        style={{ 
                          marginLeft: 'auto', 
                          fontSize: '0.7rem', 
                          opacity: 0.7,
                          transform: equityOpen ? 'rotate(90deg)' : 'none',
                          transition: 'transform 0.15s ease'
                        }}
                      ></i>
                    </>
                  )}
                </button>

                {/* Floating Dropdown for both Collapsed & Expanded states (opening on right side) */}
                {equityOpen && (
                  <SidebarDropdown
                    label={item.label}
                    subItems={item.subItems}
                    onClose={() => setEquityOpen(false)}
                  />
                )}
              </div>
            );
          }

          return (
            <button
              key={item.label}
              className={`analytics-sidebar__item ${isActive ? 'analytics-sidebar__item--active' : ''} ${isDashboard ? 'analytics-sidebar__item--dashboard' : ''}`}
              onClick={() => handleClick(item)}
              title={collapsed ? item.label : undefined}
            >
              <i className={item.icon}></i>
              {!collapsed && <span>{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Footer */}
      {!collapsed && (
        <div className="analytics-sidebar__footer">
          <span>Option Analytics</span>
          <span style={{ fontSize: '0.6rem', opacity: 0.5 }}>v1.0</span>
        </div>
      )}
    </aside>
  );
}
