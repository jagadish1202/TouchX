/**
 * TickEngine.js
 * A centralized, multi-threaded high-performance tick processor for TouchX.
 * Decouples Dhan WebSocket binary processing and position P&L calculations from the React UI thread.
 */

// Define the inline worker code as a string
const workerCode = `
  let ws = null;
  let priceCache = {}; // securityId -> lastPrice
  let positions = [];
  let positionsBySecurityId = Object.create(null);
  let wsSymbols = [];
  let mainIndexSecId = "13"; // Default NIFTY
  let isConnected = false;

  // Configuration for throttling
  let isDirty = false;

  self.onmessage = function(event) {
    const { type, payload } = event.data;

    switch (type) {
      case 'INIT':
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
      case 'DISCONNECT':
        if (ws) {
          ws.close();
          ws = null;
        }
        isConnected = false;
        break;
    }
  };

  function initWebSocket(wsUrl) {
    if (ws) {
      ws.close();
    }

    if (!wsUrl) {
      isConnected = false;
      self.postMessage({ type: 'STATUS', payload: { isConnected: false } });
      return;
    }
    
    try {
      ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer';

      ws.onopen = function() {
        console.log('[TICK_WORKER] Dhan WebSocket connected successfully');
        isConnected = true;
        self.postMessage({ type: 'STATUS', payload: { isConnected: true } });
        resubscribeAll();
      };

      ws.onmessage = function(event) {
        processMessage(event.data);
      };

      ws.onerror = function(error) {
        console.error('[TICK_WORKER] WebSocket Error:', error);
        isConnected = false;
        self.postMessage({ type: 'STATUS', payload: { isConnected: false } });
      };

      ws.onclose = function() {
        console.log('[TICK_WORKER] WebSocket disconnected');
        isConnected = false;
        self.postMessage({ type: 'STATUS', payload: { isConnected: false } });
      };
    } catch (e) {
      console.error('[TICK_WORKER] Failed to create WebSocket:', e);
    }
  }

  function processMessage(data) {
    try {
      if (!(data instanceof ArrayBuffer)) {
        // Fallback for text messages
        try {
          const strData = typeof data === 'string' ? data : new TextDecoder().decode(data);
          const parsed = JSON.parse(strData);
          if (parsed.action === 'feed') {
            updatePrice(parsed.securityId, parsed.last_price, parsed.ohlc);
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

      let lastPrice = 0;
      let dayHigh = 0;
      let dayLow = 0;

      if (responseCode === 2) {
        if (data.byteLength >= 12) {
          lastPrice = view.getFloat32(8, true);
        }
      } else if (responseCode === 4) {
        if (data.byteLength >= 50) {
          lastPrice = view.getFloat32(8, true);
          dayHigh = view.getFloat32(42, true);
          dayLow = view.getFloat32(46, true);
        }
      } else if (responseCode === 8) {
        if (data.byteLength >= 62) {
          lastPrice = view.getFloat32(8, true);
          dayHigh = view.getFloat32(54, true);
          dayLow = view.getFloat32(58, true);
        }
      }

      if (lastPrice > 0) {
        updatePrice(securityIdStr, lastPrice, dayHigh > 0 ? { high: dayHigh, low: dayLow } : null);
      }
    } catch (error) {
      console.error('[TICK_WORKER] Error parsing binary payload:', error);
    }
  }

  function updatePrice(securityId, lastPrice, ohlc) {
  // Skip unchanged prices
  if (priceCache[securityId] === lastPrice) {
    return;
  }

  priceCache[securityId] = lastPrice;

  // Mark only changed symbol as dirty
  markDirty(securityId);
}

  function updateSymbols(symbols) {
    if (!isConnected || !ws) {
      wsSymbols = symbols;
      return;
    }

    const prevSymbolsSet = new Set(wsSymbols.map(s => s.securityId));
    const newSymbolsSet = new Set(symbols.map(s => s.securityId));

    // Subscribe to new symbols
    symbols.forEach(symbol => {
      if (symbol.securityId && !prevSymbolsSet.has(symbol.securityId)) {
        sendSubscription(symbol, true);
      }
    });

    // Unsubscribe from removed symbols
    wsSymbols.forEach(symbol => {
      if (symbol.securityId && !newSymbolsSet.has(symbol.securityId)) {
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
    
    const isOption = symbol.symbol && (
      symbol.symbol.includes(' CE') || 
      symbol.symbol.includes(' PE') || 
      symbol.symbol.includes('-CE') || 
      symbol.symbol.includes('-PE') ||
      symbol.symbol.endsWith('CE') ||
      symbol.symbol.endsWith('PE')
    );
    
    const isIndex = symbol.symbol && (
      symbol.symbol === 'NIFTY' || 
      symbol.symbol === 'BANKNIFTY' || 
      symbol.symbol === 'FINNIFTY' || 
      symbol.symbol === 'MIDCPNIFTY' || 
      symbol.symbol === 'SENSEX' || 
      symbol.symbol === 'BANKEX' ||
      symbol.securityId === '13' ||
      symbol.securityId === '25' ||
      symbol.securityId === '27' ||
      symbol.securityId === '28' ||
      symbol.securityId === '51' ||
      symbol.securityId === '52'
    );
    
    let exchangeSegment = 'NSE_EQ';
    const exUpper = (symbol.exchange || 'NSE').toUpperCase();
    if (isIndex) {
      exchangeSegment = 'IDX_I';
    } else if (exUpper === 'NSE') {
      exchangeSegment = isOption ? 'NSE_FNO' : 'NSE_EQ';
    } else if (exUpper === 'BSE') {
      exchangeSegment = isOption ? 'BSE_FNO' : 'BSE_EQ';
    } else if (exUpper === 'MCX') {
      exchangeSegment = 'MCX_COMM';
    }

    const msg = {
      RequestCode: isSubscribe ? 17 : 18,
      InstrumentCount: 1,
      InstrumentList: [
        {
          ExchangeSegment: exchangeSegment,
          SecurityId: symbol.securityId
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
      positionsBySecurityId[pos.securityId] = pos;
    }
  });
}

  // High-performance background calculation loop (Decoupled P&L / MTM Engine)
  let dirtySymbols = new Set();
  let animationScheduled = false;

  function updatePositionMTM(position, newPrice) {
    const buyQty = position.buyQty !== undefined
      ? position.buyQty
      : (position.type === 'BUY' ? position.qty : 0);

    const sellQty = position.sellQty !== undefined
      ? position.sellQty
      : (position.type === 'SELL' ? position.qty : 0);

    const buyAvg = position.buyAvg !== undefined
      ? position.buyAvg
      : (position.type === 'BUY' ? position.avgPrice : 0);

    const sellAvg = position.sellAvg !== undefined
      ? position.sellAvg
      : (position.type === 'SELL' ? position.avgPrice : 0);

    const netQty = buyQty - sellQty;
    const closedQty = Math.min(buyQty, sellQty);
    const multiplier = position.multiplier || 1;

    let realizedPnl = 0;

    if (closedQty > 0 && buyAvg > 0 && sellAvg > 0) {
      realizedPnl =
        (sellAvg - buyAvg) *
        closedQty *
        multiplier;
    }

    let unrealizedPnl = 0;

    if (netQty > 0) {
      unrealizedPnl =
        (newPrice - buyAvg) *
        netQty *
        multiplier;
    } else if (netQty < 0) {
      unrealizedPnl =
        (sellAvg - newPrice) *
        Math.abs(netQty) *
        multiplier;
    }

    const totalPnl = realizedPnl + unrealizedPnl;

    position.currentPrice = newPrice;
    position.realizedPnl = realizedPnl;
    position.unrealizedPnl = unrealizedPnl;
    position.pnl = totalPnl;
    position.dayPnl = totalPnl;
    position.currentMTM = totalPnl;

    return {
      ...position,
      currentPrice: newPrice,
      realizedPnl: realizedPnl,
      unrealizedPnl: unrealizedPnl,
      pnl: totalPnl,
      dayPnl: totalPnl,
      currentMTM: totalPnl
    };
  }

  function markDirty(securityId) {
    dirtySymbols.add(securityId);

    if (!animationScheduled) {
      animationScheduled = true;

      setTimeout(() => {
        flushDirtySymbols();
        animationScheduled = false;
      }, 16);
    }
  }

  function flushDirtySymbols() {
    const prices = {};
    const positionUpdates = [];

    dirtySymbols.forEach((securityId) => {
      const lastPrice = priceCache[securityId];
      if (lastPrice === undefined || lastPrice <= 0) {
        return;
      }

      // Add to general prices map for watched indices/strikes/positions
      prices[securityId] = lastPrice;

      // Add to position P&L math if it is an active position
      const position = positionsBySecurityId[securityId];
      if (position) {
        const update = updatePositionMTM(position, lastPrice);
        positionUpdates.push(update);
      }
    });

    if (Object.keys(prices).length > 0) {
      // Recalculate global MTM from scratch across ALL positions (never accumulate deltas)
      let freshMTM = 0;
      for (const secId in positionsBySecurityId) {
        const pos = positionsBySecurityId[secId];
        freshMTM += (pos.currentMTM || 0);
      }

      self.postMessage({
        type: 'TICK_BATCH',
        payload: {
          prices,
          positionUpdates,
          globalMTM: freshMTM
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
  }

  start(accessToken, clientId, symbols, jwtToken, brokerId, wsUrl) {
    if (!this.worker) {
      this.worker = makeWorker();
      
      this.worker.onmessage = (event) => {
        const { type, payload } = event.data;
        
        if (type === 'STATUS') {
          this.isConnected = payload.isConnected;
          this.broadcast({ type: 'STATUS', isConnected: this.isConnected });
        } else if (type === 'TICK_BATCH') {
          // 1. Broadcast the general TICK_BATCH event to global listeners (ChartWidget, TradingTerminalPage)
          this.broadcast({
            type: 'TICK_BATCH',
            prices: payload.prices,
            positions: payload.positionUpdates
          });

          // 2. Broadcast specific position updates to key-based position subscribers (Positions.jsx)
          if (payload.positionUpdates && payload.positionUpdates.length > 0) {
            this.broadcastPositionUpdates(payload.positionUpdates);
          }
        }
      };
    }

    this.worker.postMessage({
      type: 'INIT',
      payload: { accessToken, clientId, jwtToken, brokerId, wsUrl }
    });

    if (symbols && symbols.length > 0) {
      this.setSymbols(symbols);
    }
  }

  setSymbols(symbols) {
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
