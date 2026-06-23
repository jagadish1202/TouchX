import { useEffect, useState, useRef } from 'react';

/**
 * Custom hook for Dhan WebSocket market feed connection
 * @param {string} accessToken - Dhan access token
 * @param {string} clientId - Dhan client ID
 * @param {Array} symbols - Array of {symbol: string, exchange: string} objects
 * @param {function} onMessage - Callback function to handle incoming market data
 * @returns {{isConnected: boolean, sendMessage: function}} - Connection status and send function
 */
export const useDhanWebSocket = (accessToken, clientId, symbols, onMessage) => {
  const wsRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const maxReconnectAttempts = 5;

  const onMessageRef = useRef(onMessage);
  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  const symbolsStr = JSON.stringify(symbols || []);
  const subscribedRef = useRef(new Set());

  // Reset subscriptions when disconnected to force resubscribe on reconnection
  useEffect(() => {
    if (!isConnected) {
      subscribedRef.current.clear();
    }
  }, [isConnected]);

  useEffect(() => {
    const jwtToken = localStorage.getItem('touchx_access_token');
    const brokerId = localStorage.getItem('touchx_selected_broker_id');

    if (!jwtToken || !brokerId) {
      setIsConnected(false);
      return;
    }

    const isSecure = window.location.protocol === 'https:';
    const wsHost = import.meta.env.VITE_WS_URL || (
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'localhost:8000'
        : window.location.host
    );
    const wsHostClean = wsHost.replace(/^wss?:\/\//, '');
    const wsUrl = `${isSecure ? 'wss' : 'ws'}://${wsHostClean}/api/v1/trading/ws?token=${encodeURIComponent(jwtToken)}&broker_id=${encodeURIComponent(brokerId)}`;
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('Dhan WebSocket connected successfully');
      setIsConnected(true);
      setReconnectAttempts(0); // Reset reconnect counter on successful connection
    };

    ws.onmessage = (event) => {
      try {
        if (!(event.data instanceof ArrayBuffer)) {
          // Fallback if server sends string data
          try {
            const strData = typeof event.data === 'string' ? event.data : new TextDecoder().decode(event.data);
            const data = JSON.parse(strData);
            if (data.action === 'feed') {
              onMessageRef.current && onMessageRef.current(data);
            }
          } catch (e) {
            console.log('Dhan WebSocket received text:', event.data);
          }
          return;
        }

        const buffer = event.data;
        if (buffer.byteLength < 8) return;

        const view = new DataView(buffer);

        // Response Header parsing (8 bytes)
        const responseCode = view.getUint8(0);
        const messageLength = view.getInt16(1, true);
        const exchangeSegmentCode = view.getUint8(3);
        const securityIdVal = view.getInt32(4, true);
        const securityIdStr = String(securityIdVal);

        let lastPrice = 0;
        let dayHigh = 0;
        let dayLow = 0;

        if (responseCode === 2) {
          // Ticker Packet
          if (buffer.byteLength >= 12) {
            lastPrice = view.getFloat32(8, true);
          }
        } else if (responseCode === 4) {
          // Quote Packet
          if (buffer.byteLength >= 50) {
            lastPrice = view.getFloat32(8, true);
            dayHigh = view.getFloat32(42, true);
            dayLow = view.getFloat32(46, true);
          }
        } else if (responseCode === 8) {
          // Full Packet
          if (buffer.byteLength >= 62) {
            lastPrice = view.getFloat32(8, true);
            dayHigh = view.getFloat32(54, true);
            dayLow = view.getFloat32(58, true);
          }
        }

        if (lastPrice > 0) {
          const feedPacket = {
            action: 'feed',
            securityId: securityIdStr,
            last_price: lastPrice,
            ohlc: dayHigh > 0 && dayLow > 0 ? {
              high: dayHigh,
              low: dayLow
            } : undefined
          };
          onMessageRef.current && onMessageRef.current(feedPacket);
        }
      } catch (error) {
        console.error('Error parsing Dhan binary message:', error);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setIsConnected(false);
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected');
      setIsConnected(false);

      // Attempt reconnect with exponential backoff
      if (reconnectAttempts < maxReconnectAttempts) {
        const delay = Math.min(1000 * 2 ** reconnectAttempts, 30000); // Max 30 seconds
        setTimeout(() => {
          if (accessToken && accessToken.length >= 10) {
            setReconnectAttempts(prev => prev + 1);
          }
        }, delay);
      }
    };

    // Cleanup function
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [accessToken, clientId, reconnectAttempts]);

  // Subscription effect
  useEffect(() => {
    if (!isConnected || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }

    const currentSymbols = JSON.parse(symbolsStr);
    const newSubscribed = new Set();

    currentSymbols.forEach(symbol => {
      const secId = symbol.securityId || getSecurityIdForSymbol(symbol.symbol, symbol.exchange);
      const subKey = `${symbol.exchange}:${secId}`;
      newSubscribed.add(subKey);

      if (!subscribedRef.current.has(subKey)) {
        const isFNO = symbol.symbol && (
          symbol.symbol.includes(' CE') || 
          symbol.symbol.includes(' PE') || 
          symbol.symbol.includes('-CE') || 
          symbol.symbol.includes('-PE') ||
          symbol.symbol.endsWith('CE') ||
          symbol.symbol.endsWith('PE') ||
          symbol.symbol.includes('FUT') ||
          symbol.symbol.includes('-FUT') ||
          symbol.symbol.endsWith('FUT')
        );
        let exchangeSegment = 'NSE_EQ';
        const exUpper = (symbol.exchange || 'NSE').toUpperCase();
        const resolvedExchange = exUpper === 'NFO' ? 'NSE' : (exUpper === 'BFO' ? 'BSE' : exUpper);

        if (resolvedExchange === 'NSE') {
          exchangeSegment = isFNO ? 'NSE_FNO' : 'NSE_EQ';
        } else if (resolvedExchange === 'BSE') {
          exchangeSegment = isFNO ? 'BSE_FNO' : 'BSE_EQ';
        } else if (resolvedExchange === 'MCX') {
          exchangeSegment = 'MCX_COMM';
        } else if (resolvedExchange === 'CURRENCY' || resolvedExchange === 'CDS') {
          exchangeSegment = 'CD_FNO';
        }

        const subscribeMsg = {
          RequestCode: 17, // Quote Mode
          InstrumentCount: 1,
          InstrumentList: [
            {
              ExchangeSegment: exchangeSegment,
              SecurityId: secId,
              Symbol: symbol.symbol
            }
          ]
        };
        wsRef.current.send(JSON.stringify(subscribeMsg));
        subscribedRef.current.add(subKey);
        console.log(`Subscribed to WebSocket symbol: ${subKey} (${exchangeSegment})`);
      }
    });

    // Unsubscribe from symbols that are no longer active
    subscribedRef.current.forEach(subKey => {
      if (!newSubscribed.has(subKey)) {
        const [exchange, secId] = subKey.split(':');
        
        const origSymbol = currentSymbols.find(s => String(s.securityId) === String(secId));
        const isFNO = origSymbol ? (
          origSymbol.symbol && (
            origSymbol.symbol.includes(' CE') || 
            origSymbol.symbol.includes(' PE') || 
            origSymbol.symbol.includes('-CE') || 
            origSymbol.symbol.includes('-PE') ||
            origSymbol.symbol.endsWith('CE') ||
            origSymbol.symbol.endsWith('PE') ||
            origSymbol.symbol.includes('FUT') ||
            origSymbol.symbol.includes('-FUT') ||
            origSymbol.symbol.endsWith('FUT')
          )
        ) : false;
        
        let exchangeSegment = 'NSE_EQ';
        const exUpper = (exchange || 'NSE').toUpperCase();
        if (exUpper === 'NSE') {
          exchangeSegment = isFNO ? 'NSE_FNO' : 'NSE_EQ';
        } else if (exUpper === 'BSE') {
          exchangeSegment = isFNO ? 'BSE_FNO' : 'BSE_EQ';
        } else if (exUpper === 'MCX') {
          exchangeSegment = 'MCX_COMM';
        } else if (exUpper === 'CURRENCY' || exUpper === 'CDS') {
          exchangeSegment = 'CD_FNO';
        }

        const unsubscribeMsg = {
          RequestCode: 18, // Unsubscribe Quote Mode
          InstrumentCount: 1,
          InstrumentList: [
            {
              ExchangeSegment: exchangeSegment,
              SecurityId: secId,
              Symbol: origSymbol?.symbol
            }
          ]
        };
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify(unsubscribeMsg));
          console.log(`Unsubscribed from WebSocket symbol: ${subKey} (${exchangeSegment})`);
        }
      }
    });

    subscribedRef.current = newSubscribed;
  }, [isConnected, symbolsStr]);

  // Function to send raw messages (for manual unsubscribe etc.)
  const sendMessage = (message) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
      return true;
    }
    return false;
  };

  return { isConnected, sendMessage };
};

/**
 * Helper function to get security ID for a symbol
 * In production, this would likely come from a cached instrument lookup
 * For now, we'll use a simple mapping for common indices
 */
const getSecurityIdForSymbol = (symbol, exchange) => {
  const symbolUpper = symbol.toUpperCase().replace(/\s+/g, '');

  // Common index mappings
  const securityIdMap = {
    'NIFTY': '13',
    'BANKNIFTY': '25',
    'FINNIFTY': '27',
    'MIDCPNIFTY': '28',
    'SENSEX': '51',
    'BANKEX': '52',
    'CRUDEOIL': '444',
    'GOLD': '445'
  };

  if (securityIdMap[symbolUpper]) {
    return securityIdMap[symbolUpper];
  }

  // For equities, we would normally look up from instruments cache
  // Returning a default for now - in real implementation this should come from DhanInstrumentManager
  return '13'; // Default to NIFTY as placeholder
};

export default useDhanWebSocket;