import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function SidebarDropdown({ label, subItems, onClose }) {
  const navigate = useNavigate();

  return (
    <div className="analytics-sidebar__floating-dropdown">
      <div className="floating-dropdown__header">{label}</div>
      {subItems.map(sub => (
        <button
          key={sub.label}
          className="analytics-sidebar__sub-item"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
            navigate(sub.path);
          }}
        >
          <i className="fa-regular fa-circle-dot" style={{ fontSize: '0.5rem', opacity: 0.7 }}></i>
          <span>{sub.label}</span>
          {sub.badge && <span className="sub-badge">{sub.badge}</span>}
        </button>
      ))}
    </div>
  );
}
