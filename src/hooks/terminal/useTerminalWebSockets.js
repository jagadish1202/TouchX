import { useState, useEffect, useRef, useMemo } from 'react';
import tickEngineInstance from '../../services/TickEngine';
import { normalizeDhanPrice } from '../../utils/quantUtils';
import { isIndianMarketOpen } from '../../utils/market';
import { api } from '../../utils/api';

export function useTerminalWebSockets({
  selectedBroker,
  selectedBrokerId,
  isBrokerActive,
  symbol,
  expiry,
  exchange,
  underlyingSecId,
  positions,
  setPositions,
  orders,
  setOrders,
  holdings,
  setHoldings,
  setFunds,
  setTrades,
  optionChainData,
  setOptionChainData,
  fetchTerminalData,
  setLatencyStats,
  chartSymbol = null,
  chartSecurityId = null,
  isPaper = false,
  segment = 'OPTIONS',
  resolvedFuturesContract = null,
  triggerToast
}) {
  const [callStrike, setCallStrike] = useState(() => localStorage.getItem('touchx_call_strike') || '');
  const [putStrike, setPutStrike] = useState(() => localStorage.getItem('touchx_put_strike') || '');

  useEffect(() => { localStorage.setItem('touchx_call_strike', callStrike); }, [callStrike]);
  useEffect(() => { localStorage.setItem('touchx_put_strike', putStrike); }, [putStrike]);

  const [callLtp, setCallLtp] = useState(0);
  const [putLtp, setPutLtp] = useState(0);
  const [callHigh, setCallHigh] = useState(0);
  const [callLow, setCallLow] = useState(0);
  const [putHigh, setPutHigh] = useState(0);
  const [putLow, setPutLow] = useState(0);
  const [indexLtp, setIndexLtp] = useState(0);
  const [indexHigh, setIndexHigh] = useState(0);
  const [indexLow, setIndexLow] = useState(0);

  const [wsConnected, setWsConnected] = useState(false);
  const [wsReconnecting, setWsReconnecting] = useState(false);
  const lastTickTimeRef = useRef(0);
  const lastProcessedSymbolRef = useRef(symbol);
  const lastProcessedExpiryRef = useRef(expiry);

  // Reset selected call/put strikes on symbol or expiry changes
  useEffect(() => {
    if (lastProcessedSymbolRef.current && lastProcessedSymbolRef.current !== symbol) {
      setCallStrike('');
      setPutStrike('');
    }
    lastProcessedSymbolRef.current = symbol;
  }, [symbol]);

  useEffect(() => {
    if (lastProcessedExpiryRef.current && lastProcessedExpiryRef.current !== expiry) {
      setCallStrike('');
      setPutStrike('');
    }
    lastProcessedExpiryRef.current = expiry;
  }, [expiry]);

  // Reset live option LTPs on symbol or expiry changes
  useEffect(() => {
    setCallLtp(0);
    setPutLtp(0);
    setCallHigh(0);
    setCallLow(0);
    setPutHigh(0);
    setPutLow(0);
  }, [symbol, expiry]);

  // Reset live Index LTP on symbol changes
  useEffect(() => {
    setIndexLtp(0);
    setIndexHigh(0);
    setIndexLow(0);
  }, [symbol]);

  // Reset live LTP on strike changes to fall back to static LTP
  useEffect(() => {
    setCallLtp(0);
    setCallHigh(0);
    setCallLow(0);
  }, [callStrike]);

  useEffect(() => {
    setPutLtp(0);
    setPutHigh(0);
    setPutLow(0);
  }, [putStrike]);

  // Resolve security IDs for the selected strikes to subscribe via WebSocket
  // In FUTURES mode, both call and put use the same futures contract security ID
  const callSecurityId = useMemo(() => {
    if (segment === 'FUTURES' && resolvedFuturesContract) {
      return resolvedFuturesContract.security_id;
    }
    if (!optionChainData || !callStrike) return null;
    const strikePrice = parseFloat(callStrike.split(' ')[0]);
    const matched = optionChainData.oc?.find(item => item.strike_price === strikePrice);
    return matched?.ce?.security_id || null;
  }, [optionChainData, callStrike, segment, resolvedFuturesContract]);

  const putSecurityId = useMemo(() => {
    if (segment === 'FUTURES' && resolvedFuturesContract) {
      return resolvedFuturesContract.security_id;
    }
    if (!optionChainData || !putStrike) return null;
    const strikePrice = parseFloat(putStrike.split(' ')[0]);
    const matched = optionChainData.oc?.find(item => item.strike_price === strikePrice);
    return matched?.pe?.security_id || null;
  }, [optionChainData, putStrike, segment, resolvedFuturesContract]);

  const additionalWsSymbols = useMemo(() => {
    const list = [];
    // In FUTURES mode, subscribe to the resolved futures contract symbol
    if (segment === 'FUTURES' && resolvedFuturesContract) {
      list.push({
        symbol: resolvedFuturesContract.symbol,
        exchange: exchange,
        securityId: resolvedFuturesContract.security_id
      });
    } else {
      // In OPTIONS/EQ mode, subscribe to individual CE/PE symbols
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
    }
    if (chartSecurityId && chartSymbol) {
      let cleanSymbol = chartSymbol;
      if (cleanSymbol.startsWith('NSE ') || cleanSymbol.startsWith('BSE ') || cleanSymbol.startsWith('MCX ')) {
        cleanSymbol = cleanSymbol.split(' ').slice(1).join(' ');
      }
      list.push({
        symbol: cleanSymbol,
        exchange: exchange,
        securityId: chartSecurityId
      });
    }
    return list;
  }, [callSecurityId, callStrike, putSecurityId, putStrike, chartSecurityId, chartSymbol, exchange, segment, resolvedFuturesContract]);

  // Decoupled Market Data Tick Engine Lifecycle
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
        selectedBroker.accessToken || '',
        selectedBroker.clientId || '',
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
  }, [selectedBrokerId, selectedBroker?.accessToken, selectedBroker?.clientId]);

  // Memoize positions security IDs to prevent redundant dependency triggers
  const positionsSecIds = useMemo(() => {
    return positions.map(p => p.securityId).join(',');
  }, [positions]);

  // Memoize holdings security IDs
  const holdingsSecIds = useMemo(() => {
    return holdings.map(h => h.securityId).filter(Boolean).join(',');
  }, [holdings]);

  // Memoize orders security IDs
  const ordersSecIds = useMemo(() => {
    return orders.map(o => o.security_id || o.securityId).filter(Boolean).join(',');
  }, [orders]);

  // Memoize symbols list dynamically to optimize background subscription passes
  const wsSymbols = useMemo(() => {
    if (!isBrokerActive) return [];
    const wsSymbol = symbol === 'SENSEX' ? 'SENSEX' : symbol;
    const mcxSymbols = ['CRUDEOIL', 'GOLD'];
    const bseSymbols = ['SENSEX', 'BANKEX'];
    const exchangeSegment = mcxSymbols.includes(symbol) ? 'MCX' : bseSymbols.includes(symbol) ? 'BSE' : 'NSE';
    const symbolUpper = wsSymbol.toUpperCase().replace(/\s+/g, '');
    
    const brokerNameLower = (selectedBroker?.brokerName || selectedBroker?.broker_name || '').toLowerCase();
    const isZerodha = brokerNameLower === 'zerodha';
    const isUpstox = brokerNameLower === 'upstox';
    const isAngelOne = brokerNameLower === 'angelone' || brokerNameLower === 'angel one';
    const isFyers = brokerNameLower === 'fyers';
    const isZebu = brokerNameLower === 'zebu';

    let securityIdMap, defaultSecId;
    if (isZerodha) {
      securityIdMap = {
        'NIFTY': '256265',
        'BANKNIFTY': '260105',
        'FINNIFTY': '257801',
        'MIDCPNIFTY': '288009',
        'SENSEX': '265',
        'BANKEX': '274441',
        'CRUDEOIL': symbolUpper === 'CRUDEOIL' && underlyingSecId && underlyingSecId !== '13' && underlyingSecId !== '256265' ? underlyingSecId : '256265',
        'GOLD': symbolUpper === 'GOLD' && underlyingSecId && underlyingSecId !== '13' && underlyingSecId !== '256265' ? underlyingSecId : '256265'
      };
      defaultSecId = '256265';
    } else if (isZebu) {
      securityIdMap = {
        'NIFTY': '26000',
        'BANKNIFTY': '26009',
        'FINNIFTY': '26017',
        'MIDCPNIFTY': '26074',
        'SENSEX': '1',
        'BANKEX': '12',
        'CRUDEOIL': symbolUpper === 'CRUDEOIL' && underlyingSecId && underlyingSecId !== '13' && underlyingSecId !== '26000' ? underlyingSecId : '26000',
        'GOLD': symbolUpper === 'GOLD' && underlyingSecId && underlyingSecId !== '13' && underlyingSecId !== '26000' ? underlyingSecId : '26000'
      };
      defaultSecId = '26000';
    } else if (isUpstox) {
      securityIdMap = {
        'NIFTY': 'NSE_INDEX|Nifty 50',
        'BANKNIFTY': 'NSE_INDEX|Nifty Bank',
        'FINNIFTY': 'NSE_INDEX|Nifty Fin Service',
        'MIDCPNIFTY': 'NSE_INDEX|NIFTY MID SELECT',
        'SENSEX': 'BSE_INDEX|SENSEX',
        'BANKEX': 'BSE_INDEX|BANKEX',
        'CRUDEOIL': underlyingSecId || 'MCX_FO|CRUDEOIL',
        'GOLD': underlyingSecId || 'MCX_FO|GOLD'
      };
      defaultSecId = 'NSE_INDEX|Nifty 50';
    } else if (isAngelOne) {
      securityIdMap = {
        'NIFTY': '99926000',
        'BANKNIFTY': '99926009',
        'FINNIFTY': '99926037',
        'MIDCPNIFTY': '99926074',
        'SENSEX': '99919000',
        'BANKEX': '99919012',
        'CRUDEOIL': symbolUpper === 'CRUDEOIL' && underlyingSecId && underlyingSecId !== '13' && underlyingSecId !== '99926000' ? underlyingSecId : '99926000',
        'GOLD': symbolUpper === 'GOLD' && underlyingSecId && underlyingSecId !== '13' && underlyingSecId !== '99926000' ? underlyingSecId : '99926000'
      };
      defaultSecId = '99926000';
    } else if (isFyers) {
      securityIdMap = {
        'NIFTY': 'NSE:NIFTY50-INDEX',
        'BANKNIFTY': 'NSE:NIFTYBANK-INDEX',
        'FINNIFTY': 'NSE:FINNIFTY-INDEX',
        'MIDCPNIFTY': 'NSE:MIDCPNIFTY-INDEX',
        'SENSEX': 'BSE:SENSEX-INDEX',
        'BANKEX': 'BSE:BANKEX-INDEX',
        'CRUDEOIL': underlyingSecId || 'MCX:CRUDEOIL-INDEX',
        'GOLD': underlyingSecId || 'MCX:GOLD-INDEX'
      };
      defaultSecId = 'NSE:NIFTY50-INDEX';
    } else {
      // Dhan (default)
      securityIdMap = {
        'NIFTY': '13',
        'BANKNIFTY': '25',
        'FINNIFTY': '27',
        'MIDCPNIFTY': '442',
        'SENSEX': '51',
        'BANKEX': '69',
        'CRUDEOIL': symbolUpper === 'CRUDEOIL' && underlyingSecId !== '13' ? underlyingSecId : '444',
        'GOLD': symbolUpper === 'GOLD' && underlyingSecId !== '13' ? underlyingSecId : '445'
      };
      defaultSecId = '13';
    }
    
    // Resolve security ID safely to avoid collision where option symbols map to '13'
    let secId = securityIdMap[symbolUpper];
    if (!secId) {
      const isOptionSymbol = symbolUpper.includes('CE') || symbolUpper.includes('PE') || symbolUpper.includes('FUT');
      if (!isOptionSymbol) {
        secId = underlyingSecId;
      }
    }

    const uniqueSymbolsMap = new Map();

    const addSymbol = (sym, exch, id) => {
      const cleanId = String(id || '').trim();
      if (!cleanId) return;
      uniqueSymbolsMap.set(cleanId, {
        symbol: sym,
        exchange: exch || 'NSE',
        securityId: cleanId
      });
    };

    if (secId) {
      addSymbol(wsSymbol, exchangeSegment, secId);
    }

    // Always subscribe to the underlying index so spot price keeps updating in the UI
    if (underlyingSecId) {
      const getIndexSymbolFromId = (id) => {
        const idStr = String(id || '');
        if (idStr === '13' || idStr === '256265' || idStr === '99926000' || idStr === '26000' || idStr.includes('Nifty 50') || idStr.includes('NIFTY50') || idStr.includes('NIFTY_INDEX')) return 'NIFTY';
        if (idStr === '25' || idStr === '260105' || idStr === '99926009' || idStr === '26009' || idStr.includes('Nifty Bank') || idStr.includes('NIFTYBANK')) return 'BANKNIFTY';
        if (idStr === '27' || idStr === '257801' || idStr === '99926037' || idStr === '26017' || idStr.includes('Nifty Fin') || idStr.includes('FINNIFTY')) return 'FINNIFTY';
        if (idStr === '442' || idStr === '288009' || idStr === '99926074' || idStr === '26074' || idStr.includes('MID SELECT') || idStr.includes('MIDCPNIFTY')) return 'MIDCPNIFTY';
        if (idStr === '51' || idStr === '265' || idStr === '99919000' || idStr === '1' || idStr.includes('SENSEX')) return 'SENSEX';
        if (idStr === '69' || idStr === '274441' || idStr === '99919012' || idStr === '12' || idStr.includes('BANKEX')) return 'BANKEX';
        if (idStr === '444' || symbolUpper.includes('CRUDEOIL')) return 'CRUDEOIL';
        if (idStr === '445' || symbolUpper.includes('GOLD')) return 'GOLD';
        return null;
      };
      const indexSymbol = getIndexSymbolFromId(underlyingSecId);
      if (indexSymbol) {
        addSymbol(indexSymbol, exchangeSegment, underlyingSecId);
      }
    }

    if (positions && positions.length > 0) {
      positions.forEach(pos => {
        addSymbol(pos.symbol, pos.exchange, pos.securityId);
      });
    }

    if (holdings && holdings.length > 0) {
      holdings.forEach(h => {
        addSymbol(h.symbol, h.exchange, h.securityId);
      });
    }

    if (additionalWsSymbols && additionalWsSymbols.length > 0) {
      additionalWsSymbols.forEach(item => {
        addSymbol(item.symbol, item.exchange, item.securityId);
      });
    }

    if (orders && orders.length > 0) {
      orders.forEach(ord => {
        const ordSecId = ord.security_id || ord.securityId;
        addSymbol(ord.symbol, ord.exchange, ordSecId);
      });
    }

    return Array.from(uniqueSymbolsMap.values());
  }, [symbol, isBrokerActive, positionsSecIds, holdingsSecIds, additionalWsSymbols, ordersSecIds, underlyingSecId, selectedBroker]);

  // Push active symbols to TickEngine
  const wsSymbolsRef = useRef(wsSymbols);
  useEffect(() => {
    wsSymbolsRef.current = wsSymbols;
    if (isBrokerActive) {
      tickEngineInstance.setSymbols(wsSymbols);
    }
  }, [wsSymbols, isBrokerActive]);

  // Push active positions to background Web Worker for decoupled P&L calculations
  const positionsTradeKey = useMemo(() => {
    return JSON.stringify(positions.map(p => ({
      id: p.id,
      qty: p.qty,
      avgPrice: p.avgPrice,
      buyQty: p.buyQty,
      sellQty: p.sellQty,
      buyAvg: p.buyAvg,
      sellAvg: p.sellAvg,
      realizedPnl: p.realizedPnl
    })));
  }, [positions]);

  useEffect(() => {
    if (isBrokerActive && positions.length > 0) {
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
        currentPrice: pos.currentPrice,
        realizedPnl: pos.realizedPnl,
        unrealizedPnl: pos.unrealizedPnl
      }));
      tickEngineInstance.setPositions(shallowPositions);
    }
  }, [positionsTradeKey, isBrokerActive]);

  // Helper: compute position P&L inline
  const computePositionPnl = (pos, livePrice) => {
    let buyQty = pos.buyQty;
    let sellQty = pos.sellQty;
    let buyAvg = pos.buyAvg;
    let sellAvg = pos.sellAvg;

    if (pos.qty > 0 && (!buyQty || buyQty < pos.qty)) {
      buyQty = pos.qty;
      buyAvg = pos.avgPrice;
    }
    if (pos.qty < 0 && (!sellQty || sellQty < Math.abs(pos.qty))) {
      sellQty = Math.abs(pos.qty);
      sellAvg = pos.avgPrice;
    }

    buyQty = buyQty || 0;
    sellQty = sellQty || 0;
    buyAvg = buyAvg || 0.0;
    sellAvg = sellAvg || 0.0;

    const netQty = buyQty - sellQty;
    const multiplier = pos.multiplier || 1;
    const realizedPnl = parseFloat(pos.realizedPnl) || 0.0;

    let unrealizedPnl = 0.0;
    if (netQty !== 0) {
      if (netQty > 0 && buyAvg > 0) {
        unrealizedPnl = (livePrice - buyAvg) * netQty * multiplier;
      } else if (netQty < 0 && sellAvg > 0) {
        unrealizedPnl = (sellAvg - livePrice) * Math.abs(netQty) * multiplier;
      } else {
        unrealizedPnl = parseFloat(pos.unrealizedPnl) || 0.0;
      }
    }

    const totalPnl = realizedPnl + unrealizedPnl;
    return {
      realizedPnl,
      unrealizedPnl,
      pnl: totalPnl,
      dayPnl: totalPnl,
      currentMTM: totalPnl,
      buyQty,
      sellQty,
      buyAvg,
      sellAvg
    };
  };

  const callSecurityIdRef = useRef(callSecurityId);
  const putSecurityIdRef = useRef(putSecurityId);
  const symbolRef = useRef(symbol);
  const underlyingSecIdRef = useRef(underlyingSecId);

  useEffect(() => { callSecurityIdRef.current = callSecurityId; }, [callSecurityId]);
  useEffect(() => { putSecurityIdRef.current = putSecurityId; }, [putSecurityId]);
  useEffect(() => { symbolRef.current = symbol; }, [symbol]);
  useEffect(() => { underlyingSecIdRef.current = underlyingSecId; }, [underlyingSecId]);

  // Ref for selectedBroker to avoid re-creating the subscription listener
  // every time the broker object reference changes (e.g., on AuthContext re-fetch).
  const selectedBrokerRef = useRef(selectedBroker);
  useEffect(() => { selectedBrokerRef.current = selectedBroker; }, [selectedBroker]);

  // Central WebSocket message handlers
  useEffect(() => {
    if (!isBrokerActive) return;

    const unsubscribe = tickEngineInstance.subscribe((msg) => {
      if (msg.type === 'STATUS') {
        console.log('[TICK_ENGINE] Connection status updated:', msg.isConnected);
        setWsConnected(msg.isConnected);
        setWsReconnecting(msg.isReconnecting || false);
        if (msg.isConnected) {
          console.log('[TICK_ENGINE] Socket connected/reconnected. Performing recovery sync...');
          fetchTerminalData();
          // Re-push symbol subscriptions to TickEngine in case the worker
          // reconnected with a fresh WebSocket that has no subscriptions.
          if (wsSymbolsRef.current && wsSymbolsRef.current.length > 0) {
            tickEngineInstance.setSymbols(wsSymbolsRef.current);
          }
        }
      } else if (msg.type === 'SESSION_EXPIRED') {
        console.warn('[TICK_ENGINE] Broker session expired:', msg.payload);
        if (triggerToast) {
          triggerToast(msg.payload?.message || 'Broker session expired. Please re-login.', 'danger');
        }
      } else if (msg.type === 'ORDER_UPDATE') {
        const msgIsPaper = !!msg.isPaper;
        if (msgIsPaper !== isPaper) return;
        console.log('[TICK_ENGINE] WS Order update event received:', msg.orders);
        setOrders(msg.orders);
        const loadedTrades = msg.orders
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
      } else if (msg.type === 'POSITION_UPDATE') {
        const msgIsPaper = !!msg.isPaper;
        if (msgIsPaper !== isPaper) return;
        console.log('[TICK_ENGINE] WS Position update event received:', msg.positions);
        setPositions(prev => {
          const prevMap = {};
          prev.forEach(p => { prevMap[p.id] = p; });
          return msg.positions.map(p => {
            const existing = prevMap[p.id];
            if (existing) {
              const isRecentRestSync = existing.lastRestSync && (Date.now() - existing.lastRestSync < 30000);

              let slPrice = p.slPrice;
              if (isRecentRestSync && (p.slPrice === 0 || !p.slPrice) && existing.slPrice > 0) {
                slPrice = existing.slPrice;
              } else if (p.slPrice === undefined || p.slPrice === null) {
                slPrice = existing.slPrice || 0;
              }

              let targetPrice = p.targetPrice;
              if (isRecentRestSync && (p.targetPrice === 0 || !p.targetPrice) && existing.targetPrice > 0) {
                targetPrice = existing.targetPrice;
              } else if (p.targetPrice === undefined || p.targetPrice === null) {
                targetPrice = existing.targetPrice || 0;
              }

              let trailingSL = p.trailingSL;
              if (isRecentRestSync && (p.trailingSL === 0 || !p.trailingSL) && existing.trailingSL > 0) {
                trailingSL = existing.trailingSL;
              } else if (p.trailingSL === undefined || p.trailingSL === null) {
                trailingSL = existing.trailingSL || 0;
              }

              return {
                ...p,
                slPrice,
                targetPrice,
                trailingSL,
                lastRestSync: existing.lastRestSync
              };
            }
            return p;
          });
        });
      } else if (msg.type === 'FUNDS_UPDATE') {
        const msgIsPaper = !!msg.isPaper;
        if (msgIsPaper !== isPaper) return;
        console.log('[TICK_ENGINE] WS Funds update event received:', msg.funds);
        setFunds(msg.funds);
      } else if (msg.type === 'HOLDINGS_UPDATE') {
        const msgIsPaper = !!msg.isPaper;
        if (msgIsPaper !== isPaper) return;
        console.log('[TICK_ENGINE] WS Holdings update event received:', msg.holdings);
        setHoldings(msg.holdings);
      } else if (msg.type === 'LATENCY_PONG') {
        // Pong-based latency is now a fallback — tick-based latency takes priority
        if (!msg.telemetry) {
          const t_render = Date.now();
          const { srv, net, t_ws_recv } = msg.latency;
          const ui = Math.max(0, t_render - t_ws_recv);
          setLatencyStats(prev => {
            // Only update if no tick-based data has been set yet
            if (!prev.providerToBackend && !prev.backendProcessing) {
              return {
                processTime: srv,
                transitTime: net,
                renderTime: ui,
                totalTime: srv + net + ui,
                providerToBackend: 0,
                backendProcessing: srv,
                backendToFrontend: net,
                frontendRender: ui,
              };
            }
            return prev;
          });
        }
      } else if (msg.type === 'TICK_BATCH') {
        const { prices, positions: updatedPositions } = msg;
        const t_ui_render = Date.now();
        lastTickTimeRef.current = t_ui_render;

        // Compute tick-based latency from the first available telemetry entry
        if (msg.telemetry) {
          const telKeys = Object.keys(msg.telemetry);
          if (telKeys.length > 0) {
            const tel = msg.telemetry[telKeys[0]];
            if (tel && tel.t_recv && tel.t_send && tel.t_ws_recv) {
              const providerToBackend = tel.t_provider ? Math.max(0, tel.t_recv - tel.t_provider) : 0;
              const backendProcessing = Math.max(0, tel.t_send - tel.t_recv);
              const backendToFrontend = Math.max(0, tel.t_ws_recv - tel.t_send);
              const frontendRender = Math.max(0, t_ui_render - tel.t_ws_recv);
              const totalTime = providerToBackend + backendProcessing + backendToFrontend + frontendRender;

              setLatencyStats({
                providerToBackend,
                backendProcessing,
                backendToFrontend,
                frontendRender,
                totalTime,
                // Keep legacy fields for backward compatibility
                processTime: backendProcessing,
                transitTime: backendToFrontend,
                renderTime: frontendRender,
              });
            }
          }
        }

        const currentSymbol = symbolRef.current;
        const currentUnderlyingSecId = underlyingSecIdRef.current;
        const currentCallSecurityId = callSecurityIdRef.current;
        const currentPutSecurityId = putSecurityIdRef.current;

        setPositions(prev => {
          let hasChanged = false;
          const next = prev.map(p => {
            const secId = String(p.securityId);
            const livePrice = prices[secId];
            const isClosed = !p.qty || Number(p.qty) === 0;
            const match = !isClosed && updatedPositions ? updatedPositions.find(up => up.id === p.id) : null;

            if (livePrice !== undefined && livePrice !== p.currentPrice) {
              hasChanged = true;
              const pnlData = match ? {
                pnl: match.pnl,
                dayPnl: match.dayPnl,
                realizedPnl: match.realizedPnl,
                unrealizedPnl: match.unrealizedPnl,
                currentMTM: match.currentMTM
              } : (!isClosed ? computePositionPnl(p, livePrice) : {
                pnl: parseFloat(p.realizedPnl) || 0.0,
                dayPnl: parseFloat(p.realizedPnl) || 0.0,
                realizedPnl: parseFloat(p.realizedPnl) || 0.0,
                unrealizedPnl: 0.0,
                currentMTM: parseFloat(p.realizedPnl) || 0.0
              });
              return { ...p, currentPrice: livePrice, ltp: livePrice, ...pnlData };
            } else if (match && (match.pnl !== p.pnl || match.currentPrice !== p.currentPrice)) {
              hasChanged = true;
              return {
                ...p,
                currentPrice: match.currentPrice,
                ltp: match.currentPrice,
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

        setOrders(prev => {
          let hasChanged = false;
          const next = prev.map(o => {
            const secId = String(o.security_id || o.securityId || '');
            const livePrice = prices[secId];
            if (livePrice !== undefined && livePrice !== o.ltp) {
              hasChanged = true;
              return { ...o, ltp: livePrice };
            }
            return o;
          });
          return hasChanged ? next : prev;
        });

        {
          const brokerNameLower = (selectedBrokerRef.current?.brokerName || selectedBrokerRef.current?.broker_name || '').toLowerCase();
          const isZerodha = brokerNameLower === 'zerodha';
          const isUpstox = brokerNameLower === 'upstox';
          const isAngelOne = brokerNameLower === 'angelone' || brokerNameLower === 'angel one';
          const isFyers = brokerNameLower === 'fyers';
          const isZebu = brokerNameLower === 'zebu';
          const wsSymbol = currentSymbol === 'SENSEX' ? 'SENSEX' : currentSymbol;
          const symbolUpper = wsSymbol.toUpperCase().replace(/\s+/g, '');

          let securityIdMap, defaultSecId;
          if (isZerodha) {
            securityIdMap = {
              'NIFTY': '256265',
              'BANKNIFTY': '260105',
              'FINNIFTY': '257801',
              'MIDCPNIFTY': '288009',
              'SENSEX': '265',
              'BANKEX': '274441',
              'CRUDEOIL': symbolUpper === 'CRUDEOIL' && currentUnderlyingSecId && currentUnderlyingSecId !== '13' && currentUnderlyingSecId !== '256265' ? currentUnderlyingSecId : '256265',
              'GOLD': symbolUpper === 'GOLD' && currentUnderlyingSecId && currentUnderlyingSecId !== '13' && currentUnderlyingSecId !== '256265' ? currentUnderlyingSecId : '256265'
            };
            defaultSecId = '256265';
          } else if (isZebu) {
            securityIdMap = {
              'NIFTY': '26000',
              'BANKNIFTY': '26009',
              'FINNIFTY': '26017',
              'MIDCPNIFTY': '26074',
              'SENSEX': '1',
              'BANKEX': '12',
              'CRUDEOIL': symbolUpper === 'CRUDEOIL' && currentUnderlyingSecId && currentUnderlyingSecId !== '13' && currentUnderlyingSecId !== '26000' ? currentUnderlyingSecId : '26000',
              'GOLD': symbolUpper === 'GOLD' && currentUnderlyingSecId && currentUnderlyingSecId !== '13' && currentUnderlyingSecId !== '26000' ? currentUnderlyingSecId : '26000'
            };
            defaultSecId = '26000';
          } else if (isUpstox) {
            securityIdMap = {
              'NIFTY': 'NSE_INDEX|Nifty 50',
              'BANKNIFTY': 'NSE_INDEX|Nifty Bank',
              'FINNIFTY': 'NSE_INDEX|Nifty Fin Service',
              'MIDCPNIFTY': 'NSE_INDEX|NIFTY MID SELECT',
              'SENSEX': 'BSE_INDEX|SENSEX',
              'BANKEX': 'BSE_INDEX|BANKEX',
              'CRUDEOIL': currentUnderlyingSecId || 'MCX_FO|CRUDEOIL',
              'GOLD': currentUnderlyingSecId || 'MCX_FO|GOLD'
            };
            defaultSecId = 'NSE_INDEX|Nifty 50';
          } else if (isAngelOne) {
            securityIdMap = {
              'NIFTY': '99926000',
              'BANKNIFTY': '99926009',
              'FINNIFTY': '99926037',
              'MIDCPNIFTY': '99926074',
              'SENSEX': '99919000',
              'BANKEX': '99919012',
              'CRUDEOIL': symbolUpper === 'CRUDEOIL' && currentUnderlyingSecId && currentUnderlyingSecId !== '13' && currentUnderlyingSecId !== '99926000' ? currentUnderlyingSecId : '99926000',
              'GOLD': symbolUpper === 'GOLD' && currentUnderlyingSecId && currentUnderlyingSecId !== '13' && currentUnderlyingSecId !== '99926000' ? currentUnderlyingSecId : '99926000'
            };
            defaultSecId = '99926000';
          } else if (isFyers) {
            securityIdMap = {
              'NIFTY': 'NSE:NIFTY50-INDEX',
              'BANKNIFTY': 'NSE:NIFTYBANK-INDEX',
              'FINNIFTY': 'NSE:FINNIFTY-INDEX',
              'MIDCPNIFTY': 'NSE:MIDCPNIFTY-INDEX',
              'SENSEX': 'BSE:SENSEX-INDEX',
              'BANKEX': 'BSE:BANKEX-INDEX',
              'CRUDEOIL': symbolUpper === 'CRUDEOIL' && currentUnderlyingSecId && currentUnderlyingSecId !== '13' ? currentUnderlyingSecId : 'MCX:CRUDEOIL-INDEX',
              'GOLD': symbolUpper === 'GOLD' && currentUnderlyingSecId && currentUnderlyingSecId !== '13' ? currentUnderlyingSecId : 'MCX:GOLD-INDEX'
            };
            defaultSecId = 'NSE:NIFTY50-INDEX';
          } else {
            securityIdMap = {
              'NIFTY': '13',
              'BANKNIFTY': '25',
              'FINNIFTY': '27',
              'MIDCPNIFTY': '442',
              'SENSEX': '51',
              'BANKEX': '69',
              'CRUDEOIL': symbolUpper === 'CRUDEOIL' && currentUnderlyingSecId !== '13' ? currentUnderlyingSecId : '444',
              'GOLD': symbolUpper === 'GOLD' && currentUnderlyingSecId !== '13' ? currentUnderlyingSecId : '445'
            };
            defaultSecId = '13';
          }
          const indexSecId = securityIdMap[symbolUpper] || currentUnderlyingSecId || defaultSecId;
          const indexSecIdStr = String(indexSecId || '').toLowerCase();
          const symbolUpperStr = String(symbolUpper || '').toLowerCase();
          const currentSymStr = String(currentSymbol || '').toLowerCase();

          // Robust multi-key lookup for Index LTP (checks securityId, symbolUpper, currentSymbol, and index aliases)
          const resolveTickPrice = (secId, sym1, sym2) => {
            if (!prices) return undefined;
            const targetKeys = [secId, String(secId), sym1, sym2].filter(Boolean);
            for (const key of targetKeys) {
              if (prices[key] !== undefined && prices[key] !== null) {
                return prices[key];
              }
            }
            const targetLower = targetKeys.map(k => String(k).toLowerCase());
            const matchedKey = Object.keys(prices).find(k => targetLower.includes(k.toLowerCase()));
            return matchedKey ? prices[matchedKey] : undefined;
          };

          const resolveOhlcData = (secId, sym1, sym2) => {
            if (!msg.ohlc) return undefined;
            const targetKeys = [secId, String(secId), sym1, sym2].filter(Boolean);
            for (const key of targetKeys) {
              if (msg.ohlc[key]) {
                return msg.ohlc[key];
              }
            }
            const targetLower = targetKeys.map(k => String(k).toLowerCase());
            const matchedKey = Object.keys(msg.ohlc).find(k => targetLower.includes(k.toLowerCase()));
            return matchedKey ? msg.ohlc[matchedKey] : undefined;
          };

          const indexPrice = resolveTickPrice(indexSecId, symbolUpper, currentSymbol);
          if (indexPrice !== undefined && indexPrice > 0) {
            setIndexLtp(indexPrice);
          }

          const indexOhlc = resolveOhlcData(indexSecId, symbolUpper, currentSymbol);
          if (indexOhlc) {
            if (indexOhlc.high !== undefined && indexOhlc.high > 0) {
              setIndexHigh(indexOhlc.high);
            }
            if (indexOhlc.low !== undefined && indexOhlc.low > 0) {
              setIndexLow(indexOhlc.low);
            }
          }
        }

        if (currentCallSecurityId) {
          const callSecIdStr = String(currentCallSecurityId);
          const callPrice = prices[currentCallSecurityId] ?? prices[callSecIdStr] ?? (callStrike ? prices[callStrike] : undefined);
          if (callPrice !== undefined && callPrice > 0) {
            setCallLtp(callPrice);
          }
          if (msg.ohlc) {
            const callOhlc = msg.ohlc[currentCallSecurityId] ?? msg.ohlc[callSecIdStr];
            if (callOhlc) {
              if (callOhlc.high !== undefined && callOhlc.high > 0) setCallHigh(callOhlc.high);
              if (callOhlc.low !== undefined && callOhlc.low > 0) setCallLow(callOhlc.low);
            }
          }
        }

        if (currentPutSecurityId) {
          const putSecIdStr = String(currentPutSecurityId);
          const putPrice = prices[currentPutSecurityId] ?? prices[putSecIdStr] ?? (putStrike ? prices[putStrike] : undefined);
          if (putPrice !== undefined && putPrice > 0) {
            setPutLtp(putPrice);
          }
          if (msg.ohlc) {
            const putOhlc = msg.ohlc[currentPutSecurityId] ?? msg.ohlc[putSecIdStr];
            if (putOhlc) {
              if (putOhlc.high !== undefined && putOhlc.high > 0) setPutHigh(putOhlc.high);
              if (putOhlc.low !== undefined && putOhlc.low > 0) setPutLow(putOhlc.low);
            }
          }
        }


        setHoldings(prev => {
          let hasChanged = false;
          const next = prev.map(h => {
            const secId = String(h.securityId || '');
            const livePrice = prices[secId];
            if (livePrice !== undefined && livePrice !== h.currentPrice) {
              hasChanged = true;
              const pnl = (livePrice - h.avgPrice) * h.qty;
              return { ...h, currentPrice: livePrice, ltp: livePrice, pnl };
            }
            return h;
          });
          return hasChanged ? next : prev;
        });
      }
    });

    return () => {
      unsubscribe();
    };
  }, [isBrokerActive, fetchTerminalData, setPositions, setOrders, setTrades, setFunds, setHoldings, setLatencyStats, isPaper]);

  // REST fallback polling for Index LTP when WebSocket ticks stall
  // This safety net polls the market-quote API every 15s during market hours
  // if no ticks have arrived in the last 15 seconds (regardless of WS connection status).
  useEffect(() => {
    if (!isBrokerActive || !selectedBrokerId) return;

    const pollIndexLtp = async () => {
      // Only poll during market hours
      if (!isIndianMarketOpen(symbol)) return;

      // Skip if ticks are flowing normally (received within last 15s)
      const ticksAreFlowing = lastTickTimeRef.current > 0 && (Date.now() - lastTickTimeRef.current) < 15000;
      if (ticksAreFlowing) return;

      const mcxSymbols = ['CRUDEOIL', 'GOLD'];
      const bseSymbols = ['SENSEX', 'BANKEX'];
      const exchangeSegment = mcxSymbols.includes(symbol) ? 'MCX' : bseSymbols.includes(symbol) ? 'BSE' : 'NSE';
      const wsSymbol = symbol === 'SENSEX' ? 'SENSEX' : symbol;

      try {
        const response = await api.get(`/api/v1/brokers/${selectedBrokerId}/market-quote/${exchangeSegment}/${encodeURIComponent(wsSymbol)}`);
        if (response.success && response.last_price) {
          const lastPrice = parseFloat(response.last_price);
          if (lastPrice > 0) {
            console.log(`[WS_HOOK] REST fallback: Index ${symbol} LTP = ${lastPrice}`);
            setIndexLtp(lastPrice);
            if (response.ohlc) {
              if (response.ohlc.high > 0) setIndexHigh(parseFloat(response.ohlc.high));
              if (response.ohlc.low > 0) setIndexLow(parseFloat(response.ohlc.low));
            }
          }
        }
      } catch (err) {
        console.warn('[WS_HOOK] REST fallback poll for index LTP failed:', err.message);
      }
    };

    const interval = setInterval(pollIndexLtp, 15000);
    return () => clearInterval(interval);
  }, [isBrokerActive, selectedBrokerId, symbol]);

  return {
    callStrike, setCallStrike,
    putStrike, setPutStrike,
    callSecurityId,
    putSecurityId,
    callLtp, setCallLtp,
    putLtp, setPutLtp,
    callHigh, setCallHigh,
    callLow, setCallLow,
    putHigh, setPutHigh,
    putLow, setPutLow,
    indexLtp, setIndexLtp,
    indexHigh, setIndexHigh,
    indexLow, setIndexLow,
    wsConnected, setWsConnected,
    wsReconnecting, setWsReconnecting,
    additionalWsSymbols,
    lastTickTimeRef
  };
}
