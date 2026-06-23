import React, { useState } from 'react';

function formatErrorMessage(msg) {
  if (!msg) return "";

  // 1. If it's a JSON string, try to parse it
  try {
    const parsed = JSON.parse(msg);
    if (parsed && typeof parsed === 'object') {
      return parsed.errorMessage || parsed.message || JSON.stringify(parsed);
    }
  } catch (e) {
    // Continue to check for JSON substring
  }

  // 2. If it's a string containing JSON substring (like "Dhan order placement failed: 400 - {...}")
  const jsonStart = msg.indexOf('{');
  const jsonEnd = msg.lastIndexOf('}');
  if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
    try {
      const jsonSub = msg.substring(jsonStart, jsonEnd + 1);
      const parsed = JSON.parse(jsonSub);
      if (parsed && typeof parsed === 'object') {
        return parsed.errorMessage || parsed.message || msg;
      }
    } catch (err) {
      // Fall through
    }
  }

  return msg;
}

const DEFAULT_COLUMNS = [
  { id: 'symbol', label: 'Symbol Name', className: '' },
  { id: 'order_type', label: 'Type', className: 'text-center' },
  { id: 'type', label: 'Side', className: 'text-center' },
  { id: 'qty', label: 'Qty', className: 'text-end' },
  { id: 'remaining_qty', label: 'Rem Qty', className: 'text-end' },
  { id: 'price', label: 'Order Price', className: 'text-end' },
  { id: 'traded_price', label: 'Traded Price', className: 'text-end' },
  { id: 'trigger_price', label: 'Trigger Price', className: 'text-end' },
  { id: 'status', label: 'Status', className: 'text-center' },
  { id: 'time', label: 'Time/Date', className: 'text-center' },
  { id: 'id', label: 'Order Id', className: 'text-center' },
  { id: 'message', label: 'Error Msg.', className: 'text-center' },
  { id: 'action', label: 'Action', className: 'text-center' }
];

const COL_MIN_WIDTHS = {
  checkbox: 40,
  symbol: 200,
  order_type: 100,
  type: 90,
  qty: 80,
  remaining_qty: 80,
  price: 100,
  traded_price: 110,
  trigger_price: 110,
  status: 110,
  time: 110,
  id: 135,
  message: 100,
  action: 85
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

function OrderBook({ orders = [], onRefresh, portalFontSize = 14, visibleColumns, onCancelOrder, resetTrigger }) {
  const [hoveredMsg, setHoveredMsg] = useState(null);

  const stats = React.useMemo(() => {
    let pending = 0;
    let executed = 0;
    let rejected = 0;
    let cancelled = 0;

    orders.forEach(o => {
      const status = (o.status || '').toUpperCase();
      if (status === 'COMPLETE' || status === 'FILLED' || status === 'TRADED') {
        executed++;
      } else if (status === 'PENDING' || status === 'OPEN' || status === 'SUBMITTED' || status === 'TRANSIT') {
        pending++;
      } else if (status === 'REJECTED' || status === 'FAILED') {
        rejected++;
      } else if (status === 'CANCELLED' || status === 'EXPIRED') {
        cancelled++;
      }
    });

    return {
      total: orders.length,
      pending,
      executed,
      rejected,
      cancelled
    };
  }, [orders]);

  const filteredOrders = React.useMemo(() => {
    return orders.filter(o => {
      if (o.status === 'REJECTED' && o.message) {
        const msg = o.message.toLowerCase();
        if (/\bip\b/i.test(msg) || msg.includes('ip_') || msg.includes('whitelisted') || msg.includes('ip address')) {
          return false;
        }
      }
      return true;
    });
  }, [orders]);

  const sortedOrders = React.useMemo(() => {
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
    return [...filteredOrders].sort((a, b) => parseTime(b.time) - parseTime(a.time));
  }, [filteredOrders]);
  const [columns, setColumns] = useState(() => {
    const saved = localStorage.getItem('terminal_orderbook_cols');
    if (saved) {
      try {
        const orderIds = JSON.parse(saved);
        const defaultIds = DEFAULT_COLUMNS.map(c => c.id);
        const filteredSaved = orderIds.filter(id => defaultIds.includes(id));
        const missingIds = defaultIds.filter(id => !filteredSaved.includes(id));
        const mergedIds = [...filteredSaved, ...missingIds];
        const ordered = mergedIds
          .map(id => DEFAULT_COLUMNS.find(c => c.id === id))
          .filter(Boolean);
        if (ordered.length === DEFAULT_COLUMNS.length) {
          return ordered;
        }
      } catch (e) {
        console.error('Failed to parse saved orderbook columns order:', e);
      }
    }
    return DEFAULT_COLUMNS;
  });

  const [persistedColIds, setPersistedColIds] = useState(() => {
    const saved = localStorage.getItem('terminal_orderbook_cols');
    if (saved) {
      try {
        const orderIds = JSON.parse(saved);
        const defaultIds = DEFAULT_COLUMNS.map(c => c.id);
        const filteredSaved = orderIds.filter(id => defaultIds.includes(id));
        const missingIds = defaultIds.filter(id => !filteredSaved.includes(id));
        const mergedIds = [...filteredSaved, ...missingIds];
        if (mergedIds.length === DEFAULT_COLUMNS.length) {
          return mergedIds;
        }
      } catch (e) { }
    }
    return DEFAULT_COLUMNS.map(c => c.id);
  });

  const currentIds = columns.map(c => c.id);
  const isOrderChanged = JSON.stringify(currentIds) !== JSON.stringify(persistedColIds);

  const handleSaveOrder = () => {
    localStorage.setItem('terminal_orderbook_cols', JSON.stringify(currentIds));
    setPersistedColIds(currentIds);
  };

  const handleRevertOrder = () => {
    const reverted = persistedColIds
      .map(id => DEFAULT_COLUMNS.find(c => c.id === id))
      .filter(Boolean);
    setColumns(reverted);
  };

  React.useEffect(() => {
    const saved = localStorage.getItem('terminal_orderbook_cols');
    let loaded = DEFAULT_COLUMNS;
    if (saved) {
      try {
        const orderIds = JSON.parse(saved);
        const defaultIds = DEFAULT_COLUMNS.map(c => c.id);
        const filteredSaved = orderIds.filter(id => defaultIds.includes(id));
        const missingIds = defaultIds.filter(id => !filteredSaved.includes(id));
        const mergedIds = [...filteredSaved, ...missingIds];
        const ordered = mergedIds
          .map(id => DEFAULT_COLUMNS.find(c => c.id === id))
          .filter(Boolean);
        if (ordered.length === DEFAULT_COLUMNS.length) {
          loaded = ordered;
        }
      } catch (e) { }
    }
    setColumns(loaded);
    setPersistedColIds(loaded.map(c => c.id));

    const savedWidths = localStorage.getItem('terminal_orderbook_col_widths');
    if (savedWidths) {
      try {
        setColWidths(JSON.parse(savedWidths));
      } catch (e) { }
    } else {
      setColWidths(DEFAULT_COL_WIDTHS);
    }
  }, [visibleColumns, resetTrigger]);

  const [colWidths, setColWidths] = useState(() => {
    const saved = localStorage.getItem('terminal_orderbook_col_widths');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved orderbook column widths:', e);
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
      overflow: col.id === 'message' ? 'visible' : 'hidden',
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
        localStorage.setItem('terminal_orderbook_col_widths', JSON.stringify(updated));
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

  const renderCell = (col, o) => {
    const style = { ...getColStyle(col), ...cellStyle };
    switch (col.id) {
      case 'checkbox':
        return (
          <td key={col.id} className="text-center" style={style}>
            <input type="checkbox" className="form-check-input" style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }} />
          </td>
        );
      case 'symbol':
        return <td key={col.id} className="fw-bold" style={{ color: 'var(--text)', ...style }}>{o.symbol}</td>;
      case 'order_type':
        const oType = o.order_type || 'LIMIT';
        let typeColor = 'var(--text)';
        const normalizedType = oType.toUpperCase();
        if (normalizedType === 'LIMIT') {
          typeColor = 'var(--blue)';
        } else if (normalizedType === 'MARKET') {
          typeColor = '#9333ea'; // Premium purple
        } else if (normalizedType.includes('SL') || normalizedType.includes('STOP')) {
          typeColor = '#f97316'; // Stop Loss orange
        } else if (normalizedType === 'LIMIT-LTP') {
          typeColor = 'var(--primary)';
        } else if (normalizedType === 'ENTRY-ZONE') {
          typeColor = '#6366f1'; // Entry Zone indigo
        }
        return (
          <td key={col.id} className="text-center fw-semibold" style={style}>
            <span style={{ color: typeColor }}>{oType}</span>
          </td>
        );
      case 'type':
        return (
          <td key={col.id} className="text-center" style={style}>
            <span
              className="fw-bold"
              style={{ color: o.type === 'BUY' ? 'var(--green)' : 'var(--red)' }}
            >
              {o.type}
            </span>
          </td>
        );
      case 'qty':
        return <td key={col.id} className="text-end fw-semibold" style={style}>{o.qty}</td>;
      case 'remaining_qty':
        return <td key={col.id} className="text-end" style={style}>{o.remaining_qty ?? 0}</td>;
      case 'price':
        return <td key={col.id} className="text-end" style={style}>{(o.price ?? 0).toFixed(2)}</td>;
      case 'traded_price':
        return (
          <td key={col.id} className="text-end" style={style}>
            {(o.traded_price !== undefined && o.traded_price !== null ? o.traded_price : 0.0).toFixed(2)}
          </td>
        );
      case 'trigger_price':
        return (
          <td key={col.id} className="text-end" style={style}>
            {(o.trigger_price !== undefined && o.trigger_price !== null ? o.trigger_price : 0.0).toFixed(2)}
          </td>
        );
      case 'status':
        const oStatus = o.status || '';
        let statusColor = 'var(--text)';
        const normalizedStatus = oStatus.toUpperCase();
        if (normalizedStatus === 'COMPLETE' || normalizedStatus === 'FILLED') {
          statusColor = 'var(--green)';
        } else if (normalizedStatus === 'REJECTED' || normalizedStatus === 'FAILED') {
          statusColor = 'var(--red)';
        } else if (normalizedStatus === 'CANCELLED' || normalizedStatus === 'EXPIRED') {
          statusColor = 'var(--text-muted)';
        } else if (normalizedStatus === 'PENDING' || normalizedStatus === 'OPEN') {
          statusColor = '#ffb020'; // Amber yellow
        } else if (normalizedStatus === 'SUBMITTED') {
          statusColor = 'var(--primary)';
        } else if (normalizedStatus === 'TRANSIT') {
          statusColor = 'var(--blue)';
        } else {
          statusColor = '#ff8a65'; // Fallback orange
        }
        return (
          <td key={col.id} className="text-center fw-bold" style={style}>
            <span style={{ color: statusColor }}>{oStatus}</span>
          </td>
        );
      case 'time':
        return <td key={col.id} className="text-center text-secondary" style={{ color: 'var(--text-muted)', ...style }}>{o.time}</td>;
      case 'id':
        return <td key={col.id} className="text-center text-secondary" style={{ color: 'var(--text-muted)', ...style }}>{o.id}</td>;
      case 'message': {
        const isCompleteOrFilled = o.status?.toUpperCase() === 'COMPLETE' || o.status?.toUpperCase() === 'FILLED';
        return (
          <td
            key={col.id}
            className="text-center text-secondary"
            style={style}
          >
            {o.message && !isCompleteOrFilled ? (
              <span
                style={{
                  color: 'var(--text)',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  fontWeight: '500'
                }}
                onMouseEnter={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setHoveredMsg({
                    message: o.message,
                    rect: {
                      top: rect.top,
                      left: rect.left,
                      width: rect.width,
                      height: rect.height
                    }
                  });
                }}
                onMouseLeave={() => setHoveredMsg(null)}
              >
                Error Msg
              </span>
            ) : (
              <span className="text-secondary opacity-50">-</span>
            )}
          </td>
        );
      }
      case 'action':
        const isOpenOrder = o.status === 'PENDING' || o.status === 'SUBMITTED' || o.status === 'TRANSIT';
        return (
          <td key={col.id} className="text-center" style={style}>
            {isOpenOrder ? (
              <button
                className="btn btn-sm btn-outline-danger px-2 py-0 fw-bold"
                style={{ fontSize: '11px', borderRadius: '4px', height: '20px', lineHeight: '18px', padding: '0 8px' }}
                onClick={() => onCancelOrder && onCancelOrder(o.id)}
              >
                Cancel
              </button>
            ) : (
              <span className="text-muted" style={{ fontSize: '11px' }}>-</span>
            )}
          </td>
        );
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
      <div 
        className="d-flex align-items-center flex-wrap gap-3 mb-1"
        style={{ 
          fontSize: '12.5px', 
          color: 'var(--text-muted, #64748b)',
          paddingLeft: '4px'
        }}
      >
        <div className="d-flex align-items-center gap-1">
          <span>Total Orders :</span>
          <span className="fw-bold" style={{ color: 'var(--text, #1e293b)' }}>{stats.total}</span>
        </div>
        <div className="d-flex align-items-center gap-1">
          <span>Pending :</span>
          <span className="fw-bold text-warning">{stats.pending}</span>
        </div>
        <div className="d-flex align-items-center gap-1">
          <span>Executed :</span>
          <span className="fw-bold text-success">{stats.executed}</span>
        </div>
        <div className="d-flex align-items-center gap-1">
          <span>Rejected :</span>
          <span className="fw-bold text-danger">{stats.rejected}</span>
        </div>
        <div className="d-flex align-items-center gap-1">
          <span>Cancelled :</span>
          <span className="fw-bold text-secondary">{stats.cancelled}</span>
        </div>
      </div>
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
            {sortedOrders.map((o) => (
              <tr key={o.id} style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                {displayColumns.map(col => renderCell(col, o))}
              </tr>
            ))}
            {Array.from({ length: Math.max(0, 15 - sortedOrders.length) }).map((_, index) => (
              <tr key={`empty-${index}`} style={{ borderBottom: '1px solid var(--border)', height: emptyRowHeight }}>
                {displayColumns.map(col => renderEmptyCell(col))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hoveredMsg && (
        <div
          style={{
            position: 'fixed',
            top: `${hoveredMsg.rect.top - 8}px`,
            left: `${hoveredMsg.rect.left + hoveredMsg.rect.width / 2}px`,
            transform: 'translate(-50%, -100%)',
            backgroundColor: '#0f172a',
            color: '#f8fafc',
            border: '1px solid #334155',
            padding: '6px 10px',
            borderRadius: '4px',
            fontSize: '13px',
            boxShadow: 'var(--shadow)',
            zIndex: 9999999,
            whiteSpace: 'normal',
            wordBreak: 'break-word',
            width: '240px',
            textAlign: 'left',
            pointerEvents: 'none',
          }}
        >
          <div className="fw-bold mb-1" style={{ color: '#f8fafc', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          </div>
          <div style={{ color: '#f8fafc', fontSize: '13px' }}>
            {formatErrorMessage(hoveredMsg.message)}
          </div>

          <div
            style={{
              position: 'absolute',
              top: '100%',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '0',
              height: '0',
              borderLeft: '5px solid transparent',
              borderRight: '5px solid transparent',
              borderTop: '5px solid #334155',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: 'calc(100% - 1.5px)',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '0',
              height: '0',
              borderLeft: '5px solid transparent',
              borderRight: '5px solid transparent',
              borderTop: '5px solid #0f172a',
            }}
          />
        </div>
      )}
    </div>
  );
}

export default React.memo(OrderBook);
