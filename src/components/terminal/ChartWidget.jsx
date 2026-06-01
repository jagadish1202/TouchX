import React, { useState, useEffect, useRef } from 'react';
import OptionChain from './OptionChain';
import CloseAll from './CloseAll';
import CancelAll from './CancelAll';
import { api } from '../../utils/api';
import { isIndianMarketOpen, getClosingTimeValues } from '../../utils/market';
import tickEngineInstance from '../../services/TickEngine';

export default function ChartWidget({
  symbol = 'SENSEX',
  globalMTM = 0.00,
  positions = [],
  onCloseAllPositions = () => { },
  onCancelAllOrders = () => { },
  activeBroker = null,
  onLtpUpdate = null,
  onPositionPriceUpdate = null,
  expiry = null,
  expiries = [],
  wsAdditionalSymbols = []
}) {
  const [ltp, setLtp] = useState(0);
  const [low, setLow] = useState(0);
  const [high, setHigh] = useState(0);
  const [tvLoaded, setTvLoaded] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerId = 'chartContainer';
  const fullscreenContainerId = 'fullscreenChartContainer';
  const canvasRef = useRef(null);

  // Candlestick history queue for fallback simulator
  const [candles, setCandles] = useState([
    { open: 74200, high: 74500, low: 74100, close: 74400 },
    { open: 74400, high: 74900, low: 74300, close: 74750 },
    { open: 74750, high: 74800, low: 74500, close: 74600 },
    { open: 74600, high: 75100, low: 74550, close: 74980 },
    { open: 74980, high: 75250, low: 74850, close: 75081.78 }
  ]);

  const isDhanActive = activeBroker &&
    activeBroker.brokerName?.toLowerCase() === 'dhan' &&
    activeBroker.status === 'active';

  // Memoize WebSocket symbol info to avoid redundant subscriptions
  const wsSymbols = React.useMemo(() => {
    if (!activeBroker) return [];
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

    // Subscribe to all open positions with a valid securityId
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

    // Subscribe to additional selected strikes
    if (wsAdditionalSymbols && wsAdditionalSymbols.length > 0) {
      wsAdditionalSymbols.forEach(item => {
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
  }, [symbol, activeBroker, positions, wsAdditionalSymbols]);

  // Callback to handle incoming WebSocket ticks
  const handleWsMessage = React.useCallback((data) => {
    if (!isIndianMarketOpen()) return;
    if (data && data.last_price !== undefined) {
      const lastPrice = parseFloat(data.last_price);
      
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
      const mainIndexSecId = securityIdMap[symbolUpper] || '13';

      const secIdReceived = data.securityId || data.SecurityId || data.security_id;

      if (!secIdReceived || String(secIdReceived) === String(mainIndexSecId)) {
        setLtp(lastPrice);

        let calculatedHigh = lastPrice * 1.005;
        let calculatedLow = lastPrice * 0.995;
        if (data.ohlc && data.ohlc.high !== undefined && data.ohlc.low !== undefined) {
          calculatedHigh = parseFloat(data.ohlc.high);
          calculatedLow = parseFloat(data.ohlc.low);
          setHigh(calculatedHigh);
          setLow(calculatedLow);
        } else {
          setHigh(calculatedHigh);
          setLow(calculatedLow);
        }

        if (onLtpUpdate) onLtpUpdate(lastPrice, calculatedHigh, calculatedLow);
      } else {
        // Route this tick to the position price callback
        if (onPositionPriceUpdate) {
          onPositionPriceUpdate(String(secIdReceived), lastPrice);
        }
      }
    }
  }, [symbol, onLtpUpdate, onPositionPriceUpdate]);

  // Subscribe to central TickEngine status and price streams
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const unsubscribe = tickEngineInstance.subscribe((msg) => {
      if (msg.type === 'STATUS') {
        setIsConnected(msg.isConnected);
      } else if (msg.type === 'TICK_BATCH') {
        if (!isIndianMarketOpen()) return;
        const { prices } = msg;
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
        const indexSecId = securityIdMap[symbolUpper] || '13';
        
        if (prices[indexSecId]) {
          const lastPrice = prices[indexSecId];
          setLtp(lastPrice);
          setHigh(prev => (prev <= 0 || lastPrice > prev) ? lastPrice : prev);
          setLow(prev => (prev <= 0 || lastPrice < prev) ? lastPrice : prev);
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [symbol]);

  // Fetch real-time market data for the index with fallback polling
  useEffect(() => {
    if (!isDhanActive) {
      setLtp(0);
      setHigh(0);
      setLow(0);
      if (onLtpUpdate) onLtpUpdate(0, 0, 0);
      return;
    }

    console.log('CHARTWIDGET: Starting market data fetch for symbol:', symbol, 'broker:', activeBroker?.id);

    const wsSymbol = symbol === 'SENSEX' ? 'SENSEX' : symbol;
    const exchangeSegment = symbol === 'SENSEX' ? 'BSE' : 'NSE';

    // Fetch initial data via REST API for immediate display
    const fetchInitialData = async () => {
      try {
        const response = await api.get(`/api/v1/brokers/${activeBroker.id}/market-quote/${exchangeSegment}/${wsSymbol}`);
        if (response.success && response.last_price) {
          const lastPrice = parseFloat(response.last_price);
          setLtp(lastPrice);
          
          let calculatedHigh = lastPrice * 1.005;
          let calculatedLow = lastPrice * 0.995;
          if (response.ohlc && response.ohlc.high !== undefined && response.ohlc.low !== undefined) {
            calculatedHigh = parseFloat(response.ohlc.high);
            calculatedLow = parseFloat(response.ohlc.low);
            setHigh(calculatedHigh);
            setLow(calculatedLow);
          } else {
            const change = parseFloat(response.change || 0);
            const changeAmt = Math.abs(change);
            calculatedHigh = changeAmt > 0 ? (lastPrice + changeAmt * 2) : (lastPrice * 1.005);
            calculatedLow = changeAmt > 0 ? (lastPrice - changeAmt * 2) : (lastPrice * 0.995);
            setHigh(calculatedHigh);
            setLow(calculatedLow);
          }
          
          if (onLtpUpdate) onLtpUpdate(lastPrice, calculatedHigh, calculatedLow);
        }
      } catch (err) {
        console.error('Error fetching initial index ltp:', err);
        setLtp(0);
        setHigh(0);
        setLow(0);
        if (onLtpUpdate) onLtpUpdate(0, 0, 0);
      }
    };

    fetchInitialData();

    // Fallback polling loop (only updates if WebSocket is not connected)
    let interval = null;
    const startPolling = () => {
      const fetchIndexLtp = async () => {
        // Skip polling if WebSocket is successfully feeding live data and market is open
        if (isConnected && isIndianMarketOpen()) return;

        try {
          const response = await api.get(`/api/v1/brokers/${activeBroker.id}/market-quote/${exchangeSegment}/${wsSymbol}`);
          if (response.success && response.last_price) {
            const lastPrice = parseFloat(response.last_price);
            setLtp(lastPrice);
            
            let calculatedHigh = lastPrice * 1.005;
            let calculatedLow = lastPrice * 0.995;
            if (response.ohlc && response.ohlc.high !== undefined && response.ohlc.low !== undefined) {
              calculatedHigh = parseFloat(response.ohlc.high);
              calculatedLow = parseFloat(response.ohlc.low);
              setHigh(calculatedHigh);
              setLow(calculatedLow);
            } else {
              const change = parseFloat(response.change || 0);
              const changeAmt = Math.abs(change);
              calculatedHigh = changeAmt > 0 ? (lastPrice + changeAmt * 2) : (lastPrice * 1.005);
              calculatedLow = changeAmt > 0 ? (lastPrice - changeAmt * 2) : (lastPrice * 0.995);
              setHigh(calculatedHigh);
              setLow(calculatedLow);
            }
            
            if (onLtpUpdate) onLtpUpdate(lastPrice, calculatedHigh, calculatedLow);
          }
        } catch (err) {
          console.error('Error polling index ltp:', err);
        }
      };

      const pollTime = isIndianMarketOpen() ? 3000 : 5000;
      interval = setInterval(fetchIndexLtp, pollTime);
    };

    startPolling();

    return () => {
      console.log('CHARTWIDGET: Clearing market data polling interval');
      if (interval) clearInterval(interval);
    };
  }, [symbol, isDhanActive, activeBroker?.id, isConnected]);

  // Dynamically load tradingview tv.js library if not present
  useEffect(() => {
    if (window.TradingView) {
      setTvLoaded(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/tv.js';
    script.async = true;
    script.onload = () => setTvLoaded(true);
    document.head.appendChild(script);
  }, []);

  // Initialize and rebuild TradingView Widget
  const initTradingView = (targetId) => {
    if (!window.TradingView) return;
    try {
      const container = document.getElementById(targetId);
      if (!container) {
        console.warn(`[CHARTWIDGET] Target container #${targetId} not found in DOM yet.`);
        return;
      }
      container.innerHTML = ''; // Clear previous widget/iframe
      new window.TradingView.widget({
        width: '100%',
        height: isFullscreen ? '100%' : 300,
        symbol: symbol === 'SENSEX' ? 'BSE:SENSEX' : `NSE:${symbol}`,
        interval: 'D',
        timezone: 'Asia/Kolkata',
        theme: 'dark',
        style: '1',
        locale: 'en',
        toolbar_bg: '#0e0e0e',
        enable_publishing: false,
        hide_side_toolbar: !isFullscreen,
        allow_symbol_change: true,
        container_id: targetId
      });
    } catch (e) {
      console.warn('Failed to load TradingView Widget', e);
    }
  };

  useEffect(() => {
    if (tvLoaded) {
      // Re-trigger TV load when symbol changes
      setTimeout(() => initTradingView(containerId), 200);
    }
  }, [tvLoaded, symbol]);

  useEffect(() => {
    if (tvLoaded && isFullscreen) {
      setTimeout(() => initTradingView(fullscreenContainerId), 200);
    }
  }, [isFullscreen]);

  // Fallback Canvas drawing if TV is loading
  useEffect(() => {
    if (tvLoaded) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    // Clean Dark Background
    ctx.fillStyle = '#0e0e0e';
    ctx.fillRect(0, 0, width, height);

    // Subtle Grid Lines
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const y = (height / 5) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();

      const x = (width / 5) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    // Elegant text indicator
    ctx.fillStyle = '#888888';
    ctx.font = '13px Inter, Space Grotesk, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Loading TradingView Live Chart Feed...', width / 2, height / 2);
  }, [tvLoaded]);

  const rangeVal = high - low;
  const positionPercent = rangeVal > 0 ? Math.min(100, Math.max(0, ((ltp - low) / rangeVal) * 100)) : 0;

  return (
    <div className="panel" style={{ display: 'flex', flexDirection: 'column', padding: '5px 10px 10px 10px' }}>

      {/* Index LTP Progress Segment */}
      <div className="index-ltp-section">
        <div className="index-box-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'nowrap' }}>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            {/* <span className="index-label" style={{ margin: 0 }}>Index LTP</span> */}
            <span className="chip" style={{ backgroundColor: 'var(--bg-soft)', color: 'var(--text)', margin: 0 }}>
              {symbol}
            </span>
            <span className="index-value" style={{ color: 'var(--green)', margin: 0, fontWeight: '700' }}>
              {ltp > 0 ? `₹${ltp.toFixed(2)}` : '—'}
            </span>
          </div>

          <div className="ltp-row" style={{ flexGrow: 1, display: 'flex', alignItems: 'center', margin: '0 10px' }}>
            <div className="lh-wrapper">
              <span className="lh-text">Low</span>
              <span className="lh-value">{low > 0 ? low.toFixed(1) : '—'}</span>
            </div>

            <div className="ltp-bar" style={{ flexGrow: 1, margin: '0 8px' }}>
              {high > 0 && (
                <div
                  className="ltp-bubble"
                  style={{ left: `${positionPercent}%`, transition: 'left 0.2s linear' }}
                />
              )}
            </div>

            <div className="lh-wrapper">
              <span className="lh-text">High</span>
              <span className="lh-value">{high > 0 ? high.toFixed(1) : '—'}</span>
            </div>
          </div>

          {/* Refresh & Fullscreen buttons on the exact same line! */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            <button
              onClick={() => initTradingView(containerId)}
              className="refresh-chart-btn"
              style={{
                background: 'var(--bg-soft)',
                border: '1px solid var(--border)',
                color: 'var(--text)',
                borderRadius: '6px',
                padding: '4px 10px',
                fontSize: '11px',
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                whiteSpace: 'nowrap',
                cursor: 'pointer'
              }}
            >
              <i className="fa-solid fa-arrows-rotate"></i>
            </button>
            <button
              onClick={() => setIsFullscreen(true)}
              className="refresh-chart-btn"
              style={{
                background: 'var(--bg-soft)',
                border: '1px solid var(--border)',
                color: 'var(--text)',
                borderRadius: '6px',
                padding: '4px 10px',
                fontSize: '11px',
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                whiteSpace: 'nowrap',
                cursor: 'pointer'
              }}
            >
              <i className="fa-solid fa-expand"></i>
            </button>
          </div>

        </div>
      </div>

      {/* Primary Chart Container */}
      <div
        style={{
          border: '1px solid var(--border)',
          borderRadius: '8px',
          overflow: 'hidden',
          backgroundColor: '#0e0e0e',
          minHeight: '300px',
          marginTop: '6px',
          position: 'relative'
        }}
      >
        {/* Always render the container so it never gets unmounted/remounted by React */}
        <div
          id={containerId}
          style={{
            height: '300px',
            width: '100%',
            display: tvLoaded ? 'block' : 'none'
          }}
        />

        {/* Render canvas as overlay fallback when TV is not loaded yet */}
        {!tvLoaded && (
          <canvas
            ref={canvasRef}
            width="550"
            height="300"
            style={{ width: '100%', height: '100%', display: 'block', position: 'absolute', top: 0, left: 0 }}
          />
        )}
      </div>

      {/* Combined action row under chart: left=OPTION CHAIN, center=MTM, right=Close/Cancel */}
      <div
        className="chart-bottom-row d-flex align-items-center justify-content-between"
        style={{
          borderTop: 'none',
          padding: '4px 0 6px 0',
          borderBottomLeftRadius: '8px',
          borderBottomRightRadius: '8px',
          marginTop: '2px',
          gap: '10px'
        }}
      >
        <div className="chart-bottom-left">
          <OptionChain 
            symbol={symbol} 
            activeBroker={activeBroker} 
            parentExpiry={expiry} 
            parentExpiries={expiries} 
          />
        </div>

        <div className="chart-bottom-center">
          <div
            className="fw-bold px-3 py-1"
            style={{
              fontSize: '17px',
              border: 'none',
              color: globalMTM > 0 ? 'var(--green)' : globalMTM < 0 ? 'var(--red)' : 'var(--text)'
            }}
          >
            <span>MTM : <span className="mtm-value">₹ {globalMTM.toFixed(2)}</span></span>
            <i className="fa-solid fa-lock ms-2" style={{ color: '#EF5350', fontSize: '17px' }} title="Risk Protect Active"></i>
          </div>
        </div>

        <div className="chart-bottom-right d-flex gap-2">
          <CloseAll onClick={onCloseAllPositions} />
          <CancelAll onClick={onCancelAllOrders} />
        </div>
      </div>

      {/* Fullscreen Candle Widget Overlay Modal Portal */}
      {isFullscreen && (
        <div id="chartFullscreenOverlay" className="chart-fullscreen-visible">
          <button
            id="closeFullscreenBtn"
            onClick={() => setIsFullscreen(false)}
          >
            Close Fullscreen ✕
          </button>
          <div id={fullscreenContainerId} />
        </div>
      )}
    </div>
  );
}
