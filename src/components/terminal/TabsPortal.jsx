import React, { useState } from 'react';
import OrderBook from './OrderBook';
import TradeBook from './TradeBook';
import Positions from './Positions';
import Holdings from './Holdings';
import Funds from './Funds';
import BasketOrder from './BasketOrder';
import RiskAssist from './RiskAssist';

function TabsPortal({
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
  activeTab,
  setActiveTab
}) {
  // Calculate dynamic Net Qty values from actual live positions
  const netBuyQty = positions.filter(p => p.type === 'BUY').reduce((sum, p) => sum + p.qty, 0);

  // Dynamic tab header style matching premium visual design
  const getTabHeaderStyle = (tabId) => {
    const isActive = activeTab === tabId;
    return {
      border: 'none',
      color: isActive ? 'var(--text)' : 'var(--text-muted)',
      backgroundColor: 'transparent',
      fontWeight: isActive ? '700' : '600',
      fontSize: '13px',
      padding: '4px 10px',
      borderRadius: '6px',
      margin: '2px 0',
      letterSpacing: '0.2px',
      transition: 'all 0.15s ease',
      cursor: 'pointer'
    };
  };

  return (
    <div
      className="terminal-card-custom"
      style={{
        backgroundColor: 'var(--bg-panel)',
        borderRadius: '8px',
        border: '1px solid var(--border)',
        boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
        overflow: 'hidden',
        marginTop: '-17px',
        marginBottom: '16px'
      }}
    >
      {/* Tab Headers and Subtitles Grid */}
      <div
        className="d-flex flex-wrap align-items-center justify-content-between px-3"
        style={{ backgroundColor: 'var(--bg-panel)' }}
      >
        {/* Tab Button Triggers */}
        <div className="d-flex flex-wrap align-items-center gap-1">
          <button style={getTabHeaderStyle('ORDERS')} onClick={() => setActiveTab('ORDERS')}>
            Order Book
          </button>
          <button style={getTabHeaderStyle('TRADES')} onClick={() => setActiveTab('TRADES')}>
            Trade Book
          </button>
          <button style={getTabHeaderStyle('POSITIONS')} onClick={() => setActiveTab('POSITIONS')}>
            Positions
          </button>
          <button style={getTabHeaderStyle('HOLDINGS')} onClick={() => setActiveTab('HOLDINGS')}>
            Holdings
          </button>
          <button style={getTabHeaderStyle('FUNDS')} onClick={() => setActiveTab('FUNDS')}>
            Funds
          </button>
          <button style={getTabHeaderStyle('BASKETS')} onClick={() => setActiveTab('BASKETS')}>
            Basket Order
          </button>
          <button style={getTabHeaderStyle('RISK')} onClick={() => setActiveTab('RISK')}>
            {activeTab === 'RISK' ? 'Risk Assist Technique' : 'RAT'}
          </button>
        </div>

        {/* Dynamic Positions Summary Status Header */}
        <div className="d-flex flex-wrap align-items-center justify-content-between px-3">
          <div className="fw-semibold" style={{ fontSize: '15px', color: 'var(--text)', marginRight: '20rem' }}>
            Net Buy Qty: <span className="fw-bold" style={{ color: 'var(--green)' }}>{netBuyQty}</span>
          </div>
          <button
            className="btn btn-link text-secondary p-0 border-0 d-flex align-items-center justify-content-center"
            aria-label="Refresh Data"
            onClick={onRefresh}
            style={{
              opacity: '0.9',
              transition: 'transform 0.2s ease',
              cursor: 'pointer',
              textDecoration: 'none'
            }}
            onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.1) rotate(15deg)'}
            onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
          >
            <i className="fa-solid fa-arrows-rotate fs-6" style={{ color: 'var(--text)' }}></i>
          </button>
        </div>
      </div>

      {/* Tab Body Render Panel */}
      <div style={{ backgroundColor: 'var(--bg-panel)', padding: '0px 16px 8px 16px' }}>
        {activeTab === 'ORDERS' && <OrderBook orders={orders} />}
        {activeTab === 'TRADES' && <TradeBook trades={trades} />}
        {activeTab === 'POSITIONS' && (
          <Positions
            positions={positions}
            onRefresh={onRefresh}
            onExitPosition={onExitPosition}
            onAddMoreQuantity={onAddMoreQuantity}
          />
        )}
        {activeTab === 'HOLDINGS' && <Holdings holdings={holdings} />}
        {activeTab === 'FUNDS' && <Funds funds={funds} />}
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
            initialEntryPrice={indexLtp}
            onPlaceOrder={onPlaceCustomOrder}
          />
        )}
      </div>
    </div>
  );
}

export default React.memo(TabsPortal, (prevProps, nextProps) => {
  const isRiskActive = nextProps.activeTab === 'RISK';

  return (
    prevProps.activeTab === nextProps.activeTab &&
    prevProps.orders === nextProps.orders &&
    prevProps.trades === nextProps.trades &&
    prevProps.positions === nextProps.positions &&
    prevProps.holdings === nextProps.holdings &&
    prevProps.funds === nextProps.funds &&
    prevProps.basketOrders === nextProps.basketOrders &&
    prevProps.symbol === nextProps.symbol &&
    (!isRiskActive || prevProps.indexLtp === nextProps.indexLtp)
  );
});
