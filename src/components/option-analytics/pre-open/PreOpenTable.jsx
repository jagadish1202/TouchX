import React, { useState, useMemo } from 'react';

export default function PreOpenTable({ stocks, searchSymbol }) {
  const [sortField, setSortField] = useState('changePct');
  const [sortDirection, setSortDirection] = useState('desc');

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const sortedStocks = useMemo(() => {
    const filtered = stocks.filter(stock => 
      stock.symbol.toUpperCase().includes(searchSymbol.toUpperCase())
    );

    return [...filtered].sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      // Handle string comparison for symbol
      if (typeof valA === 'string') {
        return sortDirection === 'asc' 
          ? valA.localeCompare(valB) 
          : valB.localeCompare(valA);
      }

      // Handle numbers
      return sortDirection === 'asc' ? valA - valB : valB - valA;
    });
  }, [stocks, searchSymbol, sortField, sortDirection]);

  const SortIcon = ({ field }) => {
    if (sortField !== field) return <i className="fa-solid fa-sort sort-icon-muted"></i>;
    return sortDirection === 'asc' 
      ? <i className="fa-solid fa-sort-up sort-icon-active"></i>
      : <i className="fa-solid fa-sort-down sort-icon-active"></i>;
  };

  return (
    <div className="pre-open-table-container">
      <style>{`
        .pre-open-table-container {
          background: rgba(255, 255, 255, 0.85);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(178, 223, 219, 0.6);
          border-radius: 12px;
          padding: 1.25rem;
          box-shadow: 0 4px 15px rgba(0, 128, 128, 0.04);
          overflow-x: auto;
        }

        .po-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.85rem;
          color: #37474f;
        }

        .po-table th {
          background-color: rgba(224, 242, 241, 0.5);
          color: #0b4a4b;
          font-weight: 800;
          text-align: right;
          padding: 10px 14px;
          border-bottom: 2px solid rgba(178, 223, 219, 0.8);
          cursor: pointer;
          user-select: none;
          white-space: nowrap;
        }

        .po-table th:first-child {
          text-align: left;
        }

        .po-table th:hover {
          background-color: rgba(224, 242, 241, 0.8);
        }

        .po-table td {
          padding: 10px 14px;
          border-bottom: 1px solid rgba(178, 223, 219, 0.3);
          text-align: right;
          font-weight: 600;
          font-family: 'DM Sans', sans-serif;
        }

        .po-table td:first-child {
          text-align: left;
          font-family: inherit;
        }

        .po-table tr:hover {
          background-color: rgba(224, 242, 241, 0.25);
        }

        .po-symbol-cell {
          display: flex;
          flex-direction: column;
        }

        .po-sym-name {
          font-weight: 800;
          color: #0b4a4b;
        }

        .po-sym-desc {
          font-size: 0.7rem;
          color: #78909c;
          margin-top: 1px;
        }

        .po-badge {
          font-size: 0.75rem;
          font-weight: 700;
          padding: 3px 8px;
          border-radius: 4px;
          display: inline-block;
        }

        .sort-icon-muted {
          margin-left: 6px;
          opacity: 0.3;
          font-size: 0.75rem;
        }

        .sort-icon-active {
          margin-left: 6px;
          color: var(--primary, #008080);
          font-size: 0.75rem;
        }

        .po-empty-state {
          text-align: center;
          padding: 2.5rem;
          color: #78909c;
          font-weight: 600;
        }
      `}</style>

      {sortedStocks.length === 0 ? (
        <div className="po-empty-state">
          <i className="fa-regular fa-folder-open" style={{ fontSize: '2rem', marginBottom: '8px', display: 'block', opacity: 0.5 }}></i>
          No matching stocks found for "{searchSymbol}"
        </div>
      ) : (
        <table className="po-table">
          <thead>
            <tr>
              <th onClick={() => handleSort('symbol')}>Symbol <SortIcon field="symbol" /></th>
              <th onClick={() => handleSort('prevClose')}>Prev. Close (₹) <SortIcon field="prevClose" /></th>
              <th onClick={() => handleSort('iep')}>IEP Price (₹) <SortIcon field="iep" /></th>
              <th onClick={() => handleSort('change')}>Change (₹) <SortIcon field="change" /></th>
              <th onClick={() => handleSort('changePct')}>% Change <SortIcon field="changePct" /></th>
              <th onClick={() => handleSort('quantity')}>Final Qty <SortIcon field="quantity" /></th>
              <th onClick={() => handleSort('valueLakhs')}>Value (Lakhs) <SortIcon field="valueLakhs" /></th>
            </tr>
          </thead>
          <tbody>
            {sortedStocks.map((stock) => {
              const isPositive = stock.change >= 0;
              const badgeBg = isPositive ? 'rgba(12, 169, 117, 0.1)' : 'rgba(214, 108, 108, 0.1)';
              const badgeColor = isPositive ? '#0ca975' : '#d66c6c';

              return (
                <tr key={stock.symbol}>
                  <td>
                    <div className="po-symbol-cell">
                      <span className="po-sym-name">{stock.symbol}</span>
                      <span className="po-sym-desc">{stock.name}</span>
                    </div>
                  </td>
                  <td>₹{stock.prevClose.toFixed(2)}</td>
                  <td style={{ color: '#0b4a4b' }}>₹{stock.iep.toFixed(2)}</td>
                  <td style={{ color: badgeColor }}>
                    {isPositive ? '+' : ''}{stock.change.toFixed(2)}
                  </td>
                  <td>
                    <span 
                      className="po-badge"
                      style={{ backgroundColor: badgeBg, color: badgeColor }}
                    >
                      {isPositive ? '+' : ''}{stock.changePct.toFixed(2)}%
                    </span>
                  </td>
                  <td>{stock.quantity.toLocaleString()}</td>
                  <td>₹{stock.valueLakhs.toLocaleString()}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
