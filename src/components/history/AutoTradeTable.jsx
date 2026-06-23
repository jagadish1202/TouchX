import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Check } from 'lucide-react';

export default function AutoTradeTable({ trades = [] }) {
  const [currentPage, setCurrentPage] = useState(1);
  const [copiedId, setCopiedId] = useState(null);
  const itemsPerPage = 10;

  // Handle pagination index calculations
  const totalPages = Math.ceil(trades.length / itemsPerPage);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentTrades = trades.slice(indexOfFirstItem, indexOfLastItem);

  const handlePageChange = (pageNumber) => {
    if (pageNumber >= 1 && pageNumber <= totalPages) {
      setCurrentPage(pageNumber);
    }
  };

  const handleCopy = (id) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getStatusBadge = (status) => {
    const s = String(status || '').toUpperCase();
    if (s === 'COMPLETE' || s === 'SUCCESS') {
      return (
        <span 
          className="badge fw-semibold px-2.5 py-1.5 rounded-pill"
          style={{ backgroundColor: 'rgba(76, 175, 80, 0.12)', color: '#4CAF50', fontSize: '12px' }}
        >
          COMPLETE
        </span>
      );
    } else if (s === 'FAILED') {
      return (
        <span 
          className="badge fw-semibold px-2.5 py-1.5 rounded-pill"
          style={{ backgroundColor: 'rgba(244, 67, 54, 0.12)', color: '#F44336', fontSize: '12px' }}
        >
          FAILED
        </span>
      );
    } else {
      return (
        <span 
          className="badge fw-semibold px-2.5 py-1.5 rounded-pill"
          style={{ backgroundColor: 'rgba(255, 152, 0, 0.12)', color: '#FF9800', fontSize: '12px' }}
        >
          {s || 'PENDING'}
        </span>
      );
    }
  };

  const getActionBadge = (type) => {
    const t = String(type || '').toUpperCase();
    if (t === 'BUY') {
      return (
        <span className="fw-bold" style={{ color: '#29B6F6', fontSize: '13px' }}>
          BUY
        </span>
      );
    } else if (t === 'SELL') {
      return (
        <span className="fw-bold" style={{ color: '#EC407A', fontSize: '13px' }}>
          SELL
        </span>
      );
    }
    return <span className="fw-bold text-muted">{t}</span>;
  };

  return (
    <div 
      className="border mb-4 overflow-hidden"
      style={{ 
        borderRadius: '16px', 
        backgroundColor: 'var(--bg-white)', 
        borderColor: 'var(--border)' 
      }}
    >
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0" style={{ fontSize: '14px' }}>
          <thead style={{ backgroundColor: 'var(--bg-light)', borderBottom: '1px solid var(--border)' }}>
            <tr>
              <th className="py-3 ps-4 text-secondary fw-semibold">Time</th>
              <th className="py-3 text-secondary fw-semibold">Order ID</th>
              <th className="py-3 text-secondary fw-semibold">Symbol</th>
              <th className="py-3 text-secondary fw-semibold">Segment</th>
              <th className="py-3 text-secondary fw-semibold">Action</th>
              <th className="py-3 text-secondary fw-semibold text-end">Qty</th>
              <th className="py-3 text-secondary fw-semibold text-end">Price</th>
              <th className="py-3 text-secondary fw-semibold text-center">Status</th>
              <th className="py-3 pe-4 text-secondary fw-semibold">Log Details</th>
            </tr>
          </thead>
          <tbody>
            {currentTrades.length > 0 ? (
              currentTrades.map((trade) => (
                <tr key={trade.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td className="py-3 ps-4 text-dark fw-medium">{trade.time}</td>
                  <td className="py-3 text-muted font-monospace" style={{ fontSize: '12px' }}>
                    <div className="d-flex align-items-center gap-1">
                      <span>{trade.id}</span>
                      <button 
                        onClick={() => handleCopy(trade.id)} 
                        className="btn p-0 border-0 bg-transparent text-secondary"
                        title="Copy ID"
                      >
                        {copiedId === trade.id ? <Check size={13} className="text-success" /> : <Copy size={13} />}
                      </button>
                    </div>
                  </td>
                  <td className="py-3 text-dark fw-semibold">{trade.symbol}</td>
                  <td className="py-3 text-secondary">{trade.exchange}</td>
                  <td className="py-3">{getActionBadge(trade.type)}</td>
                  <td className="py-3 text-end fw-semibold text-dark">{trade.qty}</td>
                  <td className="py-3 text-end fw-semibold text-dark">
                    Rs.{Number(trade.price || trade.traded_price || 0).toFixed(2)}
                  </td>
                  <td className="py-3 text-center">{getStatusBadge(trade.status)}</td>
                  <td className="py-3 pe-4 text-secondary" style={{ fontSize: '13px', maxWidth: '280px', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }} title={trade.message}>
                    {trade.message || '-'}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="9" className="text-center py-5 text-secondary">
                  No auto trade history records found matching these criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div className="d-flex justify-content-between align-items-center p-3 border-top" style={{ borderColor: 'var(--border)' }}>
          <span className="text-muted small">
            Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, trades.length)} of {trades.length} entries
          </span>
          <div className="d-flex gap-1 align-items-center">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="btn btn-outline-teal d-flex align-items-center justify-content-center p-1.5"
              style={{ width: '32px', height: '32px', borderRadius: '8px' }}
            >
              <ChevronLeft size={16} />
            </button>
            
            {Array.from({ length: totalPages }).map((_, index) => (
              <button
                key={index}
                onClick={() => handlePageChange(index + 1)}
                className={`btn btn-sm px-2.5 py-1 ${currentPage === index + 1 ? 'btn-teal' : 'btn-outline-teal'}`}
                style={{ height: '32px', borderRadius: '8px', minWidth: '32px' }}
              >
                {index + 1}
              </button>
            ))}

            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="btn btn-outline-teal d-flex align-items-center justify-content-center p-1.5"
              style={{ width: '32px', height: '32px', borderRadius: '8px' }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
