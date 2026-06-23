import React from 'react';
import { Printer, Edit, Trash2, Download, ExternalLink, Mail, MapPin, Landmark, Award } from 'lucide-react';

export default function InvoiceDetail({ invoice }) {
  if (!invoice) {
    return (
      <div className="card-premium h-100 border d-flex flex-column align-items-center justify-content-center p-5 text-center" style={{ minHeight: '500px', borderRadius: '16px', background: 'var(--bg-white)', borderColor: 'var(--border)' }}>
        <div 
          className="p-4 mb-4 rounded-circle d-flex align-items-center justify-content-center"
          style={{ backgroundColor: 'rgba(0, 128, 128, 0.05)', color: 'var(--primary)' }}
        >
          <Award size={48} />
        </div>
        <h4 className="fw-bold text-dark mb-2">No Invoice Selected</h4>
        <p className="text-secondary mb-0 max-w-sm" style={{ maxWidth: '320px' }}>
          Select an invoice from the list on the left to view details, print, or download copies.
        </p>
      </div>
    );
  }

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(amount);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  };

  const handlePrint = () => {
    const printContent = document.getElementById('printable-invoice-sheet').innerHTML;
    const originalContent = document.body.innerHTML;
    
    // Create print window style overrides
    const style = document.createElement('style');
    style.innerHTML = `
      @media print {
        body {
          background: white !important;
          color: black !important;
          padding: 20px !important;
        }
        .no-print {
          display: none !important;
        }
        .invoice-sheet-container {
          border: none !important;
          box-shadow: none !important;
          padding: 0 !important;
          margin: 0 !important;
          width: 100% !important;
        }
      }
    `;
    
    document.head.appendChild(style);
    window.print();
    document.head.removeChild(style);
  };

  const handleDownloadFakePDF = () => {
    // Generate a temporary file download or trigger a success animation
    alert(`Downloading PDF for ${invoice.invoiceNumber}...`);
  };

  // Status styling class mapping
  const getStatusClass = (status) => {
    switch (status) {
      case 'Paid': return 'bg-success text-white';
      case 'Pending': return 'bg-warning text-dark';
      case 'Overdue': return 'bg-danger text-white';
      default: return 'bg-secondary text-white';
    }
  };

  return (
    <div className="d-flex flex-column gap-3">
      {/* 1. Action Toolbar */}
      <div 
        className="card-premium p-3 border d-flex flex-wrap align-items-center justify-content-between gap-3"
        style={{ borderRadius: '16px', background: 'var(--bg-white)', borderColor: 'var(--border)' }}
      >
        <div className="d-flex align-items-center gap-2">
          <span className="text-secondary small fw-bold">Invoice Status:</span>
          <span className={`badge ${getStatusClass(invoice.status)} px-2.5 py-1.5 fw-bold`} style={{ borderRadius: '6px', fontSize: '0.8rem' }}>
            {invoice.status}
          </span>
        </div>

        <div className="d-flex align-items-center gap-2">
          <button 
            onClick={handlePrint}
            className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1 fw-bold"
            style={{ borderRadius: '8px', padding: '0.4rem 0.8rem' }}
          >
            <Printer size={14} />
            Print
          </button>
          <button 
            onClick={handleDownloadFakePDF}
            className="btn btn-teal btn-sm d-flex align-items-center gap-1 fw-bold"
            style={{ borderRadius: '8px', padding: '0.4rem 0.8rem' }}
          >
            <Download size={14} />
            PDF
          </button>
        </div>
      </div>

      {/* 2. Printable Invoice Sheet */}
      <div 
        id="printable-invoice-sheet"
        className="card-premium border p-4 p-md-5 invoice-sheet-container"
        style={{ 
          borderRadius: '16px', 
          background: 'var(--bg-white)', 
          borderColor: 'var(--border)',
          boxShadow: '0 8px 30px rgba(0, 128, 128, 0.03)'
        }}
      >
        {/* Brand Header */}
        <div className="row align-items-start border-bottom pb-4 mb-4" style={{ borderColor: 'var(--border)' }}>
          <div className="col-12 col-md-6 mb-3 mb-md-0">
            <div className="d-flex align-items-center gap-2 mb-2">
              <div 
                className="rounded-circle d-flex align-items-center justify-content-center fw-extrabold text-white bg-primary"
                style={{ width: '40px', height: '40px', fontSize: '1.2rem' }}
              >
                TX
              </div>
              <h4 className="fw-black mb-0 text-dark" style={{ letterSpacing: '-0.03em' }}>TouchX<span className="text-primary">Trade</span></h4>
            </div>
            <p className="text-secondary small mb-1 d-flex align-items-center gap-1">
              <MapPin size={12} />
              12th Floor, Prestige Tech Park, Outer Ring Rd, Bengaluru, 560103
            </p>
            <p className="text-secondary small mb-0 d-flex align-items-center gap-1">
              <Mail size={12} />
              finance@touchxtrade.com
            </p>
          </div>
          
          <div className="col-12 col-md-6 text-md-end">
            <h3 className="fw-extrabold text-dark mb-2">INVOICE</h3>
            <span className={`badge ${getStatusClass(invoice.status)} px-3 py-1.5 fw-bold mb-3`} style={{ borderRadius: '6px', fontSize: '0.85rem' }}>
              {invoice.status}
            </span>
            <div className="text-secondary small">
              <p className="mb-1"><span className="fw-bold text-dark">Invoice No:</span> <span className="font-monospace">{invoice.invoiceNumber}</span></p>
              <p className="mb-1"><span className="fw-bold text-dark">Date:</span> {formatDate(invoice.date)}</p>
              <p className="mb-0"><span className="fw-bold text-dark">Due Date:</span> {formatDate(invoice.dueDate)}</p>
            </div>
          </div>
        </div>

        {/* Billing Info */}
        <div className="row mb-4">
          <div className="col-12 col-md-6 mb-3 mb-md-0">
            <h6 className="text-muted fw-bold text-uppercase mb-2" style={{ fontSize: '0.75rem', letterSpacing: '0.05em' }}>Bill To:</h6>
            <h5 className="fw-extrabold text-dark mb-1">{invoice.clientName}</h5>
            {invoice.clientEmail && <p className="text-secondary small mb-1">{invoice.clientEmail}</p>}
            {invoice.clientAddress && (
              <p className="text-secondary small mb-0" style={{ whiteSpace: 'pre-line', maxWidth: '280px' }}>
                {invoice.clientAddress}
              </p>
            )}
          </div>

          <div className="col-12 col-md-6 text-md-end">
            <h6 className="text-muted fw-bold text-uppercase mb-2" style={{ fontSize: '0.75rem', letterSpacing: '0.05em' }}>Payment Mode:</h6>
            <p className="text-secondary small mb-1"><span className="fw-semibold text-dark">Method:</span> Direct API Billing / UPI / Bank Transfer</p>
            {invoice.paymentModeDetails && <p className="text-secondary small mb-0">{invoice.paymentModeDetails}</p>}
          </div>
        </div>

        {/* Line Items Table */}
        <div className="table-responsive mb-4 border rounded-3" style={{ borderColor: 'var(--border)' }}>
          <table className="table table-hover mb-0">
            <thead className="bg-light">
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                <th scope="col" className="ps-3 text-secondary fw-bold border-0 py-3" style={{ fontSize: '0.8rem', textTransform: 'uppercase' }}>Description</th>
                <th scope="col" className="text-end text-secondary fw-bold border-0 py-3" style={{ fontSize: '0.8rem', textTransform: 'uppercase', width: '100px' }}>Quantity</th>
                <th scope="col" className="text-end text-secondary fw-bold border-0 py-3" style={{ fontSize: '0.8rem', textTransform: 'uppercase', width: '120px' }}>Rate</th>
                <th scope="col" className="text-end pe-3 text-secondary fw-bold border-0 py-3" style={{ fontSize: '0.8rem', textTransform: 'uppercase', width: '140px' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items && invoice.items.length > 0 ? (
                invoice.items.map((item, index) => (
                  <tr key={index} style={{ borderBottom: index === invoice.items.length - 1 ? 'none' : '1px solid var(--border)' }}>
                    <td className="ps-3 py-3">
                      <div className="fw-bold text-dark" style={{ fontSize: '0.9rem' }}>{item.description}</div>
                      {item.subDescription && <div className="text-secondary small">{item.subDescription}</div>}
                    </td>
                    <td className="text-end align-middle py-3 font-monospace" style={{ fontSize: '0.9rem' }}>{item.quantity}</td>
                    <td className="text-end align-middle py-3 font-monospace" style={{ fontSize: '0.9rem' }}>{formatCurrency(item.rate)}</td>
                    <td className="text-end pe-3 align-middle py-3 font-monospace fw-bold text-dark" style={{ fontSize: '0.9rem' }}>
                      {formatCurrency(item.quantity * item.rate)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="text-center py-4 text-secondary">No items on this invoice.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Calculation Summaries */}
        <div className="row justify-content-end mb-4">
          <div className="col-12 col-md-6 col-lg-5">
            <div className="d-flex flex-column gap-2 text-secondary small">
              <div className="d-flex justify-content-between">
                <span>Subtotal</span>
                <span className="font-monospace text-dark fw-semibold">{formatCurrency(invoice.subtotal)}</span>
              </div>
              
              {Number(invoice.discountRate) > 0 && (
                <div className="d-flex justify-content-between text-success">
                  <span>Discount ({invoice.discountRate}%)</span>
                  <span className="font-monospace fw-semibold">-{formatCurrency(invoice.discountAmount)}</span>
                </div>
              )}

              {Number(invoice.taxRate) > 0 && (
                <div className="d-flex justify-content-between">
                  <span>Tax ({invoice.taxRate}% GST)</span>
                  <span className="font-monospace text-dark fw-semibold">+{formatCurrency(invoice.taxAmount)}</span>
                </div>
              )}
              
              <div className="border-top my-1" style={{ borderColor: 'var(--border)' }}></div>
              
              <div className="d-flex justify-content-between align-items-center py-1">
                <span className="fw-bold text-dark" style={{ fontSize: '0.95rem' }}>Grand Total</span>
                <span className="font-monospace text-primary fw-extrabold" style={{ fontSize: '1.25rem' }}>
                  {formatCurrency(invoice.total)}
                </span>
              </div>
            </div>
          </div>
        </div>


      </div>
    </div>
  );
}
