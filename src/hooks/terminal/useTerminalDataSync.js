import { useState, useCallback } from 'react';
import { api } from '../../utils/api';

export function useTerminalDataSync(selectedBrokerId, triggerToast, isPaper = false) {
  const [orders, setOrders] = useState([]);
  const [trades, setTrades] = useState([]);
  const [positions, setPositions] = useState([]);
  const [holdings, setHoldings] = useState([]);
  const [funds, setFunds] = useState({ cash: 0, collateral: 0, utilised: 0, available: 0, _initial: true });
  const [basketOrders, setBasketOrders] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchTerminalData = useCallback(async (options) => {
    if (!selectedBrokerId) return;

    // Fallback if no specific options are passed, or if the argument is a React Event
    const defaultOptions = { orders: true, positions: true, holdings: true, funds: true, basketOrders: true };
    let activeOptions = defaultOptions;

    if (options && typeof options === 'object' && !('target' in options || 'preventDefault' in options)) {
      const hasAnyFlag = 'orders' in options || 'positions' in options || 'holdings' in options || 'funds' in options || 'basketOrders' in options;
      if (hasAnyFlag) {
        activeOptions = {
          orders: !!options.orders,
          positions: !!options.positions,
          holdings: !!options.holdings,
          funds: !!options.funds,
          basketOrders: !!options.basketOrders,
        };
      }
    }

    try {
      setLoading(true);
      console.log('FETCH TERMINAL DATA: Starting selective parallel data fetch for broker:', selectedBrokerId, 'options:', activeOptions, 'isPaper:', isPaper);

      const promises = [];
      const keys = [];

      if (activeOptions.orders) {
        // If in paper mode, fetch paper orders from trading router with is_paper=true
        const ordersUrl = isPaper
          ? `/api/v1/trading/orders?broker_id=${selectedBrokerId}&is_paper=true`
          : `/api/v1/trading/orders?broker_id=${selectedBrokerId}`;
        promises.push(api.get(ordersUrl).catch(err => {
          console.error("Error fetching orders:", err);
          return { success: false, error: err.message };
        }));
        keys.push('orders');
      }
      if (activeOptions.positions) {
        // If in paper mode, query the live positions route with is_paper=true
        const positionsUrl = isPaper
          ? `/api/v1/trading/positions?broker_id=${selectedBrokerId}&is_paper=true`
          : `/api/v1/trading/positions?broker_id=${selectedBrokerId}`;
        promises.push(api.get(positionsUrl).catch(err => {
          console.error("Error fetching positions:", err);
          return { success: false, error: err.message };
        }));
        keys.push('positions');
      }
      if (activeOptions.holdings) {
        // If in paper mode, query paper holdings
        const holdingsUrl = isPaper
          ? `/api/v1/trading/paper/holdings?broker_id=${selectedBrokerId}`
          : `/api/v1/trading/holdings?broker_id=${selectedBrokerId}`;
        promises.push(api.get(holdingsUrl).catch(err => {
          console.error("Error fetching holdings:", err);
          return { success: false, error: err.message };
        }));
        keys.push('holdings');
      }
      if (activeOptions.funds) {
        // If in paper mode, query paper funds
        const fundsUrl = isPaper
          ? `/api/v1/trading/funds?broker_id=${selectedBrokerId}&is_paper=true`
          : `/api/v1/trading/funds?broker_id=${selectedBrokerId}`;
        promises.push(api.get(fundsUrl).catch(err => {
          console.error("Error fetching funds:", err);
          return { success: false, error: err.message };
        }));
        keys.push('funds');
      }
      if (activeOptions.basketOrders) {
        // Basket orders are currently shared or queried similarly
        const basketsUrl = isPaper
          ? `/api/v1/trading/paper/basket-orders`
          : `/api/v1/trading/basket-orders`;
        promises.push(api.get(basketsUrl).catch(err => {
          console.error("Error fetching basket orders:", err);
          return { success: false, error: err.message };
        }));
        keys.push('basketOrders');
      }

      const results = await Promise.all(promises);
      const resMap = {};
      keys.forEach((key, idx) => {
        resMap[key] = results[idx];
      });

      if (activeOptions.orders && resMap.orders && resMap.orders.success) {
        console.log('FETCH ORDERS SUCCESS:', resMap.orders.orders.length, 'orders');
        setOrders(resMap.orders.orders);
        const loadedTrades = resMap.orders.orders
          .filter(o => o.status === 'COMPLETE')
          .map(o => ({
            id: 'trd_' + o.id,
            symbol: o.symbol,
            type: o.type,
            qty: o.qty,
            price: o.traded_price || o.price || 0.0,
            time: o.time
          }));
        setTrades(loadedTrades);
      }

      if (activeOptions.positions && resMap.positions && resMap.positions.success) {
        console.log('FETCH POSITIONS SUCCESS:', resMap.positions.positions.length, 'positions');
        const syncedPositions = resMap.positions.positions.map(pos => ({
          ...pos,
          lastRestSync: Date.now()
        }));
        setPositions(syncedPositions);
      }

      if (activeOptions.holdings && resMap.holdings && resMap.holdings.success) {
        console.log('FETCH HOLDINGS SUCCESS:', resMap.holdings.holdings.length, 'holdings');
        setHoldings(resMap.holdings.holdings);
      }

      if (activeOptions.funds && resMap.funds && resMap.funds.success) {
        console.log('FETCH FUNDS SUCCESS:', resMap.funds.funds);
        setFunds({ ...resMap.funds.funds, _initial: false });
      }

      if (activeOptions.basketOrders && resMap.basketOrders && resMap.basketOrders.success) {
        console.log('FETCH BASKET ORDERS SUCCESS:', resMap.basketOrders.baskets.length, 'baskets');
        setBasketOrders(resMap.basketOrders.baskets);
      }
    } catch (err) {
      console.error("Error in parallel fetch orchestration:", err);
      if (triggerToast) {
        triggerToast(err.message || 'Error syncing data with database', 'danger');
      }
    } finally {
      setLoading(false);
      console.log('FETCH TERMINAL DATA: Completed selective parallel data fetch');
    }
  }, [selectedBrokerId, triggerToast, isPaper]);

  return {
    orders, setOrders,
    trades, setTrades,
    positions, setPositions,
    holdings, setHoldings,
    funds, setFunds,
    basketOrders, setBasketOrders,
    loading, setLoading,
    fetchTerminalData
  };
}
