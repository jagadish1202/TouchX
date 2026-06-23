import React from 'react';
import { Search, Plus, Calendar, FileSpreadsheet } from 'lucide-react';

export default function InvoiceList({
  invoices = [],
  selectedId,
  onSelectInvoice,
  searchTerm,
  setSearchTerm
}) {
  const getStatusBadge = (status) => {
    switch (status) {
      case 'Paid':
        return <span className="badge bg-success-subtle text-success border border-success-subtle px-2 py-1" style={{ borderRadius: '6px' }}>Paid</span>;
      case 'Pending':
        return <span className="badge bg-warning-subtle text-warning border border-warning-subtle px-2 py-1" style={{ borderRadius: '6px' }}>Pending</span>;
      case 'Overdue':
        return <span className="badge bg-danger-subtle text-danger border border-danger-subtle px-2 py-1" style={{ borderRadius: '6px' }}>Overdue</span>;
      default:
        return <span className="badge bg-secondary-subtle text-secondary border border-secondary-subtle px-2 py-1" style={{ borderRadius: '6px' }}>Draft</span>;
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const filteredInvoices = React.useMemo(() => {
    return invoices.filter(inv => {
      return inv.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
             inv.clientName.toLowerCase().includes(searchTerm.toLowerCase());
    });
  }, [invoices, searchTerm]);

  return (
    <div className="card-premium h-100 border d-flex flex-column" style={{ borderRadius: '16px', background: 'var(--bg-white)', borderColor: 'var(--border)' }}>
      <div className="p-3 border-bottom d-flex align-items-center gap-2" style={{ borderColor: 'var(--border)' }}>
        <FileSpreadsheet className="text-primary" size={20} />
        <h5 className="mb-0 fw-bold text-dark">Invoices</h5>
      </div>

      {/* Search and Filters */}
      <div className="p-3 border-bottom" style={{ borderColor: 'var(--border)' }}>
        <div className="position-relative mb-0">
          <span className="position-absolute top-50 start-0 translate-middle-y ms-3 text-muted">
            <Search size={16} />
          </span>
          <input
            type="text"
            className="form-control ps-5 border"
            placeholder="Search invoice or client..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ borderRadius: '10px', borderColor: 'var(--border)', fontSize: '0.9rem' }}
          />
        </div>
      </div>

      {/* Invoice Cards List */}
      <div 
        style={{ 
          overflowY: 'auto',
          flex: '1 1 0%',
          minHeight: '150px',
          paddingBottom: '16px'
        }}
      >
        {filteredInvoices.length === 0 ? (
          <div className="p-5 text-center text-muted">
            <p className="mb-0 small fw-semibold">No invoices found.</p>
          </div>
        ) : (
          <div className="d-flex flex-column">
            {filteredInvoices.map((inv) => {
              const isSelected = inv.id === selectedId;
              return (
                <div
                  key={inv.id}
                  onClick={() => onSelectInvoice(inv.id)}
                  className={`p-3 border-bottom cursor-pointer transition-all ${
                    isSelected 
                      ? 'bg-light-subtle border-start border-4 border-primary' 
                      : 'hover-bg-light'
                  }`}
                  style={{ 
                    cursor: 'pointer',
                    borderColor: 'var(--border)',
                    borderLeft: isSelected ? '4px solid var(--primary) !important' : 'none'
                  }}
                >
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <span className="fw-bold text-dark font-monospace" style={{ fontSize: '0.9rem' }}>
                      {inv.invoiceNumber}
                    </span>
                    {getStatusBadge(inv.status)}
                  </div>
                  
                  <div className="text-dark fw-bold text-truncate mb-2" style={{ fontSize: '0.95rem' }}>
                    {inv.clientName}
                  </div>
                  
                  <div className="d-flex justify-content-between align-items-center">
                    <div className="d-flex align-items-center gap-1 text-muted small">
                      <Calendar size={13} />
                      <span style={{ fontSize: '0.8rem' }}>{formatDate(inv.dueDate)}</span>
                    </div>
                    <span className="fw-extrabold text-primary" style={{ fontSize: '1rem' }}>
                      {formatCurrency(inv.total)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
