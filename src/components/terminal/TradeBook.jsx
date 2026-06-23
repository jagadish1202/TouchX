import React, { useState } from 'react';

const DEFAULT_COLUMNS = [
  { id: 'id', label: 'Trade ID', className: '' },
  { id: 'symbol', label: 'Symbol Name', className: '' },
  { id: 'type', label: 'Side', className: '' },
  { id: 'qty', label: 'Qty', className: 'text-end' },
  { id: 'price', label: 'Avg Price', className: 'text-end' },
  { id: 'totalAmount', label: 'Total Amount', className: 'text-end' },
  { id: 'time', label: 'Execution Time', className: 'text-center' }
];

const COL_MIN_WIDTHS = {
  checkbox: 40,
  id: 100,
  symbol: 100,
  type: 50,
  qty: 50,
  price: 90,
  totalAmount: 80,
  time: 80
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

function TradeBook({ trades = [], portalFontSize = 14, visibleColumns, resetTrigger }) {
  const sortedTrades = React.useMemo(() => {
    const parseTime = (timeStr) => {
      if (!timeStr) return 0;
      const d = Date.parse(timeStr);
      if (!isNaN(d)) return d;
      const match = timeStr.match(/(\d+):(\d+):(\d+)\s*(AM|PM)/i);
      if (match) {
        let hours = parseInt(match[1], 10);
        const minutes = parseInt(match[2], 10);
        const seconds = parseInt(match[3], 10);
        const ampm = match[4].toUpperCase();
        if (ampm === 'PM' && hours < 12) hours += 12;
        if (ampm === 'AM' && hours === 12) hours = 0;
        return hours * 3600 + minutes * 60 + seconds;
      }
      return 0;
    };
    return [...trades].sort((a, b) => parseTime(b.time) - parseTime(a.time));
  }, [trades]);

  const [columns, setColumns] = useState(() => {
    const saved = localStorage.getItem('terminal_tradebook_cols');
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
        console.error('Failed to parse saved tradebook columns order:', e);
      }
    }
    return DEFAULT_COLUMNS;
  });

  const [persistedColIds, setPersistedColIds] = useState(() => {
    const saved = localStorage.getItem('terminal_tradebook_cols');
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
    localStorage.setItem('terminal_tradebook_cols', JSON.stringify(currentIds));
    setPersistedColIds(currentIds);
  };

  const handleRevertOrder = () => {
    const reverted = persistedColIds
      .map(id => DEFAULT_COLUMNS.find(c => c.id === id))
      .filter(Boolean);
    setColumns(reverted);
  };

  React.useEffect(() => {
    const saved = localStorage.getItem('terminal_tradebook_cols');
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

    const savedWidths = localStorage.getItem('terminal_tradebook_col_widths');
    if (savedWidths) {
      try {
        setColWidths(JSON.parse(savedWidths));
      } catch (e) {}
    } else {
      setColWidths(DEFAULT_COL_WIDTHS);
    }
  }, [visibleColumns, resetTrigger]);

  const [colWidths, setColWidths] = useState(() => {
    const saved = localStorage.getItem('terminal_tradebook_col_widths');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved tradebook column widths:', e);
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
        localStorage.setItem('terminal_tradebook_col_widths', JSON.stringify(updated));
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

  const renderCell = (col, t) => {
    const style = { ...getColStyle(col), ...cellStyle };

    switch (col.id) {
      case 'checkbox':
        return (
          <td key={col.id} className="text-center" style={style}>
            <input type="checkbox" className="form-check-input" style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }} />
          </td>
        );
      case 'id':
        return <td key={col.id} className="text-secondary" style={{ fontFamily: 'monospace', color: 'var(--text-muted)', ...style }}>{t.id}</td>;
      case 'symbol':
        return <td key={col.id} className="fw-bold" style={{ color: 'var(--text)', ...style }}>{t.symbol}</td>;
      case 'type':
        return (
          <td key={col.id} style={style}>
            <span
              className="fw-bold"
              style={{ color: t.type === 'BUY' ? 'var(--green)' : 'var(--red)' }}
            >
              {t.type}
            </span>
          </td>
        );
      case 'qty':
        return <td key={col.id} className="text-end fw-semibold" style={style}>{t.qty}</td>;
      case 'price':
        return <td key={col.id} className="text-end" style={style}>{t.price.toFixed(2)}</td>;
      case 'totalAmount':
        return <td key={col.id} className="text-end fw-semibold" style={style}>{(t.qty * t.price).toFixed(2)}</td>;
      case 'time':
        return <td key={col.id} className="text-center text-secondary" style={{ color: 'var(--text-muted)', ...style }}>{t.time}</td>;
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
        className="table table-hover align-middle mb-0 text-start"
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
          {sortedTrades.map((t) => (
            <tr key={t.id} style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
              {displayColumns.map(col => renderCell(col, t))}
            </tr>
          ))}
          {Array.from({ length: Math.max(0, 15 - sortedTrades.length) }).map((_, index) => (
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

export default React.memo(TradeBook);

