import React from 'react';

export default function BrokerCard({ name, isConnected, onConnect, accountTag, status }) {
  return (
    <div 
      className="card h-100 p-3" 
      onClick={onConnect}
      style={{ 
        backgroundColor: 'var(--bg-white)', 
        borderRadius: '8px',
        boxShadow: '0 2px 4px rgba(0, 0, 0, 0.02)',
        border: '1px solid var(--border)',
        textAlign: 'left',
        cursor: 'pointer',
        transition: 'transform 0.2s ease, box-shadow 0.2s ease'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.05)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.02)';
      }}
    >
      {/* Header Row */}
      <div className="d-flex justify-content-between align-items-center mb-2">
        <div className="d-flex align-items-center gap-2">
          <h4 
            className="fw-bold mb-0" 
            style={{ 
              color: 'var(--text-dark)', 
              fontSize: '1.15rem', 
              fontFamily: "'Space Grotesk', sans-serif" 
            }}
          >
            {isConnected ? name.toUpperCase() : name}
          </h4>
          
          {isConnected && (
            <span 
              className="badge rounded-pill fw-bold text-uppercase"
              style={{
                fontSize: '10px',
                padding: '3px 6px',
                backgroundColor: status === 'active' ? 'rgba(0, 191, 165, 0.1)' : 'rgba(120, 144, 156, 0.1)',
                color: status === 'active' ? '#00BFA5' : 'var(--text-light)',
                border: `1px solid ${status === 'active' ? 'rgba(0, 191, 165, 0.2)' : 'rgba(120, 144, 156, 0.2)'}`
              }}
            >
              {status || 'CONNECTED'}
            </span>
          )}
        </div>
        
        {/* Three dots dropdown */}
        <div className="dropdown" onClick={(e) => e.stopPropagation()}>
          <button 
            className="btn btn-link text-secondary p-0 border-0" 
            type="button" 
            id={`dropdown-${name}`} 
            data-bs-toggle="dropdown" 
            aria-expanded="false"
          >
            <i className="fa-solid fa-ellipsis-vertical fs-5" style={{ color: 'var(--text-light)' }}></i>
          </button>
          <ul className="dropdown-menu dropdown-menu-end border-0 shadow-sm p-1" aria-labelledby={`dropdown-${name}`} style={{ borderRadius: '6px', backgroundColor: 'var(--bg-white)', border: '1px solid var(--border)' }}>
            <li>
              <button className="dropdown-item py-2 px-3 rounded" onClick={onConnect} style={{ fontSize: '13px', color: 'var(--text-dark)' }}>
                <i className="fa-solid fa-link me-2" style={{ color: 'var(--primary)' }}></i>Configure
              </button>
            </li>
          </ul>
        </div>
      </div>
 
      {/* Account Tag / Status */}
      {isConnected ? (
        accountTag ? (
          <div 
            className="fw-medium mt-1" 
            style={{ 
              fontSize: '13px', 
              lineHeight: '1.4',
              color: 'var(--text-medium)',
              wordWrap: 'break-word',
              maxWidth: '100%'
            }}
          >
            {accountTag}
          </div>
        ) : (
          <div className="mb-2">
            <span style={{ fontSize: '13px', fontWeight: '600', color: '#00BFA5' }}>
              Connected
            </span>
          </div>
        )
      ) : (
        <div className="mb-2">
          <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-light)' }}>
            Get connected
          </span>
        </div>
      )}
    </div>
  );
}
