import React, { useState, useMemo } from 'react';

export default function PreOpenMiniTable({
  title,
  stocks = [],
  emptyMessage = 'No data for table',
  isAdvancesTable = true
}) {
  const [sortField, setSortField] = useState('changePct');
  const [sortDirection, setSortDirection] = useState('desc');
  const [pageSize, setPageSize] = useState(7);
  const [currentPage, setCurrentPage] = useState(1);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  // Sort stocks
  const processedStocks = useMemo(() => {
    return [...stocks].sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      if (sortDirection === 'asc') {
        return valA > valB ? 1 : -1;
      } else {
        return valA < valB ? 1 : -1;
      }
    });
  }, [stocks, sortField, sortDirection]);

  // Paginate stocks
  const paginatedStocks = useMemo(() => {
    const startIdx = (currentPage - 1) * pageSize;
    return processedStocks.slice(startIdx, startIdx + pageSize);
  }, [processedStocks, currentPage, pageSize]);

  const totalPages = Math.ceil(processedStocks.length / pageSize) || 1;
  const startRow = processedStocks.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRow = Math.min(currentPage * pageSize, processedStocks.length);

  const SortIcon = ({ field }) => {
    if (sortField !== field) return <i className="fa-solid fa-arrow-down-up-lock sort-ico-muted"></i>;
    return sortDirection === 'asc'
      ? <i className="fa-solid fa-arrow-up-long sort-ico-active" style={{ color: isAdvancesTable ? '#008080' : '#d32f2f' }}></i>
      : <i className="fa-solid fa-arrow-down-long sort-ico-active" style={{ color: isAdvancesTable ? '#008080' : '#d32f2f' }}></i>;
  };

  return (
    <div className={`po-mini-table ${isAdvancesTable ? 'po-table-adv' : 'po-table-dec'}`}>
      <style>{`
        .po-mini-table {
          background: rgba(255, 255, 255, 0.85);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(178, 223, 219, 0.4);
          border-radius: 16px;
          padding: 1.25rem;
          box-shadow: 0 8px 30px rgba(0, 128, 128, 0.03);
          display: flex;
          flex-direction: column;
          gap: 12px;
          min-height: 390px;
          transition: all 0.3s ease;
          position: relative;
          overflow: hidden;
        }

        .po-mini-table::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 4px;
        }

        .po-table-adv::before {
          background: linear-gradient(90deg, #008080, #00bfa5);
        }

        .po-table-dec::before {
          background: linear-gradient(90deg, #d32f2f, #ef5350);
        }

        .po-mini-table:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 35px rgba(0, 128, 128, 0.07);
          border-color: rgba(0, 128, 128, 0.2);
        }

        .po-mini-table__title {
          font-size: 1.1rem;
          font-weight: 800;
          color: #0b4a4b;
          margin: 0;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .po-title-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          display: inline-block;
        }

        .po-table-adv .po-title-dot { background-color: #0ca975; }
        .po-table-dec .po-title-dot { background-color: #d66c6c; }

        .mini-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.8rem;
          color: #37474f;
        }

        .mini-table th {
          color: #78909c;
          font-weight: 800;
          text-align: right;
          padding: 10px 8px;
          cursor: pointer;
          user-select: none;
          white-space: nowrap;
          border-bottom: 1px solid rgba(178, 223, 219, 0.3);
          transition: color 0.2s ease;
        }

        .mini-table th:first-child {
          text-align: left;
        }

        .mini-table th:hover {
          color: #0b4a4b;
        }

        .mini-table td {
          padding: 10px 8px;
          border-bottom: 1px dashed rgba(178, 223, 219, 0.2);
          text-align: right;
          font-weight: 700;
          font-family: 'DM Sans', sans-serif;
        }

        .mini-table td:first-child {
          text-align: left;
          font-family: inherit;
          font-weight: 800;
          color: #0b4a4b;
        }

        .mini-table tr:last-child td {
          border-bottom: none;
        }

        .mini-table tr:hover td {
          background-color: rgba(224, 242, 241, 0.2);
        }

        .text-up { 
          color: #0ca975; 
          background: rgba(12, 169, 117, 0.08);
          padding: 2px 6px;
          border-radius: 4px;
          display: inline-block;
        }

        .text-down { 
          color: #d66c6c; 
          background: rgba(214, 108, 108, 0.08);
          padding: 2px 6px;
          border-radius: 4px;
          display: inline-block;
        }

        .break-neon-badge {
          background: rgba(12, 169, 117, 0.08);
          color: #0ca975;
          border: 1px solid rgba(12, 169, 117, 0.25);
          font-size: 0.68rem;
          font-weight: 800;
          padding: 2px 6px;
          border-radius: 6px;
          display: inline-block;
          box-shadow: 0 0 8px rgba(12, 169, 117, 0.1);
        }

        .sort-ico-muted {
          margin-left: 4px;
          opacity: 0.25;
          font-size: 0.65rem;
        }

        .sort-ico-active {
          margin-left: 4px;
          font-size: 0.75rem;
        }

        /* Paginations styling */
        .po-pagination {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 0.78rem;
          color: #78909c;
          font-weight: 700;
          margin-top: auto;
          border-top: 1px solid rgba(178, 223, 219, 0.3);
          padding-top: 10px;
        }

        .pagination-size {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .size-select-glass {
          border: 1px solid rgba(178, 223, 219, 0.6);
          background-color: rgba(255, 255, 255, 0.8);
          border-radius: 6px;
          padding: 2px 6px;
          outline: none;
          color: #0b4a4b;
          font-weight: 700;
          cursor: pointer;
        }

        .pagination-nav {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .nav-btn-circle {
          width: 26px;
          height: 26px;
          border-radius: 50%;
          border: 1px solid rgba(178, 223, 219, 0.6);
          background: #ffffff;
          color: #0b4a4b;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .nav-btn-circle:hover:not(:disabled) {
          background-color: #e0f2f1;
          border-color: var(--primary, #008080);
          color: var(--primary, #008080);
        }

        .nav-btn-circle:disabled {
          color: #cfd8dc;
          border-color: #cfd8dc;
          cursor: not-allowed;
          opacity: 0.6;
        }

        .no-data-msg {
          text-align: center;
          color: #90a4ae;
          font-weight: 700;
          padding: 4rem 0;
          font-size: 0.85rem;
        }
      `}</style>

      {/* Title */}
      <h3 className="po-mini-table__title">
        <span className="po-title-dot"></span>
        {title}
      </h3>

      {processedStocks.length === 0 ? (
        <div className="no-data-msg">
          <i className="fa-regular fa-folder-open" style={{ fontSize: '1.8rem', marginBottom: '8px', display: 'block', opacity: 0.4 }}></i>
          {emptyMessage}
        </div>
      ) : (
        <div style={{ flex: 1, overflowX: 'auto' }}>
          <table className="mini-table">
            <thead>
              <tr>
                <th onClick={() => handleSort('symbol')}>Name <SortIcon field="symbol" /></th>
                <th onClick={() => handleSort('open')}>Today Open <SortIcon field="open" /></th>
                <th onClick={() => handleSort('close')}>Prev. close <SortIcon field="close" /></th>
                <th onClick={() => handleSort('changePct')}>LTP Chng % <SortIcon field="changePct" /></th>
                <th onClick={() => handleSort('change')}>LTP Chng <SortIcon field="change" /></th>
                <th onClick={() => handleSort('break')}>Prev. Day Break <SortIcon field="break" /></th>
              </tr>
            </thead>
            <tbody>
              {paginatedStocks.map((stock) => {
                const isBreak = stock.break && stock.break !== '-';
                return (
                  <tr key={stock.symbol}>
                    <td>{stock.symbol}</td>
                    <td>{stock.open.toFixed(2)}</td>
                    <td>{stock.close.toFixed(2)}</td>
                    <td>
                      <span className={isAdvancesTable ? 'text-up' : 'text-down'}>
                        {isAdvancesTable ? '+' : ''}{stock.changePct.toFixed(2)}%
                      </span>
                    </td>
                    <td>
                      <span className={isAdvancesTable ? 'text-up' : 'text-down'}>
                        {isAdvancesTable ? '+' : ''}{stock.change.toFixed(2)}
                      </span>
                    </td>
                    <td>
                      {isBreak ? (
                        <span className="break-neon-badge">{stock.break}</span>
                      ) : (
                        '-'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination Footer */}
      <div className="po-pagination">
        <div className="pagination-size">
          <span>Rows:</span>
          <select
            className="size-select-glass"
            value={pageSize}
            onChange={(e) => {
              setPageSize(parseInt(e.target.value, 10));
              setCurrentPage(1);
            }}
          >
            <option value="5">5</option>
            <option value="7">7</option>
            <option value="10">10</option>
          </select>
        </div>

        <div className="pagination-nav">
          <span style={{ marginRight: '6px' }}>{startRow} - {endRow} of {processedStocks.length}</span>
          <button
            className="nav-btn-circle"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            title="Previous Page"
          >
            <i className="fa-solid fa-chevron-left" style={{ fontSize: '0.65rem' }}></i>
          </button>
          <button
            className="nav-btn-circle"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            title="Next Page"
          >
            <i className="fa-solid fa-chevron-right" style={{ fontSize: '0.65rem' }}></i>
          </button>
        </div>
      </div>
    </div>
  );
}
