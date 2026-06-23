import React, {
  useState,
  useEffect,
  useRef
} from 'react';
import { api } from '../../utils/api';
import InlineLimitInput from './InlineLimitInput';

const DEFAULT_COLUMNS = [
  { id: 'checkbox', label: '', className: 'text-center', style: { width: '30px' } },
  { id: 'symbol', label: 'Symbol Name', className: '' },
  { id: 'chart', label: 'Chart', className: 'text-center', style: { width: '50px' } },
  // { id: 'type', label: 'Side', className: 'text-center' },
  { id: 'qty', label: 'Net Qty', className: 'text-end' },
  { id: 'avgPrice', label: 'Avg Price', className: 'text-end' },
  { id: 'ltp', label: 'LTP', className: 'text-end' },
  { id: 'trailingStopLoss', label: 'Trail.SL', className: 'text-end' },
  { id: 'slPrice', label: 'SL', className: 'text-end' },
  { id: 'targetPrice', label: 'Tgt', className: 'text-end' },
  { id: 'slPoint', label: 'SL Pt', className: 'text-end' },
  { id: 'targetPoint', label: 'Tgt Pt', className: 'text-end' },
  { id: 'tradeAmount', label: 'Trade Amount', className: 'text-end' },
  { id: 'realizedPnl', label: 'R. P&L', className: 'text-end' },
  { id: 'unrealizedPnl', label: 'UR. P&L', className: 'text-end' },
  { id: 'totalPnl', label: 'P&L', className: 'text-end' },
  { id: 'action', label: 'Action', className: 'text-center' },
  { id: 'buyingPrice', label: 'Buy Price', className: 'text-end' },
  { id: 'buyingQty', label: 'Buy Qty', className: 'text-end' },
  { id: 'sellingPrice', label: 'Sell Price', className: 'text-end' },
  { id: 'sellingQty', label: 'Sell Qty', className: 'text-end' },
  { id: 'product', label: 'Product', className: 'text-center' }
];

const COL_MIN_WIDTHS = {
  checkbox: 30,
  symbol: 200,
  chart: 50,
  // type: 50,
  qty: 70,
  avgPrice: 80,
  ltp: 80,
  trailingStopLoss: 130,
  slPrice: 130,
  targetPrice: 130,
  slPoint: 80,
  targetPoint: 95,
  tradeAmount: 110,
  realizedPnl: 95,
  unrealizedPnl: 95,
  totalPnl: 95,
  action: 130,
  buyingPrice: 100,
  buyingQty: 100,
  sellingPrice: 100,
  sellingQty: 100,
  product: 80
};

const DEFAULT_COL_WIDTHS = (() => {
  const widths = {};
  DEFAULT_COLUMNS.forEach(col => {
    if (col.id === 'checkbox') {
      widths[col.id] = COL_MIN_WIDTHS[col.id] || 30;
    } else {
      const labelStr = col.label || '';
      const calculatedWidth = labelStr.length * 9 + 35;
      widths[col.id] = Math.max(COL_MIN_WIDTHS[col.id] || 60, Math.ceil(calculatedWidth));
    }
  });
  return widths;
})();

const loadCleanedPositionsColIds = () => {
  const saved = localStorage.getItem('terminal_positions_cols');
  if (saved) {
    try {
      let orderIds = JSON.parse(saved);
      if (Array.isArray(orderIds)) {
        orderIds = orderIds.filter(id => id !== 'setSl' && id !== 'setTarget');
        if (!orderIds.includes('trailingStopLoss')) {
          const idx = orderIds.indexOf('slPrice');
          if (idx !== -1) {
            orderIds.splice(idx, 0, 'trailingStopLoss');
          } else {
            orderIds.push('trailingStopLoss');
          }
        }
        if (!orderIds.includes('chart')) {
          const idx = orderIds.indexOf('symbol');
          if (idx !== -1) {
            orderIds.splice(idx + 1, 0, 'chart');
          } else {
            orderIds.push('chart');
          }
        }
        const finalIds = orderIds.filter(id => DEFAULT_COLUMNS.some(c => c.id === id));
        if (finalIds.length === DEFAULT_COLUMNS.length) {
          return finalIds;
        }
      }
    } catch (e) {
      console.error('Failed to parse saved positions columns order:', e);
    }
  }
  return DEFAULT_COLUMNS.map(c => c.id);
};


function Positions({
  positions = [],
  onRefresh,
  onExitPosition,
  onAddMoreQuantity,
  portalFontSize = 13.5,
  visibleColumns,
  resetTrigger,
  isPaper = false,
  theme = 'dark',
  onSelectChart
}) {

  const [livePositions, setLivePositions] = useState([]);

  const stats = React.useMemo(() => {
    let active = 0;
    let completed = 0;

    positions.forEach(p => {
      const isClosed = !p.qty || Number(p.qty) === 0;
      if (isClosed) {
        completed++;
      } else {
        active++;
      }
    });

    return {
      total: positions.length,
      active,
      completed
    };
  }, [positions]);

  const [ratPositionIds, setRatPositionIds] = useState(() => {
    try {
      const saved = localStorage.getItem('touchx_rat_position_ids');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem('touchx_rat_position_ids');
      setRatPositionIds(saved ? JSON.parse(saved) : []);
    } catch (e) { }
  }, [positions]);

  const [columns, setColumns] = useState(() => {
    const ids = loadCleanedPositionsColIds();
    return ids.map(id => DEFAULT_COLUMNS.find(c => c.id === id)).filter(Boolean);
  });

  const [persistedColIds, setPersistedColIds] = useState(() => {
    return loadCleanedPositionsColIds();
  });

  const currentIds = columns.map(c => c.id);
  const isOrderChanged = JSON.stringify(currentIds) !== JSON.stringify(persistedColIds);

  const handleSaveOrder = () => {
    localStorage.setItem('terminal_positions_cols', JSON.stringify(currentIds));
    setPersistedColIds(currentIds);
  };

  const handleRevertOrder = () => {
    const reverted = persistedColIds
      .map(id => DEFAULT_COLUMNS.find(c => c.id === id))
      .filter(Boolean);
    setColumns(reverted);
  };

  useEffect(() => {
    const ids = loadCleanedPositionsColIds();
    const loaded = ids.map(id => DEFAULT_COLUMNS.find(c => c.id === id)).filter(Boolean);
    setColumns(loaded);
    setPersistedColIds(loaded.map(c => c.id));

    const savedWidths = localStorage.getItem('terminal_positions_col_widths');
    if (savedWidths) {
      try {
        setColWidths(JSON.parse(savedWidths));
      } catch (e) { }
    } else {
      setColWidths(DEFAULT_COL_WIDTHS);
    }
  }, [visibleColumns, resetTrigger]);

  const [colWidths, setColWidths] = useState(() => {
    const saved = localStorage.getItem('terminal_positions_col_widths');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved positions column widths:', e);
      }
    }
    return DEFAULT_COL_WIDTHS;
  });

  const handleUpdatePositionLimit = async (position, field, value) => {
    if (value > 0) {
      const ltp = parseFloat(position.ltp) || parseFloat(position.currentPrice) || 0.0;
      if (ltp > 0) {
        if (field === 'SL') {
          if (position.type === 'BUY' && value >= ltp) {
            return { success: false, error: `Stop Loss (${value}) must be lesser than Last Traded Price (${ltp.toFixed(2)})` };
          }
          if (position.type === 'SELL' && value <= ltp) {
            return { success: false, error: `Stop Loss (${value}) must be greater than Last Traded Price (${ltp.toFixed(2)})` };
          }
        } else if (field === 'TARGET') {
          if (position.type === 'BUY' && value <= ltp) {
            return { success: false, error: `Target (${value}) must be greater than Last Traded Price (${ltp.toFixed(2)})` };
          }
          if (position.type === 'SELL' && value >= ltp) {
            return { success: false, error: `Target (${value}) must be lesser than Last Traded Price (${ltp.toFixed(2)})` };
          }
        }
      }
    }

    try {
      const payload = {
        is_paper: isPaper
      };
      if (field === 'SL') {
        payload.sl_price = value;
      } else if (field === 'TARGET') {
        payload.target_price = value;
      } else if (field === 'TRAILING_SL') {
        payload.trailing_sl = value;
      }

      const res = await api.post(`/api/v1/trading/positions/${position.id}/sl-target`, payload);
      if (res && res.success) {
        if (onRefresh) {
          onRefresh().catch(err => console.error("Error refreshing positions in background:", err));
        }
        return { success: true };
      } else {
        console.error("Failed to update limit:", res);
        return { success: false, error: res?.message || "Failed to update limit in backend." };
      }
    } catch (err) {
      console.error("Error updating position limit:", err);
      return { success: false, error: err.message || "Error updating position limit." };
    }
  };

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
        localStorage.setItem('terminal_positions_col_widths', JSON.stringify(updated));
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

  useEffect(() => {
    const reversed = [...positions].reverse();
    const live = [];
    const closed = [];

    for (const pos of reversed) {
      const isClosed = !pos.qty || Number(pos.qty) === 0;
      if (isClosed) {
        closed.push(pos);
      } else {
        live.push(pos);
      }
    }

    setLivePositions([...live, ...closed]);
  }, [positions]);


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

  const renderCell = (col, pos) => {
    const tradeAmount = (pos.qty || 0) * (pos.avgPrice || 0);
    const buyingPrice = (pos.buyAvg !== undefined && pos.buyAvg !== null) ? pos.buyAvg : (pos.type === 'BUY' ? pos.avgPrice : 0);
    const buyingQty = (pos.buyQty !== undefined && pos.buyQty !== null) ? pos.buyQty : (pos.type === 'BUY' ? pos.qty : 0);
    const sellingPrice = (pos.sellAvg !== undefined && pos.sellAvg !== null) ? pos.sellAvg : (pos.type === 'SELL' ? pos.avgPrice : 0);
    const sellingQty = (pos.sellQty !== undefined && pos.sellQty !== null) ? pos.sellQty : (pos.type === 'SELL' ? pos.qty : 0);

    const style = { ...getColStyle(col), ...cellStyle };
    const isClosed = !pos.qty || Number(pos.qty) === 0;
    const isRat = ratPositionIds.includes(pos.id);

    switch (col.id) {
      case 'checkbox':
        return (
          <td key={col.id} className="text-center" style={style}>
            <input type="checkbox" className="form-check-input" style={{ borderRadius: '2px', borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }} />
          </td>
        );
      case 'symbol':
        return (
          <td key={col.id} className="fw-bold" style={{ color: 'var(--text)', ...style }}>
            {pos.symbol}
          </td>
        );
      case 'chart':
        return (
          <td key={col.id} className="text-center" style={style}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (onSelectChart) {
                  onSelectChart(pos.symbol, null, null, null, pos.securityId);
                }
              }}
              title="Open Position Option Chart"
              className="btn p-0 border-0 d-inline-flex align-items-center justify-content-center"
              style={{
                background: 'transparent',
                color: 'var(--blue)',
                cursor: 'pointer',
                fontSize: `${portalFontSize + 1}px`,
                transition: 'transform 0.15s ease, color 0.15s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.2)';
                e.currentTarget.style.color = 'var(--primary)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)';
                e.currentTarget.style.color = 'var(--blue)';
              }}
            >
              <i className="bi bi-graph-up"></i>
            </button>
          </td>
        );
      // case 'type':
      //   return (
      //     <td key={col.id} className="text-center" style={style}>
      //       <span
      //         className="fw-bold"
      //         style={{ color: pos.type === 'BUY' ? 'var(--green)' : 'var(--red)' }}
      //       >
      //         {pos.type}
      //       </span>
      //     </td>
      //   );
      case 'qty':
        return <td key={col.id} className="text-end fw-semibold" style={style}>{pos.qty}</td>;
      case 'avgPrice':
        return <td key={col.id} className="text-end" style={style}>{(pos.avgPrice || 0).toFixed(2)}</td>;
      case 'ltp':
        return (
          <td key={col.id} className="text-end" style={style}>
            {(pos.ltp !== undefined && pos.ltp !== null ? pos.ltp : (pos.currentPrice !== undefined && pos.currentPrice !== null ? pos.currentPrice : 0.0)).toFixed(2)}
          </td>
        );
      case 'tradeAmount':
        return <td key={col.id} className="text-end" style={style}>{tradeAmount.toFixed(2)}</td>;

      case 'realizedPnl': {
        const val = parseFloat(pos.realizedPnl) || 0;
        const colorClass = val > 0 ? 'pnl-positive' : val < 0 ? 'pnl-negative' : 'pnl-zero';
        return (
          <td key={col.id} className="text-end fw-semibold" style={style}>
            <span>{val.toFixed(2)}</span>
          </td>
        );
      }
      case 'unrealizedPnl': {
        const val = parseFloat(pos.unrealizedPnl) || 0;
        const colorClass = val > 0 ? 'pnl-positive' : val < 0 ? 'pnl-negative' : 'pnl-zero';
        return (
          <td key={col.id} className="text-end fw-semibold" style={style}>
            <span>{val.toFixed(2)}</span>
          </td>
        );
      }
      case 'totalPnl': {
        const rPnl = parseFloat(pos.realizedPnl) || 0;
        const urPnl = parseFloat(pos.unrealizedPnl) || 0;
        const totalPnl = pos.pnl !== undefined ? parseFloat(pos.pnl) : rPnl + urPnl;
        const colorClass = totalPnl > 0 ? 'pnl-positive' : totalPnl < 0 ? 'pnl-negative' : 'pnl-zero';
        return (
          <td key={col.id} className="text-end fw-bold" style={style}>
            <span className={colorClass}>{totalPnl.toFixed(2)}</span>
          </td>
        );
      }
      case 'action':
        return (
          <td key={col.id} className="text-center" style={style}>
            {isClosed ? (
              <span
                style={{
                  fontSize: `${portalFontSize - 2}px`,
                  color: 'var(--text-muted)',
                  opacity: 0.6,
                  fontWeight: '600',
                  letterSpacing: '0.5px',
                  textTransform: 'uppercase'
                }}
              >
                Closed
              </span>
            ) : (
              <div className="d-flex align-items-center justify-content-center gap-1">
                {!isRat && (
                  <button
                    onClick={() => onAddMoreQuantity(pos.id)}
                    className="btn py-0.5 px-2 fw-bold transition-all"
                    style={{
                      fontSize: `${portalFontSize - 1}px`,
                      color: 'var(--green)',
                      border: 'none',
                      backgroundColor: 'transparent',
                      borderRadius: '4px',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'rgba(16, 185, 129, 0.08)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    +Buy
                  </button>
                )}
                <button
                  onClick={() => onExitPosition(pos.id, pos.symbol)}
                  className="btn py-0.5 px-2 fw-bold transition-all"
                  style={{
                    fontSize: `${portalFontSize - 1}px`,
                    color: 'var(--red)',
                    border: 'none',
                    backgroundColor: 'transparent',
                    borderRadius: '4px',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  Exit
                </button>
              </div>
            )}
          </td>
        );
      case 'buyingPrice':
        return (
          <td key={col.id} className="text-end fw-semibold text-muted" style={{ color: 'var(--text-muted)', ...style }}>
            {buyingPrice > 0 ? `${buyingPrice.toFixed(2)}` : '0.00'}
          </td>
        );
      case 'buyingQty':
        return <td key={col.id} className="text-end fw-semibold text-muted" style={{ color: 'var(--text-muted)', ...style }}>{buyingQty}</td>;
      case 'sellingPrice':
        return (
          <td key={col.id} className="text-end fw-semibold text-muted" style={{ color: 'var(--text-muted)', ...style }}>
            {sellingPrice > 0 ? `${sellingPrice.toFixed(2)}` : '0.00'}
          </td>
        );
      case 'sellingQty':
        return <td key={col.id} className="text-end fw-semibold text-muted" style={{ color: 'var(--text-muted)', ...style }}>{sellingQty}</td>;
      case 'product':
        return (
          <td key={col.id} className="text-center fw-bold text-secondary" style={{ fontSize: `${portalFontSize - 3}px`, color: 'var(--text-muted)', ...style, textTransform: 'uppercase' }}>
            {pos.product || 'MIS'}
          </td>
        );
      case 'trailingStopLoss':
        return (
          <td key={col.id} className="text-end" style={{ ...style, overflow: 'visible', position: 'relative' }}>
            <InlineLimitInput
              value={pos.trailingSL}
              startValue={2.00}
              onSave={(val) => handleUpdatePositionLimit(pos, 'TRAILING_SL', val)}
              onClear={() => handleUpdatePositionLimit(pos, 'TRAILING_SL', 0)}
              portalFontSize={portalFontSize}
              disabled={isClosed}
            />
          </td>
        );
      case 'slPrice':
        return (
          <td key={col.id} className="text-end" style={{ ...style, overflow: 'visible', position: 'relative' }}>
            <InlineLimitInput
              value={pos.slPrice}
              startValue={pos.avgPrice}
              onSave={(val) => handleUpdatePositionLimit(pos, 'SL', val)}
              onClear={() => handleUpdatePositionLimit(pos, 'SL', 0)}
              portalFontSize={portalFontSize}
              disabled={isClosed}
              showRrAssistant={true}
              position={pos}
              isPaper={isPaper}
              onRefresh={onRefresh}
            />
          </td>
        );
      case 'targetPrice':
        return (
          <td key={col.id} className="text-end" style={{ ...style, overflow: 'visible', position: 'relative' }}>
            <InlineLimitInput
              value={pos.targetPrice}
              startValue={pos.avgPrice}
              onSave={(val) => handleUpdatePositionLimit(pos, 'TARGET', val)}
              onClear={() => handleUpdatePositionLimit(pos, 'TARGET', 0)}
              portalFontSize={portalFontSize}
              disabled={isClosed}
            />
          </td>
        );
      case 'slPoint': {
        const slPoint = pos.slPrice > 0 && pos.avgPrice > 0
          ? (pos.type === 'BUY' ? (pos.avgPrice - pos.slPrice) : (pos.slPrice - pos.avgPrice))
          : 0;
        return (
          <td key={col.id} className="text-end fw-semibold text-muted" style={{ color: 'var(--text-muted)', ...style }}>
            {slPoint !== 0 ? slPoint.toFixed(2) : '-'}
          </td>
        );
      }
      case 'targetPoint': {
        const targetPoint = pos.targetPrice > 0 && pos.avgPrice > 0
          ? (pos.type === 'BUY' ? (pos.targetPrice - pos.avgPrice) : (pos.avgPrice - pos.targetPrice))
          : 0;
        return (
          <td key={col.id} className="text-end fw-semibold text-muted" style={{ color: 'var(--text-muted)', ...style }}>
            {targetPoint !== 0 ? targetPoint.toFixed(2) : '-'}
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
    <div>
      <style>{`
        input.no-spinner::-webkit-outer-spin-button,
        input.no-spinner::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        input.no-spinner {
          -moz-appearance: textfield;
        }
        .positions-table th {
          font-size: ${Math.max(10, portalFontSize - 3)}px !important;
        }
        .positions-table .pnl-positive {
          color: var(--green, #0ca975) !important;
        }
        .positions-table .pnl-negative {
          color: var(--red, #d66c6c) !important;
        }
        .positions-table .pnl-zero {
          color: var(--text, #78909c) !important;
        }
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translate(-50%, 6px);
          }
          to {
            opacity: 1;
            transform: translate(-50%, 0);
          }
        }
        @keyframes fadeInUpPortal {
          from {
            opacity: 0;
            transform: translate(-50%, calc(-100% + 6px));
          }
          to {
            opacity: 1;
            transform: translate(-50%, -100%);
          }
        }
      `}</style>
      <div
        className="d-flex align-items-center flex-wrap gap-3 mb-1"
        style={{
          fontSize: '12.5px',
          color: 'var(--text-muted, #64748b)',
          paddingLeft: '4px'
        }}
      >
        <div className="d-flex align-items-center gap-1">
          <span>Total Positions :</span>
          <span className="fw-bold" style={{ color: 'var(--text, #1e293b)' }}>{stats.total}</span>
        </div>
        <div className="d-flex align-items-center gap-1">
          <span>Active :</span>
          <span className="fw-bold text-success">{stats.active}</span>
        </div>
        <div className="d-flex align-items-center gap-1">
          <span>Completed :</span>
          <span className="fw-bold text-secondary">{stats.completed}</span>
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
          className="table table-hover align-middle mb-0 text-start positions-table"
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
            {livePositions.map((pos) => (
              <tr key={pos.id} style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                {displayColumns.map(col => renderCell(col, pos))}
              </tr>
            ))}
            {Array.from({ length: Math.max(0, 15 - positions.length) }).map((_, index) => (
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

export default React.memo(Positions);

