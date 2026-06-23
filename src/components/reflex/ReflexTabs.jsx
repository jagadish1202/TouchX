import React from 'react';

export default function ReflexTabs({ activeTab, setActiveTab }) {
  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'masters', label: 'Masters' },
    { id: 'followers', label: 'Followers' },
    { id: 'routes', label: 'Reflex Routes' },
    { id: 'risk', label: 'Risk Controls' },
    { id: 'sync', label: 'Sync Auditing' },
    { id: 'logs', label: 'Reflex Logs' }
  ];

  return (
    <div className="card border-0 mb-4 p-2 shadow-sm" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '12px', border: '1px solid var(--border)' }}>
      <ul className="nav nav-pills gap-1">
        {tabs.map(tab => (
          <li key={tab.id} className="nav-item">
            <button 
              className={`nav-link fw-semibold font-space px-4 py-2 ${activeTab === tab.id ? 'active bg-teal' : 'text-secondary bg-transparent'}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
