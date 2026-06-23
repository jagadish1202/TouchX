import React, { useRef, useEffect, useState } from 'react';
import OptionChainRow from './OptionChainRow';
import { COLUMN_LABELS, DEFAULT_COL_WIDTHS, COL_MIN_WIDTHS } from './constants';

function OptionChainTable({
  symbol,
  processedData,
  underlyingData,
  callColumnLayout,
  setCallColumnLayout,
  putColumnLayout,
  setPutColumnLayout,
  onSelectOption,
  selectedExpiry,
  onOpenSettings,
  maxHeight = 'calc(100vh - 140px)'
}) {
  const tableContainerRef = useRef(null);
  const lastScrolledRef = useRef({ symbol: '', expiry: '' });

  // Column width states
  const [callColWidths, setCallColWidths] = useState(() => {
    try {
      const saved = localStorage.getItem('touchx_option_chain_call_widths');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to load call col widths:', e);
    }
    return {};
  });

  const [putColWidths, setPutColWidths] = useState(() => {
    try {
      const saved = localStorage.getItem('touchx_option_chain_put_widths');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to load put col widths:', e);
    }
    return {};
  });

  const [strikeColWidth, setStrikeColWidth] = useState(() => {
    try {
      const saved = localStorage.getItem('touchx_option_chain_strike_width');
      if (saved) return parseInt(saved, 10);
    } catch (e) {
      console.warn('Failed to load strike col width:', e);
    }
    return DEFAULT_COL_WIDTHS.strike;
  });

  // Drag and Drop States for column headers
  const [draggedColIdx, setDraggedColIdx] = useState(null);
  const [dragOverColIdx, setDragOverColIdx] = useState(null);
  const [draggedSide, setDraggedSide] = useState(null); // 'CALL' | 'PUT'

  const handleColDragStart = (e, index, side) => {
    setDraggedColIdx(index);
    setDraggedSide(side);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleColDragOver = (e, index, side) => {
    e.preventDefault();
    if (draggedSide !== side) return; // Prevent dragging across CALL/PUT sides
    if (draggedColIdx !== index && dragOverColIdx !== index) {
      setDragOverColIdx(index);
    }
  };

  const handleColDrop = (e, index, side) => {
    e.preventDefault();
    if (draggedSide !== side) return;
    if (draggedColIdx === null || draggedColIdx === index) return;

    if (side === 'CALL') {
      const newLayout = [...callColumnLayout];
      const [removed] = newLayout.splice(draggedColIdx, 1);
      newLayout.splice(index, 0, removed);
      setCallColumnLayout(newLayout);
    } else {
      const newLayout = [...putColumnLayout];
      const [removed] = newLayout.splice(draggedColIdx, 1);
      newLayout.splice(index, 0, removed);
      setPutColumnLayout(newLayout);
    }
  };

  const handleColDragEnd = () => {
    setDraggedColIdx(null);
    setDragOverColIdx(null);
    setDraggedSide(null);
  };

  // Drag resizing handlers
  const handleCallResizeStart = (e, colId) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const minW = COL_MIN_WIDTHS[colId] || 50;
    const startWidth = Math.max(minW, callColWidths[colId] !== undefined ? callColWidths[colId] : (DEFAULT_COL_WIDTHS[colId] || 80));

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const newWidth = Math.max(minW, startWidth + deltaX);
      setCallColWidths(prev => {
        const updated = { ...prev, [colId]: newWidth };
        localStorage.setItem('touchx_option_chain_call_widths', JSON.stringify(updated));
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

  const handlePutResizeStart = (e, colId) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const minW = COL_MIN_WIDTHS[colId] || 50;
    const startWidth = Math.max(minW, putColWidths[colId] !== undefined ? putColWidths[colId] : (DEFAULT_COL_WIDTHS[colId] || 80));

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const newWidth = Math.max(minW, startWidth + deltaX);
      setPutColWidths(prev => {
        const updated = { ...prev, [colId]: newWidth };
        localStorage.setItem('touchx_option_chain_put_widths', JSON.stringify(updated));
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

  const handleStrikeResizeStart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const minW = COL_MIN_WIDTHS.strike || 60;
    const startWidth = Math.max(minW, strikeColWidth);

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const newWidth = Math.max(minW, startWidth + deltaX);
      setStrikeColWidth(newWidth);
      localStorage.setItem('touchx_option_chain_strike_width', newWidth.toString());
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  // Get inline styles for columns
  const getCallColStyle = (colId) => {
    const minW = COL_MIN_WIDTHS[colId] || 50;
    const w = Math.max(minW, callColWidths[colId] !== undefined ? callColWidths[colId] : (DEFAULT_COL_WIDTHS[colId] || 80));
    return {
      width: `${w}px`,
      minWidth: `${w}px`
    };
  };

  const getPutColStyle = (colId) => {
    const minW = COL_MIN_WIDTHS[colId] || 50;
    const w = Math.max(minW, putColWidths[colId] !== undefined ? putColWidths[colId] : (DEFAULT_COL_WIDTHS[colId] || 80));
    return {
      width: `${w}px`,
      minWidth: `${w}px`
    };
  };

  const getStrikeColStyle = () => {
    const minW = COL_MIN_WIDTHS.strike || 60;
    const w = Math.max(minW, strikeColWidth);
    return {
      width: `${w}px`,
      minWidth: `${w}px`
    };
  };



  // Auto-scroll to center the ATM strike or Spot Price row on load/expiry selection
  useEffect(() => {
    if (!processedData || !processedData.rows || processedData.rows.length === 0) return;

    // Skip scrolling if we already scrolled for this symbol + expiry
    if (lastScrolledRef.current.symbol === symbol && lastScrolledRef.current.expiry === selectedExpiry) {
      return;
    }

    const timer = setTimeout(() => {
      if (!tableContainerRef.current) return;
      const targetRow = tableContainerRef.current.querySelector('.bg-strike-atm') ||
        tableContainerRef.current.querySelector('.spot-row');
      if (targetRow) {
        targetRow.scrollIntoView({ block: 'center', behavior: 'auto' });
        lastScrolledRef.current = { symbol, expiry: selectedExpiry };
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [processedData, symbol, selectedExpiry]);

  // Column count calculation
  const sideColSpan = callColumnLayout.length;
  const peSideColSpan = putColumnLayout.length;

  const thStyle = {
    backgroundColor: 'var(--bg-soft)',
    padding: '5px 6px',
    fontSize: '10.5px',
    fontWeight: '700',
    letterSpacing: '0.3px',
    whiteSpace: 'nowrap',
    borderBottom: '2px solid var(--border)',
    userSelect: 'none'
  };

  const getDragOverClass = (index, side) => {
    if (draggedSide !== side || dragOverColIdx !== index) return '';
    return draggedColIdx > index ? 'drag-over-left' : 'drag-over-right';
  };

  const underlyingLtp = underlyingData?.ltp || (processedData && processedData.underlyingValue) || 0;
  const underlyingClose = underlyingData?.close || underlyingLtp;
  const underlyingChange = underlyingLtp - underlyingClose;
  const isChangePositive = underlyingChange >= 0;

  const renderSpotRow = () => {
    const spotColor = isChangePositive ? 'var(--green)' : 'var(--red)';

    return (
      <tr key="spot-price-row" className="spot-row" style={{ height: '0px', lineHeight: '0px' }}>
        {/* Call side dashed line */}
        <td
          colSpan={sideColSpan}
          style={{
            padding: 0,
            border: 'none',
            height: '0px',
            lineHeight: '0px',
            position: 'relative',
            backgroundColor: 'transparent'
          }}
        >
          <div
            style={{
              position: 'absolute',
              bottom: '0px',
              left: '0px',
              right: '0px',
              borderBottom: `1px dashed ${spotColor}`,
              opacity: 0.8,
              zIndex: 9
            }}
          ></div>
        </td>

        {/* Middle Spot Badge */}
        <td
          style={{
            padding: 0,
            border: 'none',
            height: '0px',
            lineHeight: '0px',
            position: 'relative',
            backgroundColor: 'transparent',
            zIndex: 10
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: '0px',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              backgroundColor: spotColor,
              color: '#ffffff',
              padding: '3px 10px',
              borderRadius: '5px',
              fontWeight: '800',
              fontSize: '13.5px',
              whiteSpace: 'nowrap',
              boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
              zIndex: 11,
              lineHeight: '1.3'
            }}
          >
            {underlyingLtp.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </td>

        {/* Put side dashed line */}
        <td
          colSpan={peSideColSpan}
          style={{
            padding: 0,
            border: 'none',
            height: '0px',
            lineHeight: '0px',
            position: 'relative',
            backgroundColor: 'transparent'
          }}
        >
          <div
            style={{
              position: 'absolute',
              bottom: '0px',
              left: '0px',
              right: '0px',
              borderBottom: `1px dashed ${spotColor}`,
              opacity: 0.8,
              zIndex: 9
            }}
          ></div>
        </td>
      </tr>
    );
  };

  // Find where to render the spot row in the table
  const renderRows = () => {
    if (!processedData || !processedData.rows || processedData.rows.length === 0) {
      return (
        <tr>
          <td colSpan={sideColSpan + peSideColSpan + 1} className="text-center py-4 text-muted">
            No option chain data available for the selected contract.
          </td>
        </tr>
      );
    }

    const isAscending = processedData.rows.length >= 2 &&
      processedData.rows[processedData.rows.length - 1].strike > processedData.rows[0].strike;

    let spotRowIndex = -1;
    if (underlyingLtp > 0) {
      if (isAscending) {
        spotRowIndex = processedData.rows.findIndex(r => r.strike > underlyingLtp);
      } else {
        spotRowIndex = processedData.rows.findIndex(r => r.strike < underlyingLtp);
      }
    }

    const rowsJSX = [];
    let spotRendered = false;

    processedData.rows.forEach((row, index) => {
      if (index === spotRowIndex && !spotRendered) {
        rowsJSX.push(renderSpotRow());
        spotRendered = true;
      }

      rowsJSX.push(
        <OptionChainRow
          key={`row-${index}`}
          row={row}
          index={index}
          atMoneyStrike={processedData.atMoneyStrike}
          callColumnLayout={callColumnLayout}
          putColumnLayout={putColumnLayout}
          callColWidths={callColWidths}
          putColWidths={putColWidths}
          strikeColWidth={strikeColWidth}
          underlyingValue={underlyingLtp}
          symbol={symbol}
          selectedExpiry={selectedExpiry}
          onSelectOption={onSelectOption}
        />
      );
    });

    if (!spotRendered && underlyingLtp > 0) {
      if (isAscending && underlyingLtp > processedData.rows[processedData.rows.length - 1].strike) {
        rowsJSX.push(renderSpotRow());
      } else if (!isAscending && underlyingLtp > processedData.rows[0].strike) {
        rowsJSX.unshift(renderSpotRow());
      }
    }

    return rowsJSX;
  };

  return (
    <div ref={tableContainerRef} className="table-responsive" style={{ maxHeight, overflowY: 'auto', overflowX: 'auto', border: '1px solid var(--border)', borderRadius: '6px' }}>
      <table className="table table-sm table-bordered text-center align-middle mb-0 option-chain-table"
        style={{
          fontSize: '12px',
          tableLayout: 'fixed'
        }}
      >
        <colgroup>
          {callColumnLayout.map((colId) => {
            const minW = COL_MIN_WIDTHS[colId] || 50;
            const w = Math.max(minW, callColWidths[colId] !== undefined ? callColWidths[colId] : (DEFAULT_COL_WIDTHS[colId] || 80));
            return <col key={`col-call-${colId}`} style={{ width: `${w}px` }} />;
          })}
          <col style={{ width: `${Math.max(COL_MIN_WIDTHS.strike || 60, strikeColWidth)}px` }} />
          {putColumnLayout.map((colId) => {
            const minW = COL_MIN_WIDTHS[colId] || 50;
            const w = Math.max(minW, putColWidths[colId] !== undefined ? putColWidths[colId] : (DEFAULT_COL_WIDTHS[colId] || 80));
            return <col key={`col-put-${colId}`} style={{ width: `${w}px` }} />;
          })}
        </colgroup>
        <thead style={{ backgroundColor: 'var(--bg-soft)', color: 'var(--text)', fontWeight: '700', position: 'sticky', top: 0, zIndex: 10 }}>
          <tr style={{ backgroundColor: 'var(--bg-soft)' }}>
            {sideColSpan > 0 && (
              <th colSpan={sideColSpan} className="border-bottom-0 py-2 text-success" style={{ backgroundColor: 'var(--bg-soft)', fontSize: '12px', letterSpacing: '1px' }}>
                <div className="d-flex align-items-center justify-content-center gap-2">
                  <span>CALL</span>
                </div>
              </th>
            )}
            <th
              rowSpan="2"
              className="align-middle border-bottom-0"
              style={{
                ...thStyle,
                position: 'relative',
                fontSize: '11px',
                ...getStrikeColStyle()
              }}
            >
              <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: '6px' }}>
                Strike
              </span>
              <div
                onMouseDown={handleStrikeResizeStart}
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
            </th>
            {peSideColSpan > 0 && (
              <th colSpan={peSideColSpan} className="border-bottom-0 py-2 text-danger" style={{ backgroundColor: 'var(--bg-soft)', fontSize: '12px', letterSpacing: '1px' }}>
                <div className="d-flex align-items-center justify-content-center gap-2">
                  <span>PUT</span>
                </div>
              </th>
            )}
          </tr>
          <tr style={{ backgroundColor: 'var(--bg-soft)' }}>
            {/* === CALLS sub-headers === */}
            {callColumnLayout.map((colId, index) => {
              const label = COLUMN_LABELS[colId] || colId;
              const isDragged = draggedSide === 'CALL' && draggedColIdx === index;
              const isDragOver = draggedSide === 'CALL' && dragOverColIdx === index;

              return (
                <th
                  key={`call-header-${index}`}
                  draggable
                  onDragStart={(e) => handleColDragStart(e, index, 'CALL')}
                  onDragOver={(e) => handleColDragOver(e, index, 'CALL')}
                  onDragEnd={handleColDragEnd}
                  onDrop={(e) => handleColDrop(e, index, 'CALL')}
                  className={getDragOverClass(index, 'CALL')}
                  style={{
                    ...thStyle,
                    position: 'relative',
                    cursor: (draggedSide === 'CALL' && draggedColIdx === index) ? 'grabbing' : 'grab',
                    opacity: isDragged ? 0.4 : 1,
                    backgroundColor: isDragOver ? 'rgba(0, 128, 128, 0.08)' : thStyle.backgroundColor,
                    transition: draggedColIdx !== null ? 'none' : 'all 0.15s ease',
                    ...getCallColStyle(colId)
                  }}
                >
                  <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: '6px' }}>
                    {label}
                  </span>
                  <div
                    onMouseDown={(e) => handleCallResizeStart(e, colId)}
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
                </th>
              );
            })}

            {/* === PUTS sub-headers === */}
            {putColumnLayout.map((colId, index) => {
              const label = COLUMN_LABELS[colId] || colId;
              const isDragged = draggedSide === 'PUT' && draggedColIdx === index;
              const isDragOver = draggedSide === 'PUT' && dragOverColIdx === index;

              return (
                <th
                  key={`put-header-${index}`}
                  draggable
                  onDragStart={(e) => handleColDragStart(e, index, 'PUT')}
                  onDragOver={(e) => handleColDragOver(e, index, 'PUT')}
                  onDragEnd={handleColDragEnd}
                  onDrop={(e) => handleColDrop(e, index, 'PUT')}
                  className={getDragOverClass(index, 'PUT')}
                  style={{
                    ...thStyle,
                    position: 'relative',
                    cursor: (draggedSide === 'PUT' && draggedColIdx === index) ? 'grabbing' : 'grab',
                    opacity: isDragged ? 0.4 : 1,
                    backgroundColor: isDragOver ? 'rgba(0, 128, 128, 0.08)' : thStyle.backgroundColor,
                    transition: draggedColIdx !== null ? 'none' : 'all 0.15s ease',
                    ...getPutColStyle(colId)
                  }}
                >
                  <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: '6px' }}>
                    {label}
                  </span>
                  <div
                    onMouseDown={(e) => handlePutResizeStart(e, colId)}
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
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {renderRows()}
        </tbody>
      </table>
    </div>
  );
}

export default React.memo(OptionChainTable);
