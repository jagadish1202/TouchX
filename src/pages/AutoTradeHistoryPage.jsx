import React, { useState, useEffect } from 'react';
import { api } from '../utils/api';
import AutoTradeStats from '../components/history/AutoTradeStats';
import AutoTradeFilters from '../components/history/AutoTradeFilters';
import AutoTradeTable from '../components/history/AutoTradeTable';
import HistoryTypeSelector from '../components/history/HistoryTypeSelector';
import { RefreshCw, FileClock } from 'lucide-react';

export default function AutoTradeHistoryPage() {
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Trade mode/type selector state (default to 'auto')
  const [activeType, setActiveType] = useState('auto');

  // Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const fetchHistory = async (isSilent = false) => {
    if (!isSilent) {
      setLoading(true);
    }
    setError(null);
    try {
      const endpoint = activeType === 'auto'
        ? '/api/v1/trading/auto-trades'
        : `/api/v1/trading/history?mode=${activeType}`;
      const res = await api.get(endpoint);
      if (res.success && res.data) {
        setTrades(res.data);
      } else {
        throw new Error(res.message || 'Failed to fetch trade history.');
      }
    } catch (err) {
      console.error('History fetch error:', err);
      setError(err.message || 'Could not connect to database history services.');
    } finally {
      if (!isSilent) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    // Initial fetch (with full loading spinner)
    fetchHistory(false);

    // Set up a quiet background polling timer (every 3 seconds)
    const pollInterval = setInterval(() => {
      fetchHistory(true);
    }, 3000);

    return () => clearInterval(pollInterval);
  }, [activeType]);

  // Filter Logic
  const filteredTrades = React.useMemo(() => {
    return trades.filter((trade) => {
      // 1. Search text filter (symbol, id, message)
      const matchesSearch = 
        !searchTerm ||
        trade.symbol?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        trade.id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        trade.message?.toLowerCase().includes(searchTerm.toLowerCase());

      // 2. Status filter
      const matchesStatus = 
        statusFilter === 'ALL' || 
        trade.status?.toUpperCase() === statusFilter.toUpperCase();

      // 3. Action Type filter
      const matchesType = 
        typeFilter === 'ALL' || 
        trade.type?.toUpperCase() === typeFilter.toUpperCase();

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [trades, searchTerm, statusFilter, typeFilter]);

  const getHeaderTitle = () => {
    if (activeType === 'paper') return 'Paper Trade History';
    if (activeType === 'real') return 'Real Trade History';
    return 'Auto Trade History';
  };

  const getBreadcrumb = () => {
    if (activeType === 'paper') return 'Paper History';
    if (activeType === 'real') return 'Real History';
    return 'Auto History';
  };

  const getSubtext = () => {
    if (activeType === 'paper') return 'View detailed historical records of all paper/simulated trading executions and testing portfolios.';
    if (activeType === 'real') return 'View detailed historical records of all manual live broker order transactions and fills.';
    return 'View detailed historical records of all automated strategy operations, executed orders, and performance parameters.';
  };

  return (
    <div className="container-fluid py-4" style={{ backgroundColor: 'var(--bg-light)', minHeight: 'calc(100vh - 70px)' }}>
      {/* Page Header */}
      <div className="d-flex align-items-center justify-content-between mb-4 mt-2">
        <div>
          <nav aria-label="breadcrumb">
            <ol className="breadcrumb mb-1">
              <li className="breadcrumb-item"><span className="text-secondary small fw-semibold">TouchXTrade</span></li>
              <li className="breadcrumb-item active text-primary small fw-semibold" aria-current="page">{getBreadcrumb()}</li>
            </ol>
          </nav>
          <h2 className="fw-bold text-dark mb-1" style={{ fontFamily: 'var(--font-sans)', letterSpacing: '-0.02em' }}>
            {getHeaderTitle()}
          </h2>
          <p className="text-secondary mb-0 small">
            {getSubtext()}
          </p>
        </div>

        <button 
          onClick={fetchHistory}
          disabled={loading}
          className="btn btn-outline-teal d-flex align-items-center gap-2 fw-semibold px-3"
          style={{ borderRadius: '10px', height: '40px', fontSize: '14px' }}
        >
          <RefreshCw size={16} className={loading ? "spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Mode/Type Selector component */}
      <HistoryTypeSelector activeType={activeType} setActiveType={setActiveType} />

      {/* Stats Cards */}
      <AutoTradeStats trades={trades} />

      {/* Filter Options */}
      <AutoTradeFilters 
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        typeFilter={typeFilter}
        setTypeFilter={setTypeFilter}
      />

      {/* Error View */}
      {error && (
        <div className="alert alert-danger border-0 shadow-sm p-3 mb-4 rounded-3 d-flex align-items-center gap-2" role="alert">
          <span className="fw-medium">{error}</span>
        </div>
      )}

      {/* Loading view */}
      {loading ? (
        <div className="d-flex flex-column align-items-center justify-content-center py-5">
          <div className="spinner-border text-teal mb-3" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
          <span className="text-muted small">Loading order history log from database...</span>
        </div>
      ) : (
        /* History logs table */
        <AutoTradeTable trades={filteredTrades} />
      )}
      
      {/* CSS Spin style helper */}
      <style>{`
        .spin {
          animation: spin-anim 1s linear infinite;
        }
        @keyframes spin-anim {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
