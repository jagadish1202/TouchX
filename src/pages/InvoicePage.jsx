import React, { useState, useEffect } from 'react';
import InvoiceStats from '../components/invoice/InvoiceStats';
import InvoiceList from '../components/invoice/InvoiceList';
import InvoiceDetail from '../components/invoice/InvoiceDetail';
import { useAuth } from '../context/AuthContext';

export default function InvoicePage() {
  const { user } = useAuth();
  const [invoices] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Handle selected invoice object
  const selectedInvoice = React.useMemo(() => {
    return invoices.find(inv => inv.id === selectedId) || null;
  }, [invoices, selectedId]);

  const handleSelectInvoice = (id) => {
    setSelectedId(id);
  };

  return (
    <div className="container-fluid py-4" style={{ backgroundColor: 'var(--bg-light)', minHeight: 'calc(100vh - 70px)' }}>
      {/* 1. Page Header */}
      <div className="d-flex align-items-center justify-content-between mb-4 mt-2">
        <div>
          <nav aria-label="breadcrumb">
            <ol className="breadcrumb mb-1">
              <li className="breadcrumb-item"><span className="text-secondary small fw-semibold">TouchXTrade</span></li>
              <li className="breadcrumb-item active text-primary small fw-semibold" aria-current="page">Invoices</li>
            </ol>
          </nav>
          <h2 className="fw-bold text-dark mb-1" style={{ fontFamily: 'var(--font-sans)', letterSpacing: '-0.02em' }}>
            Invoice Workspace
          </h2>
          <p className="text-secondary mb-0 small">
            Track user plans, strategy consulting fees, Custom API routing charges, and download printable invoice statements.
          </p>
        </div>
      </div>

      {/* 2. Metric Statistics */}
      <InvoiceStats invoices={invoices} />

      {/* 3. Splitscreen Workspace */}
      <div className="row g-4">
        {/* Left Side: Invoice List */}
        <div className="col-12 col-lg-4">
          <InvoiceList
            invoices={invoices}
            selectedId={selectedId}
            onSelectInvoice={handleSelectInvoice}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
          />
        </div>

        {/* Right Side: Detail Workspace */}
        <div className="col-12 col-lg-8">
          <InvoiceDetail
            invoice={selectedInvoice}
          />
        </div>
      </div>
    </div>
  );
}
