/**
 * TickEngine.js
 * A centralized, multi-threaded high-performance tick processor for TouchX.
 * Decouples Dhan WebSocket binary processing and position P&L calculations from the React UI thread.
 */

// Define the inline worker code as a string
const workerCode = `
  let ws = null;
  let priceCache = {}; // securityId -> lastPrice
  let priceTelemetryCache = {}; // securityId -> telemetry
  let ohlcCache = {};  // securityId -> { high, low }
  let positions = [];
  let positionsBySecurityId = Object.create(null);
  let wsSymbols = [];
  let mainIndexSecId = "13"; // Default NIFTY
  let isConnected = false;
  let pingIntervalId = null;
  let pongWatchdogId = null;
  let lastPongTime = 0;
  let wsUrlString = "";
  let reconnectAttempts = 0;
  let reconnectTimeoutId = null;
  let isReconnecting = false;
  let isTabVisible = true;
  let pendingSymbolsUpdate = false;

  // Configuration for throttling
  let isDirty = false;

  self.onmessage = function(event) {
    const { type, payload } = event.data;

    switch (type) {
      case 'INIT':
        if (wsUrlString === payload.wsUrl && ws && (ws.readyState === 0 || ws.readyState === 1)) {
          break;
        }
        wsUrlString = payload.wsUrl;
        reconnectAttempts = 0;
        isReconnecting = false;
        if (reconnectTimeoutId) {
          clearTimeout(reconnectTimeoutId);
          reconnectTimeoutId = null;
        }
        initWebSocket(payload.wsUrl);
        break;
      case 'SET_SYMBOLS':
        updateSymbols(payload.symbols);
        break;
      case 'SET_POSITIONS':
        updatePositions(payload.positions);
        break;
      case 'SET_MAIN_INDEX_SEC_ID':
        mainIndexSecId = String(payload.secId);
        break;
      case 'SET_VISIBILITY':
        isTabVisible = !!payload.isVisible;
        if (isTabVisible) {
          const now = Date.now();
          const wsState = ws ? ws.readyState : -1;
          const isNotConnectedOrConnecting = wsState === -1 || wsState === 2 || wsState === 3;
          if (isNotConnectedOrConnecting && wsUrlString) {
            console.log('[TICK_WORKER] Tab/Window became active. Reconnecting...');
            reconnectAttempts = 0;
            if (reconnectTimeoutId) {
              clearTimeout(reconnectTimeoutId);
              reconnectTimeoutId = null;
            }
            initWebSocket(wsUrlString);
          } else if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ action: 'ping', timestamp: now }));
          }
        }
        break;
      case 'DISCONNECT':
        wsUrlString = "";
        reconnectAttempts = 0;
        isReconnecting = false;
        if (reconnectTimeoutId) {
          clearTimeout(reconnectTimeoutId);
          reconnectTimeoutId = null;
        }
        if (pongWatchdogId) {
          clearInterval(pongWatchdogId);
          pongWatchdogId = null;
        }
        if (ws) {
          ws.onclose = null;
          ws.onerror = null;
          ws.close();
          ws = null;
        }
        isConnected = false;
        if (pingIntervalId) {
          clearInterval(pingIntervalId);
          pingIntervalId = null;
        }
        break;
    }
  };

  function initWebSocket(wsUrl) {
    wsUrlString = wsUrl;
    isConnected = false;

    if (ws) {
      ws.onclose = null;
      ws.onerror = null;
      ws.close();
    }

    if (!wsUrl) {
      isReconnecting = false;
      self.postMessage({ type: 'STATUS', payload: { isConnected: false, isReconnecting: false } });
      return;
    }
    
    self.postMessage({ type: 'STATUS', payload: { isConnected: false, isReconnecting: true } });
    
    try {
      ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer';

      ws.onopen = function() {
        console.log('[TICK_WORKER] Dhan WebSocket connected successfully');
        isConnected = true;
        isReconnecting = false;
        reconnectAttempts = 0;
        if (reconnectTimeoutId) {
          clearTimeout(reconnectTimeoutId);
          reconnectTimeoutId = null;
        }
        self.postMessage({ type: 'STATUS', payload: { isConnected: true, isReconnecting: false } });
        resubscribeAll();
        // If symbols were updated while disconnected, re-subscribe them now
        if (pendingSymbolsUpdate) {
          pendingSymbolsUpdate = false;
          resubscribeAll();
        }
        // Notify main thread so it can re-push latest symbols to cover any gap
        self.postMessage({ type: 'RESUBSCRIBED' });

        // Start ping-pong loop every 3 seconds to measure real network roundtrip latency
        lastPongTime = Date.now();
        if (pingIntervalId) clearInterval(pingIntervalId);
        pingIntervalId = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ action: 'ping', timestamp: Date.now() }));
          }
        }, 3000);

        // Pong watchdog: check connection health every 5s (only active when tab is visible to prevent background throttling false positives)
        if (pongWatchdogId) clearInterval(pongWatchdogId);
        pongWatchdogId = setInterval(() => {
          if (!isTabVisible) return;
          const threshold = 20000;
          if (lastPongTime > 0 && (Date.now() - lastPongTime) > threshold) {
            console.warn('[TICK_WORKER] No PONG received in ' + threshold + 'ms. Force-closing zombie WebSocket...');
            if (pongWatchdogId) { clearInterval(pongWatchdogId); pongWatchdogId = null; }
            if (ws) { ws.close(); }
          }
        }, 5000);
      };

      ws.onmessage = function(event) {
        const t_ws_recv = Date.now();
        processMessage(event.data, t_ws_recv);
        
        // Tick-by-tick: flush immediately after each WS message, zero delay
        if (dirtySymbols.size > 0) {
          flushDirtySymbols();
        }
      };

      ws.onerror = function(error) {
        console.error('[TICK_WORKER] WebSocket Error:', error);
        isConnected = false;
      };

      ws.onclose = function() {
        console.log('[TICK_WORKER] WebSocket disconnected');
        isConnected = false;
        if (pingIntervalId) {
          clearInterval(pingIntervalId);
          pingIntervalId = null;
        }
        if (pongWatchdogId) {
          clearInterval(pongWatchdogId);
          pongWatchdogId = null;
        }
        if (wsUrlString) {
          isReconnecting = true;
          self.postMessage({ type: 'STATUS', payload: { isConnected: false, isReconnecting: true } });
          triggerReconnect();
        } else {
          isReconnecting = false;
          self.postMessage({ type: 'STATUS', payload: { isConnected: false, isReconnecting: false } });
        }
      };
    } catch (e) {
      console.error('[TICK_WORKER] Failed to create WebSocket:', e);
      isConnected = false;
      isReconnecting = false;
      self.postMessage({ type: 'STATUS', payload: { isConnected: false, isReconnecting: false } });
    }
  }

  function triggerReconnect() {
    if (!wsUrlString) return;
    if (reconnectTimeoutId) clearTimeout(reconnectTimeoutId);

    const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 15000);
    reconnectAttempts++;
    console.log('[TICK_WORKER] Reconnecting to WebSocket in ' + delay + 'ms... (Attempt ' + reconnectAttempts + ')');

    reconnectTimeoutId = setTimeout(() => {
      if (wsUrlString) {
        initWebSocket(wsUrlString);
      }
    }, delay);
  }

  function processMessage(data, t_ws_recv) {
    try {
      if (!(data instanceof ArrayBuffer)) {
        // Handle text/JSON messages from the backend WS relay
        try {
          const strData = typeof data === 'string' ? data : new TextDecoder().decode(data);
          const parsed = JSON.parse(strData);

          // Check for PONG response
          if (parsed && parsed.type === 'PONG') {
            lastPongTime = Date.now();
            const T1 = parsed.timestamp;
            const T2 = parsed.t_recv;
            const T3 = parsed.t_send;
            const T4 = t_ws_recv;
            
            const rtt = T4 - T1;
            const srv = Math.max(0, T3 - T2);
            const net = Math.max(0, Math.round((rtt - srv) / 2));
            
            self.postMessage({
              type: 'LATENCY_PONG',
              payload: {
                rtt: rtt,
                srv: srv,
                net: net,
                t_ws_recv: T4
              }
            });
            return;
          }

          // Backend sends batched JSON arrays for high throughput
          if (Array.isArray(parsed)) {
            for (let i = 0; i < parsed.length; i++) {
              const item = parsed[i];
              if (item.action === 'feed') {
                const price = item.ltp !== undefined ? item.ltp : item.last_price;
                updatePrice(item.securityId, price, item.ohlc, {
                  t_provider: item.t_provider,
                  t_recv: item.t_recv,
                  t_process: item.t_process,
                  t_send: item.t_send,
                  t_ws_recv: t_ws_recv
                });
              } else if (item.type) {
                // Post trading events back to the main thread
                self.postMessage({ type: item.type, payload: item });
              }
            }
          } else if (parsed.action === 'feed') {
            const price = parsed.ltp !== undefined ? parsed.ltp : parsed.last_price;
            updatePrice(parsed.securityId, price, parsed.ohlc, {
              t_provider: parsed.t_provider,
              t_recv: parsed.t_recv,
              t_process: parsed.t_process,
              t_send: parsed.t_send,
              t_ws_recv: t_ws_recv
            });
          } else if (parsed.type) {
            self.postMessage({ type: parsed.type, payload: parsed });
          }
        } catch (e) {}
        return;
      }

      if (data.byteLength < 8) return;

      const view = new DataView(data);
      const responseCode = view.getUint8(0);
      const messageLength = view.getInt16(1, true);
      const exchangeSegmentCode = view.getUint8(3);
      const securityIdVal = view.getInt32(4, true);
      const securityIdStr = String(securityIdVal);

      // Dhan index collision check:
      // NSE Index security IDs (13, 25, 27, 442) belong to segment code 0 (IDX_I).
      // BSE Index security IDs (51, 69) belong to segment code 0, 3, or 7.
      const nseIndexIds = ["13", "25", "27", "442"];
      const bseIndexIds = ["51", "69"];
      if (nseIndexIds.includes(securityIdStr) && exchangeSegmentCode !== 0) {
        return;
      }
      if (bseIndexIds.includes(securityIdStr) && exchangeSegmentCode !== 0 && exchangeSegmentCode !== 3 && exchangeSegmentCode !== 7) {
        return;
      }

      let lastPrice = 0;
      let dayHigh = 0;
      let dayLow = 0;

      if (responseCode === 1) {
        if (data.byteLength >= 12) {
          lastPrice = view.getFloat32(8, true);
        }
        if (data.byteLength >= 28) {
          dayHigh = view.getFloat32(16, true);
          dayLow = view.getFloat32(20, true);
        }
      } else if (responseCode === 2) {
        if (data.byteLength >= 12) {
          lastPrice = view.getFloat32(8, true);
        }
      } else if (responseCode === 4) {
        if (data.byteLength >= 50) {
          lastPrice = view.getFloat32(8, true);
          dayLow = view.getFloat32(46, true);
          dayHigh = view.getFloat32(42, true);
        }
      } else if (responseCode === 6) {
        if (data.byteLength >= 12) {
          const prevClose = view.getFloat32(8, true);
          const allIndexIds = ["13", "25", "27", "442", "51", "69"];
          if (prevClose > 0 && !allIndexIds.includes(securityIdStr)) {
            updatePrice(securityIdStr, 0, { close: prevClose }, null);
          }
        }
      } else if (responseCode === 8) {
        if (data.byteLength >= 62) {
          lastPrice = view.getFloat32(8, true);
          dayLow = view.getFloat32(58, true);
          dayHigh = view.getFloat32(54, true);
        }
      }

      if (lastPrice > 0 || (responseCode === 6 && data.byteLength >= 12)) {
        const ohlcObj = dayHigh > 0 ? { high: dayHigh, low: dayLow } : null;
        updatePrice(securityIdStr, lastPrice, ohlcObj, null);
      }
    } catch (error) {
      console.error('[TICK_WORKER] Error parsing binary payload:', error);
    }
  }

  function updatePrice(securityId, lastPrice, ohlc, telemetry) {
    // Segment and broker collision protection for index security IDs
    const indexIdsMap = {
      "13": "NIFTY",
      "25": "BANKNIFTY",
      "27": "FINNIFTY",
      "442": "MIDCPNIFTY",
      "51": "SENSEX",
      "69": "BANKEX"
    };
    if (indexIdsMap[securityId]) {
      const found = wsSymbols.find(s => String(s.securityId) === String(securityId));
      const activeSym = found ? found.symbol : null;
      if (activeSym && String(activeSym).toUpperCase() !== indexIdsMap[securityId]) {
        return; // Reject overwriting index cache
      }
    }

    let changed = false;
    if (lastPrice && lastPrice > 0 && priceCache[securityId] !== lastPrice) {
      priceCache[securityId] = lastPrice;
      changed = true;
    }

    if (ohlc) {
      const prevOhlc = ohlcCache[securityId] || {};
      const newOhlc = { ...prevOhlc };
      let ohlcChanged = false;
      if (ohlc.high !== undefined && ohlc.high !== prevOhlc.high) {
        newOhlc.high = ohlc.high;
        ohlcChanged = true;
      }
      if (ohlc.low !== undefined && ohlc.low !== prevOhlc.low) {
        newOhlc.low = ohlc.low;
        ohlcChanged = true;
      }
      if (ohlc.close !== undefined && ohlc.close !== prevOhlc.close) {
        newOhlc.close = ohlc.close;
        ohlcChanged = true;
      }
      if (ohlc.open !== undefined && ohlc.open !== prevOhlc.open) {
        newOhlc.open = ohlc.open;
        ohlcChanged = true;
      }
      if (ohlcChanged) {
        ohlcCache[securityId] = newOhlc;
        changed = true;
      }
    }

    if (telemetry) {
      priceTelemetryCache[securityId] = telemetry;
      // Always treat new telemetry as a change — even when the price is identical,
      // the UI needs fresh t_recv/t_send timestamps to display accurate latency,
      // and the feed-alive indicator needs to know ticks are still flowing.
      changed = true;
    }

    if (changed) {
      // Mark only changed symbol as dirty
      markDirty(securityId);
    }
  }

  function updateSymbols(symbols) {
    if (!isConnected || !ws) {
      wsSymbols = symbols;
      pendingSymbolsUpdate = true;
      return;
    }

    const prevSecIdsKey = wsSymbols.map(s => String(s.securityId || '')).sort().join(',');
    const newSecIdsKey = symbols.map(s => String(s.securityId || '')).sort().join(',');

    if (prevSecIdsKey === newSecIdsKey && wsSymbols.length > 0) {
      wsSymbols = symbols;
      return;
    }

    const prevSymbolsSet = new Set(wsSymbols.map(s => String(s.securityId || '')));
    const newSymbolsSet = new Set(symbols.map(s => String(s.securityId || '')));

    // Subscribe ONLY to new symbols
    symbols.forEach(symbol => {
      const secIdStr = String(symbol.securityId || '');
      if (secIdStr && !prevSymbolsSet.has(secIdStr)) {
        sendSubscription(symbol, true);
      }
    });

    // Unsubscribe ONLY from removed symbols
    wsSymbols.forEach(symbol => {
      const secIdStr = String(symbol.securityId || '');
      if (secIdStr && !newSymbolsSet.has(secIdStr)) {
        sendSubscription(symbol, false);
      }
    });

    wsSymbols = symbols;
  }


  function resubscribeAll() {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    wsSymbols.forEach(symbol => {
      if (symbol.securityId) {
        sendSubscription(symbol, true);
      }
    });
  }

  function sendSubscription(symbol, isSubscribe) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    
    const isFNO = symbol.symbol && (
      symbol.symbol.includes(' CE') || 
      symbol.symbol.includes(' PE') || 
      symbol.symbol.includes('-CE') || 
      symbol.symbol.includes('-PE') ||
      symbol.symbol.endsWith('CE') ||
      symbol.symbol.endsWith('PE') ||
      /(?:[CP])\d+$/i.test(symbol.symbol) ||
      symbol.symbol.includes('FUT') ||
      symbol.symbol.includes('-FUT') ||
      symbol.symbol.endsWith('FUT')
    );
    
    const isIndex = symbol.symbol && (
      symbol.symbol === 'NIFTY' || 
      symbol.symbol === 'BANKNIFTY' || 
      symbol.symbol === 'FINNIFTY' || 
      symbol.symbol === 'MIDCPNIFTY' || 
      symbol.symbol === 'SENSEX' || 
      symbol.symbol === 'BANKEX' ||
      // Dhan index IDs
      symbol.securityId === '13' ||
      symbol.securityId === '25' ||
      symbol.securityId === '27' ||
      symbol.securityId === '28' ||
      symbol.securityId === '51' ||
      symbol.securityId === '52' ||
      // AngelOne index IDs
      symbol.securityId === '99926000' ||
      symbol.securityId === '99926009' ||
      symbol.securityId === '99926037' ||
      symbol.securityId === '99926074' ||
      symbol.securityId === '99919000' ||
      symbol.securityId === '99919012' ||
      // Upstox index IDs (contain INDEX)
      (symbol.securityId && symbol.securityId.includes('INDEX'))
    );
    
    let exchangeSegment = 'NSE_EQ';
    const exUpper = (symbol.exchange || 'NSE').toUpperCase();
    const resolvedExchange = exUpper === 'NFO' ? 'NSE' : (exUpper === 'BFO' ? 'BSE' : exUpper);
    if (isIndex) {
      exchangeSegment = 'IDX_I';
    } else if (resolvedExchange === 'NSE') {
      exchangeSegment = isFNO ? 'NSE_FNO' : 'NSE_EQ';
    } else if (resolvedExchange === 'BSE') {
      exchangeSegment = isFNO ? 'BSE_FNO' : 'BSE_EQ';
    } else if (resolvedExchange === 'MCX') {
      exchangeSegment = 'MCX_COMM';
    }

    const msg = {
      RequestCode: isSubscribe ? 17 : 18,
      InstrumentCount: 1,
      InstrumentList: [
        {
          ExchangeSegment: exchangeSegment,
          SecurityId: String(symbol.securityId),
          Symbol: symbol.symbol
        }
      ]
    };
    ws.send(JSON.stringify(msg));
  }

  function updatePositions(newPositions) {
    positions = newPositions;

    positionsBySecurityId = Object.create(null);

    newPositions.forEach(pos => {
      if (pos.securityId) {
        const secId = String(pos.securityId);
        if (!positionsBySecurityId[secId]) {
          positionsBySecurityId[secId] = [];
        }
        positionsBySecurityId[secId].push(pos);
      }
    });
  }

  // High-performance background calculation loop (Decoupled P&L / MTM Engine)
  let dirtySymbols = new Set();

  function updatePositionMTM(position, newPrice) {
    let buyQty = position.buyQty;
    let sellQty = position.sellQty;
    let buyAvg = position.buyAvg;
    let sellAvg = position.sellAvg;

    if (position.qty > 0 && (!buyQty || buyQty < position.qty)) {
      buyQty = position.qty;
      buyAvg = position.avgPrice;
    }
    if (position.qty < 0 && (!sellQty || sellQty < Math.abs(position.qty))) {
      sellQty = Math.abs(position.qty);
      sellAvg = position.avgPrice;
    }

    buyQty = buyQty || 0;
    sellQty = sellQty || 0;
    buyAvg = buyAvg || 0.0;
    sellAvg = sellAvg || 0.0;

    const netQty = buyQty - sellQty;
    const closedQty = Math.min(buyQty, sellQty);
    const multiplier = position.multiplier || 1;

    const realizedPnl = parseFloat(position.realizedPnl) || 0.0;

    let unrealizedPnl = 0.0;
    if (netQty !== 0) {
      if (netQty > 0 && buyAvg > 0) {
        unrealizedPnl = (newPrice - buyAvg) * netQty * multiplier;
      } else if (netQty < 0 && sellAvg > 0) {
        unrealizedPnl = (sellAvg - newPrice) * Math.abs(netQty) * multiplier;
      } else {
        unrealizedPnl = parseFloat(position.unrealizedPnl) || 0.0;
      }
    }

    const totalPnl = realizedPnl + unrealizedPnl;

    position.currentPrice = newPrice;
    position.realizedPnl = realizedPnl;
    position.unrealizedPnl = unrealizedPnl;
    position.pnl = totalPnl;
    position.dayPnl = totalPnl;
    position.currentMTM = totalPnl;
    
    position.buyQty = buyQty;
    position.sellQty = sellQty;
    position.buyAvg = buyAvg;
    position.sellAvg = sellAvg;

    return {
      ...position,
      currentPrice: newPrice,
      realizedPnl: realizedPnl,
      unrealizedPnl: unrealizedPnl,
      pnl: totalPnl,
      dayPnl: totalPnl,
      currentMTM: totalPnl,
      buyQty: buyQty,
      sellQty: sellQty,
      buyAvg: buyAvg,
      sellAvg: sellAvg
    };
  }

  function markDirty(securityId) {
    dirtySymbols.add(securityId);
  }

  function flushDirtySymbols() {
    const prices = {};
    const ohlc = {};
    const positionUpdates = [];
    const telemetry = {};

    dirtySymbols.forEach((securityId) => {
      const lastPrice = priceCache[securityId];
      const ohlcVal = ohlcCache[securityId];
      const tel = priceTelemetryCache[securityId];

      if ((lastPrice === undefined || lastPrice <= 0) && !ohlcVal && !tel) {
        return;
      }

      if (lastPrice !== undefined && lastPrice > 0) {
        prices[securityId] = lastPrice;
      }

      if (ohlcVal) {
        ohlc[securityId] = ohlcVal;
      }

      if (tel) {
        telemetry[securityId] = tel;
      }

      // Add to position P&L math if it is an active position
      const positionList = positionsBySecurityId[securityId];
      if (positionList && lastPrice !== undefined && lastPrice > 0) {
        positionList.forEach(position => {
          const update = updatePositionMTM(position, lastPrice);
          positionUpdates.push(update);
        });
      }
    });

    if (Object.keys(prices).length > 0 || Object.keys(ohlc).length > 0) {
      // Recalculate global MTM from scratch across ALL positions (never accumulate deltas)
      let freshMTM = 0;
      for (const secId in positionsBySecurityId) {
        const list = positionsBySecurityId[secId];
        list.forEach(pos => {
          freshMTM += (pos.currentMTM || 0);
        });
      }

      self.postMessage({
        type: 'TICK_BATCH',
        payload: {
          prices,
          ohlc,
          positionUpdates,
          globalMTM: freshMTM,
          telemetry
        }
      });
    }

    dirtySymbols.clear();
  }
`;

// Helper to build the worker instance
const makeWorker = () => {
  const blob = new Blob([workerCode], { type: 'application/javascript' });
  return new Worker(URL.createObjectURL(blob));
};

class TickEngine {
  constructor() {
    this.worker = null;
    this.globalListeners = new Set();
    this.symbolListeners = new Map();
    this.isConnected = false;
    this.isReconnecting = false;
    this._healthCheckInterval = null;
    this._lastTickTime = 0;

    if (typeof document !== 'undefined') {
      const handleVisibilityOrFocus = () => {
        const isVisible = document.visibilityState === 'visible';
        this.setVisibility(isVisible);
        // Auto-recover: if the tab is visible but the worker has died, restart it
        if (isVisible && !this.worker && this._lastStartArgs) {
          console.warn('[TICK_ENGINE] Worker is dead on tab focus. Auto-restarting...');
          const { accessToken, clientId, symbols, jwtToken, brokerId, wsUrl } = this._lastStartArgs;
          this.start(accessToken, clientId, symbols, jwtToken, brokerId, wsUrl);
        }
        // If tab becomes visible and worker is alive, re-push symbols to ensure subscriptions are fresh
        if (isVisible && this.worker && this._lastSymbols) {
          this.setSymbols(this._lastSymbols);
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityOrFocus);
      window.addEventListener('focus', handleVisibilityOrFocus);
      window.addEventListener('pageshow', handleVisibilityOrFocus);
    }
  }

  start(accessToken, clientId, symbols, jwtToken, brokerId, wsUrl) {
    if (!this.worker) {
      this.worker = makeWorker();
      
      this.worker.onmessage = (event) => {
        const { type, payload } = event.data;
        
        if (type === 'STATUS') {
          this.isConnected = payload.isConnected;
          this.isReconnecting = payload.isReconnecting || false;
          this.broadcast({ type: 'STATUS', isConnected: this.isConnected, isReconnecting: this.isReconnecting });
        } else if (type === 'LATENCY_PONG') {
          this.broadcast({ type: 'LATENCY_PONG', latency: payload });
        } else if (type === 'TICK_BATCH') {
          // Track last tick time for health check heartbeat
          this._lastTickTime = Date.now();
          // 1. Broadcast the general TICK_BATCH event to global listeners (ChartWidget, TradingTerminalPage)
          this.broadcast({
            type: 'TICK_BATCH',
            prices: payload.prices,
            ohlc: payload.ohlc,
            positions: payload.positionUpdates,
            telemetry: payload.telemetry
          });

          // 2. Broadcast specific position updates to key-based position subscribers (Positions.jsx)
          if (payload.positionUpdates && payload.positionUpdates.length > 0) {
            this.broadcastPositionUpdates(payload.positionUpdates);
          }
        } else if (type === 'ORDER_UPDATE') {
          this.broadcast({ type: 'ORDER_UPDATE', orders: payload.orders });
        } else if (type === 'POSITION_UPDATE') {
          this.broadcast({ type: 'POSITION_UPDATE', positions: payload.positions });
        } else if (type === 'FUNDS_UPDATE') {
          this.broadcast({ type: 'FUNDS_UPDATE', funds: payload.funds });
        } else if (type === 'HOLDINGS_UPDATE') {
          this.broadcast({ type: 'HOLDINGS_UPDATE', holdings: payload.holdings });
        } else if (type === 'RESUBSCRIBED') {
          // Worker reconnected — re-push the latest symbols to cover any
          // subscription gap that occurred during the reconnect window
          console.log('[TICK_ENGINE] Worker reconnected. Re-pushing latest symbols...');
          if (this._lastSymbols && this._lastSymbols.length > 0) {
            this.setSymbols(this._lastSymbols);
          }
        } else if (type === 'SESSION_EXPIRED') {
          this.broadcast({ type: 'SESSION_EXPIRED', payload });
        }
      };

      this.worker.onerror = (error) => {
        console.error('[TICK_ENGINE] Web Worker crashed:', error);
        // Null out the worker so the next start() call recreates it
        this.worker = null;
        this.isConnected = false;
        this.broadcast({ type: 'STATUS', isConnected: false, isReconnecting: true });
        // Auto-restart after 2s delay instead of waiting for tab refocus
        if (this._lastStartArgs) {
          setTimeout(() => {
            if (!this.worker && this._lastStartArgs) {
              console.warn('[TICK_ENGINE] Auto-restarting worker after crash...');
              const { accessToken, clientId, symbols, jwtToken, brokerId, wsUrl } = this._lastStartArgs;
              this.start(accessToken, clientId, symbols, jwtToken, brokerId, wsUrl);
            }
          }, 2000);
        }
      };
    }

    this._lastStartArgs = { accessToken, clientId, symbols, jwtToken, brokerId, wsUrl };

    this.worker.postMessage({
      type: 'INIT',
      payload: { accessToken, clientId, jwtToken, brokerId, wsUrl }
    });

    const isVisible = typeof document !== 'undefined' ? document.visibilityState === 'visible' : true;
    this.setVisibility(isVisible);

    if (symbols && symbols.length > 0) {
      this.setSymbols(symbols);
    }

    // Start heartbeat health check (every 15s) to detect stale feeds or dead workers
    this._startHealthCheck();
  }

  _startHealthCheck() {
    if (this._healthCheckInterval) clearInterval(this._healthCheckInterval);
    this._healthCheckInterval = setInterval(() => {
      // If worker is null (crashed), attempt restart
      if (!this.worker && this._lastStartArgs) {
        console.warn('[TICK_ENGINE] Health check: Worker is dead. Auto-restarting...');
        const { accessToken, clientId, symbols, jwtToken, brokerId, wsUrl } = this._lastStartArgs;
        this.start(accessToken, clientId, symbols, jwtToken, brokerId, wsUrl);
        return;
      }
      // If no ticks received for 30s, force reconnect (runs even if tab is in the background/unused)
      if (this._lastTickTime > 0 && (Date.now() - this._lastTickTime) > 30000) {
        console.warn('[TICK_ENGINE] Health check: No ticks for 30s. Forcing reconnect...');
        this._lastTickTime = Date.now(); // Reset to prevent rapid reconnect loops
        if (this.worker) {
          this.worker.postMessage({ type: 'DISCONNECT' });
          this.worker.terminate();
          this.worker = null;
        }
        if (this._lastStartArgs) {
          const { accessToken, clientId, symbols, jwtToken, brokerId, wsUrl } = this._lastStartArgs;
          this.start(accessToken, clientId, symbols, jwtToken, brokerId, wsUrl);
        }
      }
    }, 15000);
  }

  setVisibility(isVisible) {
    if (this.worker) {
      this.worker.postMessage({
        type: 'SET_VISIBILITY',
        payload: { isVisible }
      });
    }
  }

  setSymbols(symbols) {
    this._lastSymbols = symbols; // Track for tab recovery
    if (this.worker) {
      this.worker.postMessage({
        type: 'SET_SYMBOLS',
        payload: { symbols }
      });
    }
  }

  setPositions(positions) {
    if (this.worker) {
      this.worker.postMessage({
        type: 'SET_POSITIONS',
        payload: { positions }
      });
    }
  }

  setMainIndexSecId(secId) {
    if (this.worker) {
      this.worker.postMessage({
        type: 'SET_MAIN_INDEX_SEC_ID',
        payload: { secId }
      });
    }
  }

  subscribe(arg1, arg2) {
    // If first argument is a function, treat it as a global listener (e.g. subscribe(callback))
    if (typeof arg1 === 'function') {
      const callback = arg1;
      this.globalListeners.add(callback);
      return () => {
        this.globalListeners.delete(callback);
      };
    } else {
      // Otherwise, it's a key-based listener (e.g. subscribe(symbol, callback))
      const symbol = String(arg1);
      const callback = arg2;
      if (!this.symbolListeners.has(symbol)) {
        this.symbolListeners.set(symbol, new Set());
      }
      this.symbolListeners.get(symbol).add(callback);
      return () => {
        this.unsubscribe(symbol, callback);
      };
    }
  }

  unsubscribe(symbol, callback) {
    const symStr = String(symbol);
    const listeners = this.symbolListeners.get(symStr);
    if (!listeners) return;
    listeners.delete(callback);
    if (listeners.size === 0) {
      this.symbolListeners.delete(symStr);
    }
  }

  broadcast(msg) {
    this.globalListeners.forEach(listener => {
      try {
        listener(msg);
      } catch (e) {
        console.error('[TICK_ENGINE] Global Subscriber Error:', e);
      }
    });
  }

  broadcastPositionUpdates(updates) {
    updates.forEach(update => {
      const symStr = String(update.securityId);
      const listeners = this.symbolListeners.get(symStr);
      if (!listeners) return;
      listeners.forEach(listener => {
        try {
          listener(update);
        } catch (e) {
          console.error('[TICK_ENGINE] Specific Subscriber Error:', e);
        }
      });
    });
  }

  disconnect() {
    if (this._healthCheckInterval) {
      clearInterval(this._healthCheckInterval);
      this._healthCheckInterval = null;
    }
    if (this.worker) {
      this.worker.postMessage({ type: 'DISCONNECT' });
      // NOTE: Do NOT terminate the worker here. The worker should survive
      // disconnect/reconnect cycles triggered by React effect cleanups.
      // Terminating the worker caused ticks to freeze because the new
      // worker created by start() would lose the onmessage handler
      // registration timing with the subscription effect.
    }
    this.isConnected = false;
    // NOTE: Do NOT clear listeners here. Components (ChartWidget,
    // useTerminalWebSockets, etc.) subscribe once and expect to survive
    // disconnect/reconnect cycles. Clearing listeners here was the primary
    // cause of LTP/chart data freezing after WebSocket reconnections.
  }

  /** Full teardown — terminates worker and clears all listeners. Use only on page unmount. */
  destroy() {
    if (this._healthCheckInterval) {
      clearInterval(this._healthCheckInterval);
      this._healthCheckInterval = null;
    }
    if (this.worker) {
      this.worker.postMessage({ type: 'DISCONNECT' });
      this.worker.terminate();
      this.worker = null;
    }
    this.isConnected = false;
    this.symbolListeners.clear();
    this.globalListeners.clear();
  }
}

// Singleton instance to share connection across all React components
export const tickEngineInstance = new TickEngine();
export default tickEngineInstance;
