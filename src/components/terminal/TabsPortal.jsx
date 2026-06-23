import React, { useState, useCallback, useRef, useEffect } from 'react';
import { api } from '../../utils/api';
import OrderBook from './OrderBook';
import TradeBook from './TradeBook';
import Positions from './Positions';
import Holdings from './Holdings';
import Funds from './Funds';
import BasketOrder from './BasketOrder';
import RiskAssist from './RiskAssist';
import ColumnSettingsModal from './ColumnSettingsModal';
import AnalyticsDropdown from './strike/AnalyticsDropdown';
import XdDropdown from './XdDropdown';
import ConfirmActionPopup from './ConfirmActionPopup';
import RefreshButton from './RefreshButton';

// Column definitions per tab (must match DEFAULT_COLUMNS in each component)
const TAB_COLUMNS = {
  ORDERS: [
    { id: 'symbol', label: 'Symbol Name' },
    { id: 'order_type', label: 'Type' },
    { id: 'type', label: 'Side' },
    { id: 'qty', label: 'Qty' },
    { id: 'remaining_qty', label: 'Rem Qty' },
    { id: 'price', label: 'Order Price' },
    { id: 'traded_price', label: 'Traded Price' },
    { id: 'trigger_price', label: 'Trigger Price' },
    { id: 'status', label: 'Status' },
    { id: 'time', label: 'Time/Date' },
    { id: 'id', label: 'Order Id' },
    { id: 'message', label: 'Error Msg.' },
    { id: 'action', label: 'Action' }
  ],
  TRADES: [
    { id: 'id', label: 'Trade ID' },
    { id: 'symbol', label: 'Symbol Name' },
    { id: 'type', label: 'Side' },
    { id: 'qty', label: 'Qty' },
    { id: 'price', label: 'Avg Price' },
    { id: 'totalAmount', label: 'Total Amount' },
    { id: 'time', label: 'Execution Time' }
  ],
  POSITIONS: [
    { id: 'checkbox', label: '' },
    { id: 'symbol', label: 'Symbol Name' },
    { id: 'chart', label: 'Chart' },
    { id: 'type', label: 'S' },
    { id: 'qty', label: 'Net Qty' },
    { id: 'avgPrice', label: 'Avg Price' },
    { id: 'ltp', label: 'LTP' },
    { id: 'tradeAmount', label: 'Trade Amount' },
    { id: 'realizedPnl', label: 'R. P&L' },
    { id: 'unrealizedPnl', label: 'UR. P&L' },
    { id: 'totalPnl', label: 'P&L' },
    { id: 'action', label: 'Action' },
    { id: 'buyingPrice', label: 'Buying Price' },
    { id: 'buyingQty', label: 'Buying Quantity' },
    { id: 'sellingPrice', label: 'Selling Price' },
    { id: 'sellingQty', label: 'Selling Quantity' },
    { id: 'product', label: 'Product' },
    { id: 'trailingStopLoss', label: 'Trailing StopLoss' },
    { id: 'slPrice', label: 'SL' },
    { id: 'targetPrice', label: 'Target' },
    { id: 'slPoint', label: 'SL Point' },
    { id: 'targetPoint', label: 'Target Point' }
  ],
  HOLDINGS: [
    { id: 'symbol', label: 'Symbol Name' },
    { id: 'qty', label: 'Quantity' },
    { id: 'avgPrice', label: 'Avg Price' },
    { id: 'ltp', label: 'LTP' },
    { id: 'currentValue', label: 'Current Value' },
    { id: 'pnl', label: 'Profit / Loss' }
  ]
};

// Tabs that support column settings
const COLUMN_SETTINGS_TABS = ['ORDERS', 'TRADES', 'POSITIONS', 'HOLDINGS'];

// LocalStorage key helper
const getStorageKey = (tab) => `touchx_col_visibility_${tab.toLowerCase()}`;

// Load saved visible columns from localStorage (default: all visible)
function loadVisibleColumns(tab) {
  const key = getStorageKey(tab);
  const saved = localStorage.getItem(key);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      const allIds = (TAB_COLUMNS[tab] || []).filter(c => c.id !== 'checkbox').map(c => c.id);
      const hasAnyNew = allIds.some(id => !parsed.includes(id));
      if (hasAnyNew) {
        const merged = [...parsed, ...allIds.filter(id => !parsed.includes(id))];
        const cleaned = merged.filter(id => allIds.includes(id));
        localStorage.setItem(key, JSON.stringify(cleaned));
        return cleaned;
      }
      return parsed;
    } catch (e) {
      // Corrupted — fallback to all
    }
  }
  // Default: all columns visible (excluding checkbox, which is always visible)
  return (TAB_COLUMNS[tab] || []).filter(c => c.id !== 'checkbox').map(c => c.id);
}

// Default order of select tabs in the portal
const DEFAULT_TAB_ORDER = ['ORDERS', 'TRADES', 'POSITIONS', 'HOLDINGS', 'FUNDS'];

function TabsPortal({
  theme = 'dark',
  orders = [],
  trades = [],
  positions = [],
  holdings = [],
  funds = { cash: 0, collateral: 0, utilised: 0, available: 0 },
  basketOrders = [],
  onCreateBasket = () => { },
  onDeleteBasket = () => { },
  onExecuteBasket = () => { },
  activeBroker = null,
  onExitPosition = () => { },
  onAddMoreQuantity = () => { },
  onRefresh = () => { },
  symbol = 'NIFTY',
  indexLtp = 0,
  onPlaceCustomOrder = null,
  onCancelOrder = () => { },
  onKillSwitch = () => { },
  isKillSwitchActive = false,
  onOptionChain = null,
  onCancelAllOrders = () => { },
  onCloseAllPositions = () => { },
  isPaper = false,
  triggerToast = () => { },
  onSelectChart
}) {
  const [activeTab, setActiveTab] = useState('POSITIONS');
  const [showCancelAllPopup, setShowCancelAllPopup] = useState(false);
  const [showExitAllPopup, setShowExitAllPopup] = useState(false);
  const [hoveredCancel, setHoveredCancel] = useState(false);
  const [hoveredExit, setHoveredExit] = useState(false);

  // Tab reordering state
  const [tabOrder, setTabOrder] = useState(() => {
    const saved = localStorage.getItem('touchx_tab_order');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === DEFAULT_TAB_ORDER.length) {
          const allValid = DEFAULT_TAB_ORDER.every(id => parsed.includes(id));
          if (allValid) return parsed;
        }
      } catch (e) { }
    }
    return DEFAULT_TAB_ORDER;
  });

  const [draggedTabIdx, setDraggedTabIdx] = useState(null);
  const [dragOverTabIdx, setDragOverTabIdx] = useState(null);

  const handleTabDragStart = (e, index) => {
    setDraggedTabIdx(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleTabDragOver = (e, index) => {
    e.preventDefault();
    if (draggedTabIdx !== index && dragOverTabIdx !== index) {
      setDragOverTabIdx(index);
    }
  };

  const handleTabDrop = (e, index) => {
    e.preventDefault();
    if (draggedTabIdx === null || draggedTabIdx === index) return;

    const newOrder = [...tabOrder];
    const [removed] = newOrder.splice(draggedTabIdx, 1);
    newOrder.splice(index, 0, removed);

    setTabOrder(newOrder);
    localStorage.setItem('touchx_tab_order', JSON.stringify(newOrder));
  };

  const handleTabDragEnd = () => {
    setDraggedTabIdx(null);
    setDragOverTabIdx(null);
  };

  const renderTabHeader = (tabId, index) => {
    const isDragged = draggedTabIdx === index;
    const isDragOver = dragOverTabIdx === index;

    const wrapperStyle = {
      display: 'flex',
      alignItems: 'center',
      position: 'relative',
      cursor: draggedTabIdx === index ? 'grabbing' : 'grab',
      opacity: isDragged ? 0.4 : 1,
      borderLeft: (isDragOver && draggedTabIdx > index) ? '2px solid var(--primary)' : undefined,
      borderRight: (isDragOver && draggedTabIdx < index) ? '2px solid var(--primary)' : undefined,
      backgroundColor: isDragOver ? 'rgba(0, 128, 128, 0.08)' : undefined,
      transition: draggedTabIdx !== null ? 'none' : 'all 0.15s ease',
      borderRadius: '4px'
    };

    const dragProps = {
      draggable: true,
      onDragStart: (e) => handleTabDragStart(e, index),
      onDragOver: (e) => handleTabDragOver(e, index),
      onDragEnd: handleTabDragEnd,
      onDrop: (e) => handleTabDrop(e, index)
    };

    switch (tabId) {
      case 'ORDERS':
        return (
          <div key="ORDERS" style={wrapperStyle} {...dragProps}>
            <button style={{ ...getTabHeaderStyle('ORDERS'), paddingRight: '4px' }} onClick={() => setActiveTab('ORDERS')}>
              Order Book
            </button>
            <div
              style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
              onMouseEnter={() => setHoveredCancel(true)}
              onMouseLeave={() => setHoveredCancel(false)}
            >
              <span
                onClick={(e) => { e.stopPropagation(); setShowCancelAllPopup(prev => !prev); }}
                style={{
                  cursor: 'pointer',
                  marginLeft: '1px',
                  marginRight: '6px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  color: '#006eff',
                  opacity: 0.85,
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = 'scale(1.15)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.85'; e.currentTarget.style.transform = 'scale(1)'; }}
              >
                <i className="fa-solid fa-rectangle-xmark" style={{ fontSize: '14px' }}></i>
              </span>

              {hoveredCancel && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    backgroundColor: theme === 'light' ? '#f0f8ff' : '#101c33',
                    color: '#006eff',
                    border: '1.2px solid #006eff',
                    padding: '4px 12px',
                    borderRadius: '6px',
                    fontSize: '10.5px',
                    fontWeight: 'bold',
                    letterSpacing: '0.5px',
                    textTransform: 'uppercase',
                    whiteSpace: 'nowrap',
                    zIndex: 10000,
                    boxShadow: '0 2px 8px rgba(0, 110, 255, 0.15)',
                    pointerEvents: 'none',
                    animation: 'fadeIn 0.12s ease'
                  }}
                >
                  Cancel All Orders
                </div>
              )}
            </div>

            <ConfirmActionPopup
              isOpen={showCancelAllPopup}
              onClose={() => setShowCancelAllPopup(false)}
              onConfirm={onCancelAllOrders}
              title="Confirm Cancel All Orders"
              confirmText="CANCEL ALL"
              confirmColor="#006eff"
              confirmBg="rgba(0, 110, 255, 0.1)"
            />
          </div>
        );
      case 'TRADES':
        return (
          <div key="TRADES" style={wrapperStyle} {...dragProps}>
            <button style={getTabHeaderStyle('TRADES')} onClick={() => setActiveTab('TRADES')}>
              Trade Book
            </button>
          </div>
        );
      case 'POSITIONS':
        return (
          <div key="POSITIONS" style={wrapperStyle} {...dragProps}>
            <button style={{ ...getTabHeaderStyle('POSITIONS'), paddingRight: '4px' }} onClick={() => setActiveTab('POSITIONS')}>
              Positions
            </button>
            <div
              style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
              onMouseEnter={() => setHoveredExit(true)}
              onMouseLeave={() => setHoveredExit(false)}
            >
              <span
                onClick={(e) => { e.stopPropagation(); setShowExitAllPopup(prev => !prev); }}
                style={{
                  cursor: 'pointer',
                  marginLeft: '1px',
                  marginRight: '6px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  color: '#d33b3b',
                  opacity: 0.85,
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = 'scale(1.15)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.85'; e.currentTarget.style.transform = 'scale(1)'; }}
              >
                <i className="fa-solid fa-ban" style={{ fontSize: '13px' }}></i>
              </span>

              {hoveredExit && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    backgroundColor: theme === 'light' ? '#fff5f5' : '#241113',
                    color: '#d33b3b',
                    border: '1.2px solid #d33b3b',
                    padding: '4px 12px',
                    borderRadius: '6px',
                    fontSize: '10.5px',
                    fontWeight: 'bold',
                    letterSpacing: '0.5px',
                    textTransform: 'uppercase',
                    whiteSpace: 'nowrap',
                    zIndex: 10000,
                    boxShadow: '0 2px 8px rgba(211, 59, 59, 0.15)',
                    pointerEvents: 'none',
                    animation: 'fadeIn 0.12s ease'
                  }}
                >
                  Exit All Positions
                </div>
              )}
            </div>

            <ConfirmActionPopup
              isOpen={showExitAllPopup}
              onClose={() => setShowExitAllPopup(false)}
              onConfirm={onCloseAllPositions}
              title="Confirm Exit All Positions"
              confirmText="EXIT ALL"
              confirmColor="#d33b3b"
              confirmBg="rgba(211, 59, 59, 0.1)"
            />
          </div>
        );
      case 'HOLDINGS':
        return (
          <div key="HOLDINGS" style={wrapperStyle} {...dragProps}>
            <button style={getTabHeaderStyle('HOLDINGS')} onClick={() => setActiveTab('HOLDINGS')}>
              Holdings
            </button>
          </div>
        );
      case 'FUNDS':
        return (
          <div key="FUNDS" style={wrapperStyle} {...dragProps}>
            <button style={getTabHeaderStyle('FUNDS')} onClick={() => setActiveTab('FUNDS')}>
              Funds
            </button>
          </div>
        );
      default:
        return null;
    }
  };

  // Column visibility state per tab
  const [visibleColumns, setVisibleColumns] = useState(() => {
    const result = {};
    COLUMN_SETTINGS_TABS.forEach(tab => {
      result[tab] = loadVisibleColumns(tab);
    });
    return result;
  });

  // Column settings modal state
  const [colSettingsOpen, setColSettingsOpen] = useState(false);
  const [colSettingsTab, setColSettingsTab] = useState(null);

  // Settings dropdown menu state
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const settingsMenuRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    if (!settingsMenuOpen) return;
    const handleOutsideClick = (e) => {
      if (settingsMenuRef.current && !settingsMenuRef.current.contains(e.target)) {
        setSettingsMenuOpen(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, [settingsMenuOpen]);

  const handleOpenColSettings = useCallback((tab) => {
    setSettingsMenuOpen(false);
    setColSettingsTab(tab);
    setColSettingsOpen(true);
  }, []);

  const handleSaveColSettings = useCallback((newVisible) => {
    if (!colSettingsTab) return;
    setVisibleColumns(prev => ({
      ...prev,
      [colSettingsTab]: newVisible
    }));
    localStorage.setItem(getStorageKey(colSettingsTab), JSON.stringify(newVisible));
  }, [colSettingsTab]);

  const [resetTrigger, setResetTrigger] = useState(0);

  const handleResetColSettings = useCallback((type) => {
    if (!colSettingsTab) return;
    const tab = colSettingsTab;
    const tabLower = tab.toLowerCase().replace('trades', 'tradebook').replace('orders', 'orderbook');

    if (type === 'VISIBILITY' || type === 'ALL') {
      localStorage.removeItem(getStorageKey(tab));
      // Reset visibleColumns state instantly in TabsPortal
      setVisibleColumns(prev => ({
        ...prev,
        [tab]: loadVisibleColumns(tab)
      }));
    }
    if (type === 'POSITIONS' || type === 'ALL') {
      localStorage.removeItem(`terminal_${tabLower}_cols`);
      localStorage.removeItem(`terminal_${tabLower}_col_widths`);
    }
    setResetTrigger(prev => prev + 1);
  }, [colSettingsTab]);


  // Calculate dynamic Net Qty values from actual live positions
  const netBuyQty = positions.filter(p => p.type === 'BUY').reduce((sum, p) => sum + p.qty, 0);

  // Dynamic tab header style matching premium visual design
  const getTabHeaderStyle = (tabId) => {
    const isActive = activeTab === tabId;
    let activeColor = 'var(--primary)';
    if (theme === 'light') {
      activeColor = '#008080'; // Teal
    } else if (theme === 'dark') {
      activeColor = '#ffd369'; // Metallic Gold
    } else if (theme === 'teal') {
      activeColor = '#ffffffff'; // White
    }

    return {
      border: 'none',
      color: isActive ? activeColor : 'var(--text)',
      backgroundColor: 'transparent',
      boxShadow: 'none',
      textDecoration: 'none',
      fontWeight: isActive ? 'bold' : '400',
      fontSize: isActive ? '1rem' : '13.5px',
      padding: '4px 12px',
      margin: '-3px 0',
      letterSpacing: '0.2px',
      transition: 'all 0.15s ease',
      cursor: 'pointer'
    };
  };

  // Determine if the active tab supports column settings
  const showSettingsGear = COLUMN_SETTINGS_TABS.includes(activeTab);

  return (
    <div
      className="terminal-card-custom"
      style={{
        backgroundColor: 'var(--bg-panel)',
        borderRadius: '8px',
        border: '1px solid var(--border)',
        boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
        overflow: 'hidden',
        marginTop: '-8px',
        marginBottom: '-7px'
      }}
    >
      {/* Tab Headers and Subtitles Grid */}
      <div
        className="d-flex flex-wrap align-items-center justify-content-between px-1 py-1"
        style={{ backgroundColor: 'var(--bg-panel)', marginTop: '-2px' }}
      >
        {/* Tab Button Triggers */}
        <div className="d-flex flex-wrap align-items-center gap-1">
          {tabOrder.map((tabId, index) => renderTabHeader(tabId, index))}

          <div style={{ marginLeft: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AnalyticsDropdown onOptionChain={onOptionChain} />
            <button
              onClick={() => window.open('/algo-touchx', '_blank')}
              className="algo-touch-btn"
              style={{
                background: 'transparent',
                border: 'none',
                borderRadius: '20px',
                color: '#00BFA5',
                padding: '3px 10px',
                fontSize: '11px',
                fontWeight: 'bold',
                letterSpacing: '0.5px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                outline: 'none',
                userSelect: 'none',
                height: '28px',
                boxSizing: 'border-box',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
              }}
            >
              <span style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                ALGOTOUCHX
              </span>
            </button>
            <style>{`
              @keyframes algoGlowPulse {
                0%, 100% { box-shadow: 0 0 6px rgba(0, 191, 165, 0.2); }
                50% { box-shadow: 0 0 15px rgba(0, 191, 165, 0.5); }
              }
              @keyframes algoDotBreathe {
                0% { transform: scale(0.85); opacity: 0.7; }
                100% { transform: scale(1.2); opacity: 1; }
              }
              .algo-touch-btn:hover {
                transform: scale(1.05);
                background: rgba(0, 191, 165, 0.08) !important;
                border-color: #00BFA5 !important;
                color: #00cbb0 !important;
              }
              .algo-touch-btn:active {
                transform: scale(0.95);
              }
            `}</style>
            <XdDropdown isPaper={isPaper} triggerToast={triggerToast} onRefresh={onRefresh} activeBroker={activeBroker} />
          </div>
        </div>

        {/* Dynamic Positions Summary Status Header */}
        <div className="d-flex align-items-center gap-4 px-3">
          <div className="fw-semibold" style={{ fontSize: '15px', color: 'var(--text)', marginRight: '8rem' }}>
            Net Buy Qty: <span className="fw-bold" style={{ color: 'var(--green)' }}>{netBuyQty}</span>
          </div>

          <div className="d-flex align-items-center gap-3">
            {/* Settings Gear Dropdown — only for table-based tabs */}
            {showSettingsGear && (
              <div ref={settingsMenuRef} style={{ position: 'relative' }}>
                <button
                  className="btn btn-link text-secondary p-0 border-0 d-flex align-items-center justify-content-center"
                  aria-label="Settings"
                  title="Settings"
                  onClick={() => setSettingsMenuOpen(prev => !prev)}
                  style={{
                    opacity: settingsMenuOpen ? '1' : '0.85',
                    transition: 'all 0.2s ease',
                    cursor: 'pointer',
                    textDecoration: 'none'
                  }}
                  onMouseEnter={(e) => { if (!settingsMenuOpen) { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = 'scale(1.15)'; } }}
                  onMouseLeave={(e) => { if (!settingsMenuOpen) { e.currentTarget.style.opacity = '0.85'; e.currentTarget.style.transform = 'scale(1)'; } }}
                >
                  <i className="bi bi-gear fs-6" style={{ color: 'var(--text)' }}></i>
                </button>

                {/* Dropdown Menu */}
                {settingsMenuOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 6px)',
                      right: '0',
                      backgroundColor: 'var(--bg-panel)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
                      zIndex: 9999,
                      minWidth: '180px',
                      padding: '4px 0',
                      animation: 'fadeIn 0.12s ease'
                    }}
                  >
                    <div
                      onClick={() => handleOpenColSettings(activeTab)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '8px 14px',
                        cursor: 'pointer',
                        fontSize: '13px',
                        color: 'var(--text)',
                        transition: 'background-color 0.12s ease',
                        fontWeight: '500'
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--bg-soft)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                    >
                      <i className="bi bi-layout-three-columns" style={{ fontSize: '14px', opacity: 0.8 }}></i>
                      Column Settings
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Kill Switch Button */}
            <button
              className="btn btn-link p-0 border-0 d-flex align-items-center justify-content-center"
              aria-label="Kill Switch"
              title={isKillSwitchActive ? "Kill Switch Active" : "Activate Kill Switch"}
              onClick={onKillSwitch}
              disabled={isKillSwitchActive}
              style={{
                color: isKillSwitchActive ? 'var(--text-muted)' : 'var(--red)',
                opacity: isKillSwitchActive ? '0.6' : '0.9',
                transition: 'transform 0.2s ease',
                cursor: isKillSwitchActive ? 'not-allowed' : 'pointer',
                textDecoration: 'none'
              }}
              onMouseEnter={(e) => { if (!isKillSwitchActive) e.currentTarget.style.transform = 'scale(1.15)'; }}
              onMouseLeave={(e) => { if (!isKillSwitchActive) e.currentTarget.style.transform = 'scale(1)'; }}
            >
              <i className="fa-solid fa-power-off fs-6"></i>
            </button>

            <RefreshButton onRefresh={onRefresh} />
          </div>
        </div>
      </div>

      {/* Tab Body Render Panel */}
      <div style={{ backgroundColor: 'var(--bg-panel)', padding: '0px 16px 8px 16px' }}>
        {activeTab === 'ORDERS' && <OrderBook orders={orders} visibleColumns={visibleColumns.ORDERS} onCancelOrder={onCancelOrder} resetTrigger={resetTrigger} />}
        {activeTab === 'TRADES' && <TradeBook trades={trades} visibleColumns={visibleColumns.TRADES} resetTrigger={resetTrigger} />}
        {activeTab === 'POSITIONS' && (
          <Positions
            positions={positions}
            onRefresh={() => onRefresh({ positions: true })}
            onExitPosition={onExitPosition}
            onAddMoreQuantity={onAddMoreQuantity}
            visibleColumns={visibleColumns.POSITIONS}
            resetTrigger={resetTrigger}
            isPaper={isPaper}
            theme={theme}
            onSelectChart={onSelectChart}
          />
        )}
        {activeTab === 'HOLDINGS' && <Holdings holdings={holdings} visibleColumns={visibleColumns.HOLDINGS} resetTrigger={resetTrigger} />}
        {activeTab === 'FUNDS' && (
          <Funds
            funds={funds}
            isPaper={isPaper}
            onRefresh={() => onRefresh({ funds: true })}
            triggerToast={triggerToast}
          />
        )}
        {activeTab === 'BASKETS' && (
          <BasketOrder
            basketOrders={basketOrders}
            onCreateBasket={onCreateBasket}
            onDeleteBasket={onDeleteBasket}
            onExecuteBasket={onExecuteBasket}
            activeBroker={activeBroker}
          />
        )}
        {activeTab === 'RISK' && (
          <RiskAssist
            funds={funds}
            symbol={symbol}
            onPlaceOrder={onPlaceCustomOrder}
          />
        )}
      </div>

      {/* Column Settings Modal */}
      <ColumnSettingsModal
        isOpen={colSettingsOpen}
        onClose={() => setColSettingsOpen(false)}
        theme={theme}
        tabName={colSettingsTab === 'ORDERS' ? 'Order Book' : colSettingsTab === 'TRADES' ? 'Trade Book' : colSettingsTab === 'POSITIONS' ? 'Positions' : colSettingsTab === 'HOLDINGS' ? 'Holdings' : ''}
        columns={colSettingsTab ? (TAB_COLUMNS[colSettingsTab] || []) : []}
        visibleColumns={colSettingsTab ? (visibleColumns[colSettingsTab] || []) : []}
        onSave={handleSaveColSettings}
        onReset={handleResetColSettings}
      />
    </div>
  );
}

export default React.memo(TabsPortal);
