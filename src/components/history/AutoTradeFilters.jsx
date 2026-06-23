import React from 'react';
import { Search, X } from 'lucide-react';

export default function AutoTradeFilters({ 
  searchTerm, 
  setSearchTerm, 
  statusFilter, 
  setStatusFilter, 
  typeFilter, 
  setTypeFilter 
}) {
  const handleClear = () => {
    setSearchTerm('');
    setStatusFilter('ALL');
    setTypeFilter('ALL');
  };

  const hasActiveFilters = searchTerm !== '' || statusFilter !== 'ALL' || typeFilter !== 'ALL';

  return (
    <div 
      className="p-3 mb-4 border" 
      style={{ 
        borderRadius: '16px', 
        backgroundColor: 'var(--bg-white)', 
        borderColor: 'var(--border)' 
      }}
    >
      <div className="row g-3 align-items-center">
        {/* Search Input */}
        <div className="col-12 col-md-4">
          <div className="position-relative">
            <span className="position-absolute top-50 start-0 translate-middle-y ps-3 text-muted">
              <Search size={18} />
            </span>
            <input
              type="text"
              className="form-control ps-5"
              placeholder="Search symbol or order ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                borderRadius: '10px',
                borderColor: 'var(--border)',
                fontSize: '14px',
                height: '42px'
              }}
            />
          </div>
        </div>

        {/* Status Dropdown */}
        <div className="col-12 col-sm-6 col-md-3">
          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              borderRadius: '10px',
              borderColor: 'var(--border)',
              fontSize: '14px',
              height: '42px',
              cursor: 'pointer'
            }}
          >
            <option value="ALL">All Statuses</option>
            <option value="COMPLETE">COMPLETE</option>
            <option value="FAILED">FAILED</option>
            <option value="PENDING">PENDING</option>
          </select>
        </div>

        {/* Action Type Dropdown */}
        <div className="col-12 col-sm-6 col-md-3">
          <select
            className="form-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            style={{
              borderRadius: '10px',
              borderColor: 'var(--border)',
              fontSize: '14px',
              height: '42px',
              cursor: 'pointer'
            }}
          >
            <option value="ALL">All Action Types</option>
            <option value="BUY">BUY</option>
            <option value="SELL">SELL</option>
          </select>
        </div>

        {/* Reset Action */}
        <div className="col-12 col-md-2 text-md-end">
          {hasActiveFilters && (
            <button
              onClick={handleClear}
              className="btn btn-link text-decoration-none text-danger d-inline-flex align-items-center gap-1 p-0 fw-semibold"
              style={{ fontSize: '13px' }}
            >
              <X size={16} /> Clear Filters
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
