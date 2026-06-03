import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import { isIndianMarketOpen, getFallbackExpiriesList, getClosingTimeValues } from '../utils/market';

// Import Specialized Modular Components
import TerminalHeader from '../components/terminal/TerminalHeader';
import TopSelection from '../components/terminal/TopSelection';
import CallStrike from '../components/terminal/CallStrike';
import ChartWidget from '../components/terminal/ChartWidget';
import PutStrike from '../components/terminal/PutStrike';
import TabsPortal from '../components/terminal/TabsPortal';
import TerminalDisclaimer from '../components/terminal/TerminalDisclaimer';
import TouchXLogo from '../components/common/TouchXLogo';
import tickEngineInstance from '../services/TickEngine';

export default function TradingTerminalPage() {
  const { brokers, subscription } = useAuth();
  const location = useLocation();

  // Selected broker state
  const [selectedBrokerId, setSelectedBrokerId] = useState('');

  // Auto-select active broker or first available broker on mount/brokers load
  useEffect(() => {
    if (brokers && brokers.length > 0 && !selectedBrokerId) {
      const active = brokers.find(b => b.status === 'active');
      setSelectedBrokerId(active ? active.id : brokers[0].id);
    }
  }, [brokers, selectedBrokerId]);

  // Persist selected broker ID in localStorage for hooks and workers
  useEffect(() => {
    if (selectedBrokerId) {
      localStorage.setItem('touchx_selected_broker_id', selectedBrokerId);
    } else {
      localStorage.removeItem('touchx_selected_broker_id');
    }
  }, [selectedBrokerId]);

  const selectedBroker = brokers.find(b => b.id === selectedBrokerId) || null;

  // Scoped layout themes (dark, light, teal)
  const [theme, setTheme] = useState(() => localStorage.getItem('touchx_theme') || 'dark');

  const toggleTheme = () => {
    setTheme(prev => {
      const next = prev === 'dark' ? 'light' : prev === 'light' ? 'teal' : 'dark';
      localStorage.setItem('touchx_theme', next);
      return next;
    });
  };

  // Top selection state parameters
  const [exchange, setExchange] = useState('NSE');
  const [symbol, setSymbol] = useState('NIFTY');
  const [expiry, setExpiry] = useState('');
  const [qty, setQty] = useState('20');
  const [segment, setSegment] = useState('OPTIONS');
  const [product, setProduct] = useState('MARGIN');
  const [orderType, setOrderType] = useState('ENTRY-PROTECT');
  const [riskProtect, setRiskProtect] = useState('%');
  const [entryZone, setEntryZone] = useState('%');

  // Lifted option market states
  const [expiriesList, setExpiriesList] = useState([]);
  const [optionChainData, setOptionChainData] = useState(null);
  const [isOptionChainLoading, setIsOptionChainLoading] = useState(false);
  const [indexLtp, setIndexLtp] = useState(0);
  const [indexHigh, setIndexHigh] = useState(0);
  const [indexLow, setIndexLow] = useState(0);

  // Lifted Call & Put strike selected values & live LTP states for ultra latency
  const [callStrike, setCallStrike] = useState('');
  const [putStrike, setPutStrike] = useState('');
  const [callLtp, setCallLtp] = useState(0);
  const [putLtp, setPutLtp] = useState(0);

  // Reset live LTP on symbol or expiry changes
  useEffect(() => {
    setCallLtp(0);
    setPutLtp(0);
    setIndexLtp(0);
    setIndexHigh(0);
    setIndexLow(0);
  }, [symbol, expiry, selectedBroker]);

  // Resolve security IDs for the selected option strikes to subscribe via WebSocket
  const callSecurityId = React.useMemo(() => {
    if (!optionChainData || !callStrike) return null;
    const strikePrice = parseFloat(callStrike.split(' ')[0]);
    const matched = optionChainData.oc?.find(item => item.strike_price === strikePrice);
    return matched?.ce?.security_id || null;
  }, [optionChainData, callStrike]);

  const putSecurityId = React.useMemo(() => {
    if (!optionChainData || !putStrike) return null;
    const strikePrice = parseFloat(putStrike.split(' ')[0]);
    const matched = optionChainData.oc?.find(item => item.strike_price === strikePrice);
    return matched?.pe?.security_id || null;
  }, [optionChainData, putStrike]);

  const additionalWsSymbols = React.useMemo(() => {
    const list = [];
    if (callSecurityId && callStrike) {
      list.push({
        symbol: callStrike,
        exchange: exchange,
        securityId: callSecurityId
      });
    }
    if (putSecurityId && putStrike) {
      list.push({
        symbol: putStrike,
        exchange: exchange,
        securityId: putSecurityId
      });
    }
    return list;
  }, [callSecurityId, callStrike, putSecurityId, putStrike, exchange]);

  const isDhanActive = selectedBroker &&
    (selectedBroker.brokerName?.toLowerCase() === 'dhan' ||
      selectedBroker.brokerName?.toLowerCase() === 'mock' ||
      selectedBroker.access_token === 'mock' ||
      !selectedBroker.access_token ||
      selectedBroker.access_token.length < 10) &&
    selectedBroker.status === 'active';

  const isMock = selectedBroker &&
    (!selectedBroker.access_token ||
      selectedBroker.access_token.includes('mock') ||
      selectedBroker.access_token.length < 10);


  // Dynamic order execution state lists
  const [orders, setOrders] = useState([]);
  const [trades, setTrades] = useState([]);
  const [positions, setPositions] = useState([]);
  const [holdings, setHoldings] = useState([]);
  const [funds, setFunds] = useState({ cash: 0, collateral: 0, utilised: 0, available: 0 });
  const [basketOrders, setBasketOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('POSITIONS');

  const fetchTerminalData = React.useCallback(async (options = { orders: true, positions: true, holdings: true, funds: true, basketOrders: true }) => {
    if (!selectedBrokerId) return;
    try {
      setLoading(true);
      console.log('FETCH TERMINAL DATA: Starting selective parallel data fetch for broker:', selectedBrokerId, 'options:', options);

      const promises = [];
      const keys = [];

      if (options.orders) {
        promises.push(api.get(`/api/v1/trading/paper/orders?broker_id=${selectedBrokerId}`).catch(err => {
          console.error("Error fetching orders:", err);
          return { success: false, error: err.message };
        }));
        keys.push('orders');
      }
      if (options.positions) {
        promises.push(api.get(`/api/v1/trading/paper/positions?broker_id=${selectedBrokerId}`).catch(err => {
          console.error("Error fetching positions:", err);
          return { success: false, error: err.message };
        }));
        keys.push('positions');
      }
      if (options.holdings) {
        promises.push(api.get(`/api/v1/trading/paper/holdings?broker_id=${selectedBrokerId}`).catch(err => {
          console.error("Error fetching holdings:", err);
          return { success: false, error: err.message };
        }));
        keys.push('holdings');
      }
      if (options.funds) {
        promises.push(api.get(`/api/v1/trading/paper/funds?broker_id=${selectedBrokerId}`).catch(err => {
          console.error("Error fetching funds:", err);
          return { success: false, error: err.message };
        }));
        keys.push('funds');
      }
      if (options.basketOrders) {
        promises.push(api.get(`/api/v1/trading/paper/basket-orders`).catch(err => {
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
      console.log("PAPER ORDERS RESPONSE:", resMap.orders);
      console.log("PAPER POSITIONS RESPONSE:", resMap.positions);
      console.log("PAPER FUNDS RESPONSE:", resMap.funds);

      if (options.orders && resMap.orders && resMap.orders.success) {
        console.log('FETCH ORDERS SUCCESS:', resMap.orders.orders.length, 'orders');
        setOrders(resMap.orders.orders);
        // Sync trades from complete orders
        const loadedTrades = resMap.orders.orders
          .filter(o => o.status === 'COMPLETE')
          .map(o => ({
            id: 'trd_' + o.id,
            symbol: o.symbol,
            type: o.type,
            qty: o.qty,
            price: o.price,
            time: o.time
          }));
        setTrades(loadedTrades);
      }

      if (options.positions && resMap.positions && resMap.positions.success) {
        console.log('FETCH POSITIONS SUCCESS:', resMap.positions.positions.length, 'positions');
        setPositions(resMap.positions.positions);
      }

      if (options.holdings && resMap.holdings && resMap.holdings.success) {
        console.log('FETCH HOLDINGS SUCCESS:', resMap.holdings.holdings.length, 'holdings');
        setHoldings(resMap.holdings.holdings);
      }

      if (options.funds && resMap.funds && resMap.funds.success) {
        console.log('FETCH FUNDS SUCCESS:', resMap.funds.funds);
        setFunds(resMap.funds.funds);
      }

      if (options.basketOrders && resMap.basketOrders && resMap.basketOrders.success) {
        console.log('FETCH BASKET ORDERS SUCCESS:', resMap.basketOrders.baskets.length, 'baskets');
        setBasketOrders(resMap.basketOrders.baskets);
      }
    } catch (err) {
      console.error("Error in parallel fetch orchestration:", err);
      triggerToast(err.message || 'Error syncing data with database', 'danger');
    } finally {
      setLoading(false);
      console.log('FETCH TERMINAL DATA: Completed selective parallel data fetch');
    }
  }, [selectedBrokerId]);

  // Coordinated Market Data (Expiries & Option Chain) Orchestrator
  useEffect(() => {
    let active = true;
    let pollInterval = null;

    const orchestrateMarketData = async () => {
      if (!isDhanActive) {
        if (!active) return;
        setExpiriesList([]);
        setExpiry('');
        setOptionChainData(null);
        return;
      }

      try {
        setIsOptionChainLoading(true);
        console.log(`[MARKET_ORCHESTRATOR] Fetching expiries for ${symbol}...`);
        const cleanSymbol = symbol.toUpperCase().replace(' ', '');

        const expResponse = await api.get(
          `/api/v1/brokers/${selectedBrokerId}/option-chain/${cleanSymbol}/expiries`
        );
        if (!active) return;

        let freshExpiries = [];
        if (expResponse && expResponse.success && expResponse.data && expResponse.data.length > 0) {
          freshExpiries = expResponse.data;
          setExpiriesList(freshExpiries);
        } else {
          setExpiriesList([]);
          setExpiry('');
          setOptionChainData(null);
          return;
        }

        let targetExpiry = expiry;
        if (!targetExpiry || !freshExpiries.includes(targetExpiry)) {
          targetExpiry = freshExpiries[0];
          setExpiry(targetExpiry);
        }

        if (targetExpiry) {
          console.log(`[MARKET_ORCHESTRATOR] Fetching option chain for ${targetExpiry}...`);
          const ocResponse = await api.get(
            `/api/v1/brokers/${selectedBrokerId}/option-chain/${cleanSymbol}/${targetExpiry}`
          );
          if (!active) return;

          if (ocResponse && ocResponse.success && ocResponse.data) {
            setOptionChainData(prev => {
              const prevString = JSON.stringify(prev);
              const nextString = JSON.stringify(ocResponse.data);
              return prevString === nextString ? prev : ocResponse.data;
            });
          } else {
            setOptionChainData(null);
          }
        } else {
          setOptionChainData(null);
        }
      } catch (err) {
        console.error('[MARKET_ORCHESTRATOR] Failed to sync market data:', err);
        if (active) {
          setOptionChainData(null);
        }
      } finally {
        if (active) {
          setIsOptionChainLoading(false);
        }
      }
    };

    orchestrateMarketData();

    // Set up polling loop only if Dhan is active and market is open and expiry is set
    if (isDhanActive && expiry) {
      const marketOpen = isIndianMarketOpen();
      // Poll every 10 seconds if open. If closed, do NOT poll at all (0 seconds), rely on initial fetch.
      const pollTime = marketOpen ? 10000 : null;

      if (pollTime) {
        pollInterval = setInterval(async () => {
          if (!active) return;
          try {
            const cleanSymbol = symbol.toUpperCase().replace(' ', '');
            const ocResponse = await api.get(`/api/v1/brokers/${selectedBrokerId}/option-chain/${cleanSymbol}/${expiry}`);
            if (active && ocResponse && ocResponse.success && ocResponse.data) {
              setOptionChainData(prev => {
                const prevString = JSON.stringify(prev);
                const nextString = JSON.stringify(ocResponse.data);

                if (prevString === nextString) {
                  return prev;
                }

                return ocResponse.data;
              });
            }
          } catch (err) {
            console.warn('[MARKET_ORCHESTRATOR] Polling failed:', err);
          }
        }, pollTime);
      }
    }

    return () => {
      active = false;
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [symbol, expiry, selectedBrokerId, isDhanActive]);

  // Notifications/Toasts list
  const [notifications, setNotifications] = useState([]);

  // Periodic stable database metric sync to avoid random value fluctuations
  useEffect(() => {
    if (!selectedBrokerId) return;

    // Fetch everything initially on mount/broker change
    fetchTerminalData();

    let ordersPositionsInterval = null;
    let fundsHoldingsInterval = null;

    const marketOpen = isIndianMarketOpen();

    if (marketOpen) {
      // High priority updates (orders and positions) poll every 1.5 seconds when market is open
      ordersPositionsInterval = setInterval(() => {
        fetchTerminalData({ orders: true, positions: true, holdings: false, funds: false, basketOrders: false });
      }, 1500);

      // Low priority updates (funds and holdings) poll every 5 seconds when market is open
      fundsHoldingsInterval = setInterval(() => {
        fetchTerminalData({ orders: false, positions: false, holdings: true, funds: true, basketOrders: false });
      }, 5000);
    } else {
      // Off-market background sync occurs very slowly (every 20 seconds) just to stay updated
      ordersPositionsInterval = setInterval(() => {
        fetchTerminalData({ orders: true, positions: true, holdings: true, funds: true, basketOrders: false });
      }, 20000);
    }

    return () => {
      if (ordersPositionsInterval) clearInterval(ordersPositionsInterval);
      if (fundsHoldingsInterval) clearInterval(fundsHoldingsInterval);
    };
  }, [selectedBrokerId]);
  // Decoupled Market Data Tick Engine Lifecycle (Background Thread)
  useEffect(() => {
    if (selectedBroker) {
      console.log('[TICK_ENGINE] Starting centralized browser tick worker...');
      const jwtToken = localStorage.getItem('touchx_access_token');
      const isSecure = window.location.protocol === 'https:';
      const wsHost = import.meta.env.VITE_WS_URL || (
        window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
          ? 'localhost:8000'
          : window.location.host
      );
      const wsHostClean = wsHost.replace(/^wss?:\/\//, '');
      const wsUrl = `${isSecure ? 'wss' : 'ws'}://${wsHostClean}/api/v1/trading/ws?token=${encodeURIComponent(jwtToken || '')}&broker_id=${encodeURIComponent(selectedBrokerId)}`;

      tickEngineInstance.start(
        selectedBroker.access_token || '',
        selectedBroker.client_id || '',
        [],
        jwtToken,
        selectedBrokerId,
        wsUrl
      );
    } else {
      tickEngineInstance.disconnect();
    }
    return () => {
      tickEngineInstance.disconnect();
    };
  }, [selectedBroker, selectedBrokerId]);

  // Memoize positions security IDs to prevent redundant dependency triggers
  const positionsSecIds = React.useMemo(() => {
    return positions.map(p => p.securityId).join(',');
  }, [positions]);

  // Memoize symbols list dynamically to optimize background subscription passes
  const wsSymbols = React.useMemo(() => {
    if (!isDhanActive) return [];
    const wsSymbol = symbol === 'SENSEX' ? 'SENSEX' : symbol;
    const exchangeSegment = symbol === 'SENSEX' ? 'BSE' : 'NSE';
    const symbolUpper = wsSymbol.toUpperCase().replace(/\s+/g, '');
    const securityIdMap = {
      'NIFTY': '13',
      'BANKNIFTY': '25',
      'FINNIFTY': '27',
      'MIDCPNIFTY': '28',
      'SENSEX': '51',
      'BANKEX': '52'
    };
    const secId = securityIdMap[symbolUpper] || '13';

    const list = [{
      symbol: wsSymbol,
      exchange: exchangeSegment,
      securityId: secId
    }];

    // Subscribe to open positions (including closed ones to keep LTP moving)
    if (positions && positions.length > 0) {
      positions.forEach(pos => {
        if (pos.securityId) {
          list.push({
            symbol: pos.symbol,
            exchange: pos.exchange || 'NSE',
            securityId: String(pos.securityId)
          });
        }
      });
    }

    // Subscribe to selected Call/Put strikes
    if (additionalWsSymbols && additionalWsSymbols.length > 0) {
      additionalWsSymbols.forEach(item => {
        if (item.securityId) {
          list.push({
            symbol: item.symbol,
            exchange: item.exchange || 'NSE',
            securityId: String(item.securityId)
          });
        }
      });
    }

    return list;
  }, [symbol, isDhanActive, positionsSecIds, additionalWsSymbols]);

  // Push active symbols to the background Web Worker
  useEffect(() => {
    if (isDhanActive) {
      tickEngineInstance.setSymbols(wsSymbols);
    }
  }, [wsSymbols, isDhanActive]);

  // Stringify key trade parameters to detect size changes or position closes without infinite price-tick render loops
  const positionsTradeKey = React.useMemo(() => {
    return JSON.stringify(positions.map(p => ({
      id: p.id,
      qty: p.qty,
      avgPrice: p.avgPrice,
      buyQty: p.buyQty,
      sellQty: p.sellQty,
      buyAvg: p.buyAvg,
      sellAvg: p.sellAvg
    })));
  }, [positions]);

  // Push active positions to the background Web Worker for decoupled P&L math
  useEffect(() => {
    if (isDhanActive && positions.length > 0) {
      // Only push basic positions properties to avoid recursive state updates
      const shallowPositions = positions.map(pos => ({
        id: pos.id,
        symbol: pos.symbol,
        securityId: pos.securityId,
        type: pos.type,
        qty: pos.qty,
        avgPrice: pos.avgPrice,
        multiplier: pos.multiplier,
        buyQty: pos.buyQty,
        sellQty: pos.sellQty,
        buyAvg: pos.buyAvg,
        sellAvg: pos.sellAvg,
        dayPnl: pos.dayPnl,
        currentPrice: pos.currentPrice
      }));
      tickEngineInstance.setPositions(shallowPositions);
    }
  }, [positionsTradeKey, isDhanActive]);

  // Helper: compute position P&L inline using live price (mirrors TickEngine worker logic)
  const computePositionPnl = (pos, livePrice) => {
    const buyQty = pos.buyQty !== undefined ? pos.buyQty : (pos.type === 'BUY' ? pos.qty : 0);
    const sellQty = pos.sellQty !== undefined ? pos.sellQty : (pos.type === 'SELL' ? pos.qty : 0);
    const buyAvg = pos.buyAvg !== undefined ? pos.buyAvg : (pos.type === 'BUY' ? pos.avgPrice : 0);
    const sellAvg = pos.sellAvg !== undefined ? pos.sellAvg : (pos.type === 'SELL' ? pos.avgPrice : 0);
    const netQty = buyQty - sellQty;
    const closedQty = Math.min(buyQty, sellQty);
    const multiplier = pos.multiplier || 1;

    let realizedPnl = 0;
    if (closedQty > 0 && buyAvg > 0 && sellAvg > 0) {
      realizedPnl = (sellAvg - buyAvg) * closedQty * multiplier;
    }

    let unrealizedPnl = 0;
    if (netQty > 0 && buyAvg > 0) {
      unrealizedPnl = (livePrice - buyAvg) * netQty * multiplier;
    } else if (netQty < 0 && sellAvg > 0) {
      unrealizedPnl = (sellAvg - livePrice) * Math.abs(netQty) * multiplier;
    }

    const totalPnl = realizedPnl + unrealizedPnl;
    return { realizedPnl, unrealizedPnl, pnl: totalPnl, dayPnl: totalPnl, currentMTM: totalPnl };
  };

  // Pre-compute index security ID to optimize the TICK_BATCH hot path loop
  const indexSecId = React.useMemo(() => {
    const wsSymbol = symbol === 'SENSEX' ? 'SENSEX' : symbol;
    const symbolUpper = wsSymbol.toUpperCase().replace(/\s+/g, '');
    const securityIdMap = {
      'NIFTY': '13',
      'BANKNIFTY': '25',
      'FINNIFTY': '27',
      'MIDCPNIFTY': '28',
      'SENSEX': '51',
      'BANKEX': '52'
    };
    return securityIdMap[symbolUpper] || '13';
  }, [symbol]);

  // Subscribe to throttled price/position batches from the background worker thread
  useEffect(() => {
    if (!isDhanActive) return;

    const unsubscribe = tickEngineInstance.subscribe((msg) => {
      if (msg.type === 'TICK_BATCH') {
        const { prices, positions: updatedPositions } = msg;

        // Convert updatedPositions array to a lookup map for O(1) matching in the loop
        const updatedPositionsMap = {};
        if (updatedPositions && updatedPositions.length > 0) {
          updatedPositions.forEach(up => {
            updatedPositionsMap[up.id] = up;
          });
        }

        // 1. Decoupled update to positions state (both active and closed positions)
        setPositions(prev => {
          let hasChanged = false;
          const next = prev.map(p => {
            const secId = String(p.securityId);
            const livePrice = prices[secId];
            const isClosed = !p.qty || Number(p.qty) === 0;
            // For open positions: try to find worker-computed P&L match first
            const match = !isClosed ? updatedPositionsMap[p.id] : null;

            if (livePrice !== undefined && livePrice !== p.currentPrice) {
              hasChanged = true;
              // If worker already computed P&L for this position, use that.
              // Otherwise compute inline from live price so open positions always show live P&L.
              const pnlData = match ? {
                pnl: match.pnl,
                dayPnl: match.dayPnl,
                realizedPnl: match.realizedPnl,
                unrealizedPnl: match.unrealizedPnl,
                currentMTM: match.currentMTM
              } : (!isClosed ? computePositionPnl(p, livePrice) : {
                pnl: p.pnl,
                dayPnl: p.dayPnl,
                realizedPnl: p.realizedPnl,
                unrealizedPnl: p.unrealizedPnl,
                currentMTM: p.currentMTM
              });
              return { ...p, currentPrice: livePrice, ...pnlData };
            } else if (match && (match.pnl !== p.pnl || match.currentPrice !== p.currentPrice)) {
              hasChanged = true;
              return {
                ...p,
                currentPrice: match.currentPrice,
                pnl: match.pnl,
                dayPnl: match.dayPnl,
                realizedPnl: match.realizedPnl,
                unrealizedPnl: match.unrealizedPnl,
                currentMTM: match.currentMTM
              };
            }
            return p;
          });
          return hasChanged ? next : prev;
        });

        // 2. Update underlying index LTP (only when market is open to avoid mock generators overriding real closing values)
        if (isIndianMarketOpen() && prices[indexSecId]) {
          setIndexLtp(prices[indexSecId]);
        }

        // 3. Update active Call strike LTP
        if (callSecurityId && prices[callSecurityId]) {
          setCallLtp(prices[callSecurityId]);
        }

        // 4. Update active Put strike LTP
        if (putSecurityId && prices[putSecurityId]) {
          setPutLtp(prices[putSecurityId]);
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [isDhanActive, symbol, callSecurityId, putSecurityId, indexSecId]);

  // Trigger quick toast alert
  const triggerToast = (message, type = 'success') => {
    const id = Math.random().toString();
    setNotifications(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 3500);
  };

  useEffect(() => {
    if (location.state?.toastMessage) {
      triggerToast(location.state.toastMessage, location.state.toastType || 'success');
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  // 1. BUY Action Handler (Call / Put strikes)
  const handlePlaceOrder = React.useCallback(async (strikeName, type, strikePrice) => {
    console.log('=== HANDLEPLACEORDER CALLED ===');
    console.log('Parameters:', { strikeName, type, strikePrice });
    console.log('Context:', {
      selectedBrokerId,
      symbol,
      exchange,
      orderType,
      qty: parseInt(qty),
      timestamp: new Date().toISOString(),
      subscriptionActive: subscription?.active
    });

    if (!subscription?.active) {
      triggerToast('Order rejected: Please buy an active TouchX subscription package first.', 'danger');
      console.log('Order rejected: No active subscription');
      return;
    }
    if (!selectedBrokerId) {
      triggerToast('Order rejected: No active broker selected.', 'danger');
      console.log('Order rejected: No selected broker');
      return;
    }

    const brokerLabel = selectedBroker ? selectedBroker.brokerName : 'UPSTOX';
    const orderQty = parseInt(qty);

    try {
      const payload = {
        broker_id: selectedBrokerId,
        trading_symbol: `${symbol} ${strikeName}`,
        exchange: exchange,
        transaction_type: type,
        order_type: orderType,
        quantity: orderQty,
        price: parseFloat(strikePrice) || 100.0,
        trigger_price: 0.0
      };

      console.log('Placing order with payload:', JSON.stringify(payload, null, 2));

      // Resolve security ID for this strike
      let targetSecurityId = "";
      if (optionChainData && optionChainData.oc) {
        const parsedStrike = parseFloat(strikeName.split(' ')[0]);
        const matched = optionChainData.oc.find(item => item.strike_price === parsedStrike);
        if (matched) {
          const isCall = strikeName.toUpperCase().includes('CE');
          targetSecurityId = isCall ? (matched.ce?.security_id || "") : (matched.pe?.security_id || "");
        }
      }

      let res;
      if (isMock) {
        res = await api.post('/api/v1/trading/paper/order', {
          symbol: strikeName,
          side: type,
          qty: parseInt(qty),
          price: strikePrice,
          security_id: targetSecurityId
        });
      } else {
        res = await api.post('/api/v1/trading/order', payload);
      }

      if (res && res.success) {
        triggerToast(`Order submitted: BUY ${orderQty} of ${symbol} ${strikeName} via ${brokerLabel}`, 'success');
        console.log('Order placed successfully:', res);
        await fetchTerminalData();
      } else {
        triggerToast('Failed to place order', 'danger');
        console.log('Order failed: ', res);
      }
    } catch (err) {
      console.error("Error placing order:", err);
      triggerToast(err.message || 'Error executing order', 'danger');
    }
  }, [subscription, selectedBrokerId, exchange, orderType, qty, selectedBroker, symbol, fetchTerminalData]);

  // 2. Add More Quantity to active Position Row
  const handleAddMoreQuantity = React.useCallback(async (positionId) => {
    const targetPos = positions.find(p => p.id === positionId);
    if (!targetPos) return;

    if (!selectedBrokerId) {
      triggerToast('Action rejected: No active broker selected.', 'danger');
      return;
    }
    const brokerLabel = selectedBroker ? selectedBroker.brokerName : 'UPSTOX';
    const orderQty = parseInt(qty);

    try {
      const payload = {
        broker_id: selectedBrokerId,
        trading_symbol: targetPos.symbol,
        exchange: targetPos.exchange || 'NSE',
        transaction_type: targetPos.type || 'BUY',
        order_type: orderType,
        quantity: orderQty,
        price: targetPos.currentPrice || 100.0,
        trigger_price: 0.0
      };

      let res;
      if (isMock) {
        res = await api.post('/api/v1/trading/paper/order', {
          symbol: targetPos.symbol,
          side: targetPos.type || 'BUY',
          qty: orderQty,
          price: targetPos.currentPrice || 100.0,
          security_id: targetPos.securityId || ""
        });
      } else {
        res = await api.post('/api/v1/trading/order', payload);
      }

      if (res && res.success) {
        triggerToast(`Added ${orderQty} Qty to ${targetPos.symbol} position via ${brokerLabel}`, 'success');
        await fetchTerminalData();
      } else {
        triggerToast('Failed to add quantity', 'danger');
      }
    } catch (err) {
      console.error("Error adding quantity:", err);
      triggerToast(err.message || 'Error executing order', 'danger');
    }
  }, [positions, selectedBrokerId, selectedBroker, qty, orderType, fetchTerminalData]);

  // Custom Order Placement Handler (For Risk Assist Calculator)
  const handlePlaceCustomOrder = React.useCallback(async (customSymbol, transactionType, orderQty, limitPrice) => {
    if (!subscription?.active) {
      triggerToast('Order rejected: Please buy an active TouchX subscription package first.', 'danger');
      return;
    }
    if (!selectedBrokerId) {
      triggerToast('Order rejected: No active broker selected.', 'danger');
      return;
    }

    const brokerLabel = selectedBroker ? selectedBroker.brokerName : 'UPSTOX';
    const parsedQty = parseInt(orderQty) || 1;

    try {
      const payload = {
        broker_id: selectedBrokerId,
        trading_symbol: customSymbol,
        exchange: exchange,
        transaction_type: transactionType,
        order_type: orderType === 'MARKET' ? 'MARKET' : 'LIMIT',
        quantity: parsedQty,
        price: parseFloat(limitPrice) || 100.0,
        trigger_price: 0.0
      };

      console.log('Placing custom order with payload:', JSON.stringify(payload, null, 2));

      // Resolve security ID for customSymbol
      let targetSecurityId = "";
      if (optionChainData && optionChainData.oc) {
        const parsedStrike = parseFloat(customSymbol.split(' ')[0]);
        const matched = optionChainData.oc.find(item => item.strike_price === parsedStrike);
        if (matched) {
          const isCall = customSymbol.toUpperCase().includes('CE');
          targetSecurityId = isCall ? (matched.ce?.security_id || "") : (matched.pe?.security_id || "");
        }
      }

      let res;
      if (isMock) {
        res = await api.post('/api/v1/trading/paper/order', {
          symbol: customSymbol,
          side: transactionType,
          qty: parsedQty,
          price: parseFloat(limitPrice) || 100.0,
          security_id: targetSecurityId
        });
      } else {
        res = await api.post('/api/v1/trading/order', payload);
      }

      if (res && res.success) {
        triggerToast(`Order submitted: ${transactionType} ${parsedQty} of ${customSymbol} via ${brokerLabel}`, 'success');
        await fetchTerminalData();
      } else {
        triggerToast('Failed to place custom order', 'danger');
      }
    } catch (err) {
      console.error("Error placing custom order:", err);
      triggerToast(err.message || 'Error executing order', 'danger');
    }
  }, [subscription, selectedBrokerId, selectedBroker, exchange, orderType, fetchTerminalData]);

  // 3. EXIT specific Position Row
  const handleExitPosition = React.useCallback(async (positionId, positionSymbol) => {
    try {
      let res;
      if (isMock) {
        res = await api.post('/api/v1/trading/paper/exit-position', {
          symbol: positionSymbol
        });
      } else {
        res = await api.delete(`/api/v1/trading/positions/${positionId}`);
      }
      if (res && res.success) {
        triggerToast(`Position closed: ${positionSymbol}`, 'info');
        await fetchTerminalData();
      } else {
        triggerToast('Failed to square off position', 'danger');
      }
    } catch (err) {
      console.error("Error exiting position:", err);
      triggerToast(err.message || 'Error squaring off position', 'danger');
    }
  }, [fetchTerminalData]);

  // 4. Global Action: Close All Positions
  const handleCloseAllPositions = React.useCallback(async () => {
    if (positions.length === 0) {
      triggerToast('No active positions to exit.', 'info');
      return;
    }
    if (!selectedBrokerId) {
      triggerToast('Action rejected: No active broker selected.', 'danger');
      return;
    }
    try {
      let res;
      if (isMock) {
        res = await api.post('/api/v1/trading/paper/exit-all');
      } else {
        res = await api.post(`/api/v1/trading/positions/exit-all?broker_id=${selectedBrokerId}`);
      }
      if (res && res.success) {
        triggerToast('All open options positions squared off successfully.', 'danger');
        await fetchTerminalData();
      } else {
        triggerToast('Failed to exit all positions', 'danger');
      }
    } catch (err) {
      console.error("Error exiting all positions:", err);
      triggerToast(err.message || 'Error squaring off positions', 'danger');
    }
  }, [positions, selectedBrokerId, fetchTerminalData]);

  // 5. Global Action: Cancel All Orders
  const handleCancelAllOrders = React.useCallback(async () => {
    if (!selectedBrokerId) {
      triggerToast('Action rejected: No active broker selected.', 'danger');
      return;
    }
    try {
      let res;
      if (isMock) {
        res = await api.post('/api/v1/trading/paper/cancel-all');
      } else {
        res = await api.post(`/api/v1/trading/orders/cancel-all?broker_id=${selectedBrokerId}`);
      }
      if (res && res.success) {
        triggerToast('All pending open orders cancelled.', 'info');
        await fetchTerminalData();
      } else {
        triggerToast('Failed to cancel orders', 'danger');
      }
    } catch (err) {
      console.error("Error cancelling orders:", err);
      triggerToast(err.message || 'Error cancelling orders', 'danger');
    }
  }, [selectedBrokerId, fetchTerminalData]);

  // Basket order actions
  const handleCreateBasket = React.useCallback(async (basketPayload) => {
    try {
      const res = await api.post('/api/v1/trading/basket-orders', basketPayload);
      if (res && res.success) {
        triggerToast(`Basket "${basketPayload.name}" saved successfully.`, 'success');
        // Refresh basket orders
        const basketRes = await api.get('/api/v1/trading/basket-orders');
        if (basketRes && basketRes.success) {
          setBasketOrders(basketRes.baskets);
        }
        return true;
      }
      return false;
    } catch (err) {
      console.error("Error creating basket:", err);
      triggerToast(err.message || 'Error saving basket order', 'danger');
      return false;
    }
  }, []);

  const handleDeleteBasket = React.useCallback(async (basketId) => {
    try {
      const res = await api.delete(`/api/v1/trading/basket-orders/${basketId}`);
      if (res && res.success) {
        triggerToast('Basket order template deleted.', 'info');
        // Refresh basket orders
        const basketRes = await api.get('/api/v1/trading/basket-orders');
        if (basketRes && basketRes.success) {
          setBasketOrders(basketRes.baskets);
        }
      }
    } catch (err) {
      console.error("Error deleting basket:", err);
      triggerToast(err.message || 'Error deleting basket order', 'danger');
    }
  }, []);

  const handleExecuteBasket = React.useCallback(async (basketId) => {
    if (!selectedBrokerId) {
      triggerToast('Execution failed: No active broker selected.', 'danger');
      return;
    }
    try {
      const res = await api.post(`/api/v1/trading/basket-orders/${basketId}/execute`, {
        broker_id: selectedBrokerId
      });
      if (res && res.success) {
        triggerToast(res.message || 'Basket executed successfully!', 'success');
        await fetchTerminalData();
      }
    } catch (err) {
      console.error("Error executing basket:", err);
      triggerToast(err.message || 'Error executing basket order', 'danger');
    }
  }, [selectedBrokerId, fetchTerminalData]);

  // Calculate global cumulative MTM across all positions.
  // Use currentMTM (live tick-computed) when available, else fall back to pos.pnl.
  // Do NOT re-add realizedPnl + unrealizedPnl separately as pnl already = realized + unrealized.
  const globalMTM = positions.reduce(
    (sum, pos) => sum + Number(pos.currentMTM ?? pos.pnl ?? 0),
    0
  );


  return (
    <div className={`terminal-view theme-${theme}`}>
      <div className="app">
        {/* Scoped Collapsible Header */}
        <TerminalHeader
          theme={theme}
          toggleTheme={toggleTheme}
          brokers={brokers}
          selectedBrokerId={selectedBrokerId}
          onSelectBroker={setSelectedBrokerId}
        />

        {/* Toast Alert stack manager */}
        <div className="position-fixed top-0 end-0 p-3" style={{ zIndex: 1300 }}>
          {notifications.map(n => (
            <div
              key={n.id}
              className="alert shadow-lg mb-2 p-3 d-flex align-items-center gap-3"
              style={{
                minWidth: '320px',
                backgroundColor: 'var(--bg-soft)',
                border: '1px solid var(--border)',
                borderLeft: n.type === 'danger' ? '4px solid var(--red)' : n.type === 'info' ? '4px solid var(--blue)' : '4px solid var(--green)',
                borderRadius: '6px',
                boxShadow: 'var(--shadow)',
                backdropFilter: 'blur(8px)',
                transition: 'all 0.3s ease'
              }}
            >
              <i
                className={`fa-solid ${n.type === 'danger' ? 'fa-triangle-exclamation' : 'fa-circle-info'}`}
                style={{
                  color: n.type === 'danger' ? 'var(--red)' : n.type === 'info' ? 'var(--blue)' : 'var(--green)',
                  fontSize: '18px'
                }}
              ></i>
              <span className="fw-bold small" style={{ color: 'var(--text)' }}>{n.message}</span>
            </div>
          ))}
        </div>

        {/* PARAMETERS SELECTION ROW */}
        <TopSelection
          exchange={exchange} setExchange={setExchange}
          symbol={symbol} setSymbol={setSymbol}
          expiry={expiry} setExpiry={setExpiry}
          qty={qty} setQty={setQty}
          segment={segment} setSegment={setSegment}
          product={product} setProduct={setProduct}
          orderType={orderType} setOrderType={setOrderType}
          riskProtect={riskProtect} setRiskProtect={setRiskProtect}
          entryZone={entryZone} setEntryZone={setEntryZone}
          activeBroker={selectedBroker}
          expiries={expiriesList}
        />

        {/* THREE COLUMN TRADING SPLIT */}
        <div className="row g-2 mb-0" style={{ marginTop: '-16.5px' }}>
          {/* Column 1: Call Strike */}
          <div className="col-12 col-md-3 col-xl-2">
            <CallStrike
              symbol={symbol}
              expiry={expiry}
              onPlaceOrder={handlePlaceOrder}
              onExit={(strike) => handleExitPosition('all', `${symbol} ${strike}`)}
              activeBroker={selectedBroker}
              optionChain={optionChainData}
              isOptionChainLoading={isOptionChainLoading}
              underlyingLtp={indexLtp}
              underlyingHigh={indexHigh}
              underlyingLow={indexLow}
              strike={callStrike}
              onChangeStrike={setCallStrike}
              liveLtp={callLtp}
              funds={funds}
              onPlaceCustomOrder={handlePlaceCustomOrder}
              triggerToast={triggerToast}
              orderType={orderType}
              segment={segment}
            />
          </div>

          {/* Column 2: Candlestick Chart Widget */}
          <div className="col-12 col-md-6 col-xl-8">
            <ChartWidget
              symbol={symbol}
              globalMTM={globalMTM}
              positions={positions}
              onCloseAllPositions={handleCloseAllPositions}
              onCancelAllOrders={handleCancelAllOrders}
              activeBroker={selectedBroker}
              onLtpUpdate={(price, high, low) => {
                setIndexLtp(price);
                if (high) setIndexHigh(high);
                if (low) setIndexLow(low);
              }}
              expiry={expiry}
              expiries={expiriesList}
              wsAdditionalSymbols={additionalWsSymbols}
            />
          </div>

          {/* Column 3: Put Strike */}
          <div className="col-12 col-md-3 col-xl-2">
            <PutStrike
              symbol={symbol}
              expiry={expiry}
              onPlaceOrder={handlePlaceOrder}
              onExit={(strike) => handleExitPosition('all', `${symbol} ${strike}`)}
              activeBroker={selectedBroker}
              optionChain={optionChainData}
              isOptionChainLoading={isOptionChainLoading}
              underlyingLtp={indexLtp}
              underlyingHigh={indexHigh}
              underlyingLow={indexLow}
              strike={putStrike}
              onChangeStrike={setPutStrike}
              liveLtp={putLtp}
              funds={funds}
              onPlaceCustomOrder={handlePlaceCustomOrder}
              triggerToast={triggerToast}
              orderType={orderType}
              segment={segment}
            />
          </div>
        </div>

        {/* BOTTOM LOGS & POSITIONS TABS PORTAL */}
        <TabsPortal
          orders={orders}
          trades={trades}
          positions={positions}
          holdings={holdings}
          funds={funds}
          basketOrders={basketOrders}
          onCreateBasket={handleCreateBasket}
          onDeleteBasket={handleDeleteBasket}
          onExecuteBasket={handleExecuteBasket}
          activeBroker={selectedBroker}
          onExitPosition={handleExitPosition}
          onAddMoreQuantity={handleAddMoreQuantity}
          onRefresh={fetchTerminalData}
          symbol={symbol}
          indexLtp={indexLtp}
          onPlaceCustomOrder={handlePlaceCustomOrder}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />

        {/* BOTTOM NOTES & DISCLAIMER */}
        <TerminalDisclaimer />
      </div>
    </div>
  );
}
