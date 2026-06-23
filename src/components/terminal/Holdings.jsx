import React, { useState } from 'react';

const DEFAULT_COLUMNS = [
  { id: 'symbol', label: 'Symbol Name', className: '' },
  { id: 'qty', label: 'Quantity', className: 'text-end' },
  { id: 'avgPrice', label: 'Avg Price', className: 'text-end' },
  { id: 'ltp', label: 'LTP', className: 'text-end' },
  { id: 'currentValue', label: 'Current Value', className: 'text-end' },
  { id: 'pnl', label: 'Profit / Loss', className: 'text-end' }
];

const COL_MIN_WIDTHS = {
  checkbox: 40,
  symbol: 150,
  qty: 80,
  avgPrice: 90,
  ltp: 90,
  currentValue: 80,
  pnl: 80
};

const DEFAULT_COL_WIDTHS = (() => {
  const widths = {};
  DEFAULT_COLUMNS.forEach(col => {
    if (col.id === 'checkbox') {
      widths[col.id] = COL_MIN_WIDTHS[col.id] || 40;
    } else {
      const labelStr = col.label || '';
      const calculatedWidth = labelStr.length * 9 + 35;
      widths[col.id] = Math.max(COL_MIN_WIDTHS[col.id] || 60, Math.ceil(calculatedWidth));
    }
  });
  return widths;
})();

function Holdings({ holdings = [], portalFontSize = 14, visibleColumns, resetTrigger }) {
  const sortedHoldings = React.useMemo(() => {
    return [...holdings].reverse();
  }, [holdings]);

  const [columns, setColumns] = useState(() => {
    const saved = localStorage.getItem('terminal_holdings_cols');
    if (saved) {
      try {
        const orderIds = JSON.parse(saved);
        const ordered = orderIds
          .map(id => DEFAULT_COLUMNS.find(c => c.id === id))
          .filter(Boolean);
        if (ordered.length === DEFAULT_COLUMNS.length) {
          return ordered;
        }
      } catch (e) {
        console.error('Failed to parse saved holdings columns order:', e);
      }
    }
    return DEFAULT_COLUMNS;
  });

  const [persistedColIds, setPersistedColIds] = useState(() => {
    const saved = localStorage.getItem('terminal_holdings_cols');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.length === DEFAULT_COLUMNS.length) return parsed;
      } catch (e) {}
    }
    return DEFAULT_COLUMNS.map(c => c.id);
  });

  const currentIds = columns.map(c => c.id);
  const isOrderChanged = JSON.stringify(currentIds) !== JSON.stringify(persistedColIds);

  const handleSaveOrder = () => {
    localStorage.setItem('terminal_holdings_cols', JSON.stringify(currentIds));
    setPersistedColIds(currentIds);
  };

  const handleRevertOrder = () => {
    const reverted = persistedColIds
      .map(id => DEFAULT_COLUMNS.find(c => c.id === id))
      .filter(Boolean);
    setColumns(reverted);
  };

  React.useEffect(() => {
    const saved = localStorage.getItem('terminal_holdings_cols');
    let loaded = DEFAULT_COLUMNS;
    if (saved) {
      try {
        const orderIds = JSON.parse(saved);
        const ordered = orderIds
          .map(id => DEFAULT_COLUMNS.find(c => c.id === id))
          .filter(Boolean);
        if (ordered.length === DEFAULT_COLUMNS.length) {
          loaded = ordered;
        }
      } catch (e) {}
    }
    setColumns(loaded);
    setPersistedColIds(loaded.map(c => c.id));

    const savedWidths = localStorage.getItem('terminal_holdings_col_widths');
    if (savedWidths) {
      try {
        setColWidths(JSON.parse(savedWidths));
      } catch (e) {}
    } else {
      setColWidths(DEFAULT_COL_WIDTHS);
    }
  }, [visibleColumns, resetTrigger]);

  const [colWidths, setColWidths] = useState(() => {
    const saved = localStorage.getItem('terminal_holdings_col_widths');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved holdings column widths:', e);
      }
    }
    return DEFAULT_COL_WIDTHS;
  });

  const getColStyle = (col) => {
    const minW = COL_MIN_WIDTHS[col.id] || 60;
    const w = Math.max(minW, colWidths[col.id] !== undefined ? colWidths[col.id] : (DEFAULT_COL_WIDTHS[col.id] || 100));
    return {
      ...col.style,
      width: `${w}px`,
      minWidth: `${w}px`,
      maxWidth: `${w}px`,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    };
  };

  const handleResizeStart = (e, colId) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const minW = COL_MIN_WIDTHS[colId] || 60;
    const startWidth = Math.max(minW, colWidths[colId] !== undefined ? colWidths[colId] : (DEFAULT_COL_WIDTHS[colId] || 100));

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const newWidth = Math.max(minW, startWidth + deltaX);
      setColWidths(prev => {
        const updated = { ...prev, [colId]: newWidth };
        localStorage.setItem('terminal_holdings_col_widths', JSON.stringify(updated));
        return updated;
      });
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  // Filter columns by visibility settings
  const displayColumns = visibleColumns
    ? columns.filter(c => c.id === 'checkbox' || visibleColumns.includes(c.id))
    : columns;

  const [draggedColIndex, setDraggedColIndex] = useState(null);
  const [dragOverColIndex, setDragOverColIndex] = useState(null);

  const paddingVal = portalFontSize <= 12 ? '1px' : portalFontSize >= 15 ? '3px' : '2px';
  const paddingHorizontalVal = portalFontSize <= 12 ? '3px' : portalFontSize >= 15 ? '6px' : '4px';
  const cellStyle = {
    paddingTop: paddingVal,
    paddingBottom: paddingVal,
    paddingLeft: paddingHorizontalVal,
    paddingRight: paddingHorizontalVal
  };
  const emptyRowHeight = portalFontSize <= 12 ? '20px' : portalFontSize >= 15 ? '30px' : '25px';

  const handleDragStart = (e, index) => {
    setDraggedColIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    if (draggedColIndex !== index && dragOverColIndex !== index) {
      setDragOverColIndex(index);
    }
  };

  const handleDrop = (e, index) => {
    e.preventDefault();
    if (draggedColIndex === null || draggedColIndex === index) return;

    const newCols = [...columns];
    const [removed] = newCols.splice(draggedColIndex, 1);
    newCols.splice(index, 0, removed);

    setColumns(newCols);
  };

  const handleDragEnd = () => {
    setDraggedColIndex(null);
    setDragOverColIndex(null);
  };

  const renderCell = (col, h) => {
    const currentVal = h.qty * (h.currentPrice ?? 0);
    const pnlColor = h.pnl >= 0 ? 'var(--green)' : 'var(--red)';
    const style = { ...getColStyle(col), ...cellStyle };

    switch (col.id) {
      case 'checkbox':
        return (
          <td key={col.id} className="text-center" style={style}>
            <input type="checkbox" className="form-check-input" style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }} />
          </td>
        );
      case 'symbol':
        return <td key={col.id} className="fw-bold" style={{ color: 'var(--text)', ...style }}>{h.symbol}</td>;
      case 'qty':
        return <td key={col.id} className="text-end fw-semibold" style={style}>{h.qty}</td>;
      case 'avgPrice':
        return <td key={col.id} className="text-end" style={style}>{h.avgPrice.toFixed(2)}</td>;
      case 'ltp':
        return (
          <td key={col.id} className="text-end" style={style}>
            {(h.ltp !== undefined && h.ltp !== null ? h.ltp : (h.currentPrice !== undefined && h.currentPrice !== null ? h.currentPrice : 0.0)).toFixed(2)}
          </td>
        );
      case 'currentValue':
        return <td key={col.id} className="text-end fw-semibold" style={style}>{currentVal.toFixed(2)}</td>;
      case 'pnl': {
        const val = h.pnl ?? 0;
        const colorClass = val > 0 ? 'pnl-positive' : val < 0 ? 'pnl-negative' : 'pnl-zero';
        return (
          <td key={col.id} className="text-end fw-bold" style={style}>
            <span className={colorClass}>{val.toFixed(2)}</span>
          </td>
        );
      }
      default:
        return null;
    }
  };

  const renderEmptyCell = (col) => {
    const style = { ...getColStyle(col), ...cellStyle };
    if (col.id === 'checkbox') {
      return (
        <td key={col.id} className="text-center" style={style}>
          <input type="checkbox" className="form-check-input" disabled style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)', opacity: 0.15, pointerEvents: 'none' }} />
        </td>
      );
    }
    return <td key={col.id} style={style}>&nbsp;</td>;
  };

  return (
    <div className="w-100">
      <style>{`
        .holdings-table .pnl-positive {
          color: var(--green, #0ca975) !important;
        }
        .holdings-table .pnl-negative {
          color: var(--red, #d66c6c) !important;
        }
        .holdings-table .pnl-zero {
          color: var(--text, #78909c) !important;
        }
      `}</style>
      {isOrderChanged && (
        <div 
          className="d-flex align-items-center justify-content-between p-2 mb-2 rounded border"
          style={{ 
            backgroundColor: 'var(--bg-soft, rgba(30, 41, 59, 0.5))', 
            borderColor: 'var(--border)',
            animation: 'fadeIn 0.2s ease'
          }}
        >
          <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            <i className="fa-solid fa-circle-info me-2 text-info"></i>
            Column positions rearranged. Do you want to save this layout?
          </span>
          <div className="d-flex gap-2">
            <button 
              onClick={handleRevertOrder}
              className="btn py-1 px-3 fw-bold transition-all"
              style={{
                fontSize: '12px',
                color: 'var(--text-muted)',
                border: '1px solid var(--border)',
                backgroundColor: 'transparent',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--bg-soft)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              Revert
            </button>
            <button 
              onClick={handleSaveOrder}
              className="btn py-1 px-3 fw-bold transition-all"
              style={{
                fontSize: '12px',
                color: '#ffffff',
                border: 'none',
                backgroundColor: 'var(--green)',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#059669';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--green)';
              }}
            >
              Save Column Position
            </button>
          </div>
        </div>
      )}
      <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
      <table
        className="table table-hover align-middle mb-0 text-start holdings-table"
          style={{
            fontSize: `${portalFontSize}px`,
            color: 'var(--text)',
            width: `${displayColumns.reduce((sum, col) => {
              const minW = COL_MIN_WIDTHS[col.id] || 60;
              const w = Math.max(minW, colWidths[col.id] !== undefined ? colWidths[col.id] : (DEFAULT_COL_WIDTHS[col.id] || 100));
              return sum + w;
            }, 0)}px`,
            minWidth: '100%',
            whiteSpace: 'nowrap',
            tableLayout: 'fixed'
          }}
      >
        <thead>
          <tr style={{ borderBottom: '1px solid var(--border)' }}>
            {displayColumns.map((col, idx) => {
              const isCheckbox = col.id === 'checkbox';
              return (
                <th
                  key={col.id}
                  className={col.className}
                  draggable
                  onDragStart={(e) => handleDragStart(e, idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDragEnd={handleDragEnd}
                  onDrop={(e) => handleDrop(e, idx)}
                  style={{
                    position: 'relative',
                    cursor: draggedColIndex === idx ? 'grabbing' : 'grab',
                    userSelect: 'none',
                    opacity: draggedColIndex === idx ? 0.4 : 1,
                    borderLeft: (dragOverColIndex === idx && draggedColIndex > idx) ? '3px solid var(--green)' : undefined,
                    borderRight: (dragOverColIndex === idx && draggedColIndex < idx) ? '3px solid var(--green)' : undefined,
                    backgroundColor: dragOverColIndex === idx ? 'rgba(16, 185, 129, 0.08)' : undefined,
                    transition: draggedColIndex !== null ? 'none' : 'all 0.15s ease',
                    ...getColStyle(col),
                    ...cellStyle
                  }}
                >
                  {isCheckbox ? (
                    <input type="checkbox" className="form-check-input" style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }} />
                  ) : (
                    <>
                      <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: '6px' }}>
                        {col.label}
                      </span>
                      <div
                        onMouseDown={(e) => handleResizeStart(e, col.id)}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          position: 'absolute',
                          top: 0,
                          right: 0,
                          width: '6px',
                          height: '100%',
                          cursor: 'col-resize',
                          zIndex: 10,
                          userSelect: 'none'
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.25)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                      />
                    </>
                  )}
                  {dragOverColIndex === idx && draggedColIndex !== idx && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '-25px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        backgroundColor: 'var(--green)',
                        color: '#fff',
                        padding: '3px 8px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: '600',
                        whiteSpace: 'nowrap',
                        boxShadow: '0 4px 6px rgba(0, 0, 0, 0.3), 0 1px 3px rgba(0, 0, 0, 0.2)',
                        pointerEvents: 'none',
                        zIndex: 10
                      }}
                    >
                      Pos {idx + 1}
                    </div>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sortedHoldings.map((h) => (
            <tr key={h.id} style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
              {displayColumns.map(col => renderCell(col, h))}
            </tr>
          ))}
          {Array.from({ length: Math.max(0, 15 - sortedHoldings.length) }).map((_, index) => (
            <tr key={`empty-${index}`} style={{ borderBottom: '1px solid var(--border)', height: emptyRowHeight }}>
              {displayColumns.map(col => renderEmptyCell(col))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);
}

export default React.memo(Holdings);

