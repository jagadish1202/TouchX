import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import OptionChain from './OptionChain';
import CloseAll from './CloseAll';
import CancelAll from './CancelAll';
import { createChart, CandlestickSeries } from 'lightweight-charts';
import { api } from '../../utils/api';
import { isIndianMarketOpen, getClosingTimeValues } from '../../utils/market';
import tickEngineInstance from '../../services/TickEngine';

function ChartWidget({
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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [candlesData, setCandlesData] = useState([]);
  const [selectedInterval, setSelectedInterval] = useState('5min');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isFullscreenDropdownOpen, setIsFullscreenDropdownOpen] = useState(false);
  const [activeTool, setActiveTool] = useState('crosshair');
  const currentCandleRef = useRef(null);

  const updateOHLC = (candle, isFullscreenMode = false) => {
    const suffix = isFullscreenMode ? '-fullscreen' : '-inline';
    const oEl = document.getElementById(`ohlc-o${suffix}`);
    const hEl = document.getElementById(`ohlc-h${suffix}`);
    const lEl = document.getElementById(`ohlc-l${suffix}`);
    const cEl = document.getElementById(`ohlc-c${suffix}`);

    if (!oEl || !hEl || !lEl || !cEl) return;

    if (candle) {
      oEl.innerText = Number(candle.open).toFixed(2);
      hEl.innerText = Number(candle.high).toFixed(2);
      lEl.innerText = Number(candle.low).toFixed(2);
      cEl.innerText = Number(candle.close).toFixed(2);
      const color = candle.close >= candle.open ? '#26a69a' : '#ef5350';
      cEl.style.color = color;
    } else {
      oEl.innerText = '—';
      hEl.innerText = '—';
      lEl.innerText = '—';
      cEl.innerText = '—';
      cEl.style.color = '#ffffff';
    }
  };

  const chartContainerRef = useRef(null);
  const fullscreenContainerRef = useRef(null);
  const chartRef = useRef(null);
  const fullscreenChartRef = useRef(null);
  const seriesRef = useRef(null);
  const fullscreenSeriesRef = useRef(null);

  const isDhanActive = activeBroker &&
    (activeBroker.brokerName?.toLowerCase() === 'dhan' ||
      activeBroker.brokerName?.toLowerCase() === 'mock' ||
      activeBroker.access_token === 'mock' ||
      !activeBroker.access_token ||
      activeBroker.access_token.length < 10) &&
    activeBroker.status === 'active';

  // Memoize WebSocket symbol info to avoid redundant subscriptions
  const wsSymbols = React.useMemo(() => {
    if (!activeBroker) return [];
    const wsSymbol = symbol;
    const exchangeSegment = (symbol === 'SENSEX' || symbol === 'BANKEX') ? 'BSE' : 'NSE';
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

  // Fetch historical candlestick data
  useEffect(() => {
    if (!activeBroker || !symbol) return;

    const fetchHistoricalCandles = async () => {
      try {
        console.log('CHARTWIDGET: Fetching historical candlestick data for symbol:', symbol, 'interval:', selectedInterval);
        const response = await api.get(`/api/v1/brokers/${activeBroker.id}/charts/historical/${symbol}?interval=${selectedInterval}`);
        if (response.success && response.data) {
          setCandlesData(response.data);
          currentCandleRef.current = null;
        }
      } catch (err) {
        console.error('Error fetching historical candlestick data:', err);
      }
    };

    fetchHistoricalCandles();
  }, [symbol, activeBroker?.id, refreshKey, selectedInterval]);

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

    const wsSymbol = symbol;
    const exchangeSegment = (symbol === 'SENSEX' || symbol === 'BANKEX') ? 'BSE' : 'NSE';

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

  // Initialize and rebuild lightweight-charts inline widget
  useEffect(() => {
    if (!chartContainerRef.current || candlesData.length === 0) return;

    chartContainerRef.current.innerHTML = ''; // Clear container

    const isPageMode = window.location.pathname === '/chart';
    const chartHeight = isPageMode ? (window.innerHeight - 36) : 300;

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth || 550,
      height: chartHeight,
      layout: {
        background: { type: 'solid', color: '#0e0e0e' },
        textColor: '#a0aec0',
      },
      grid: {
        vertLines: { color: '#161616' },
        horzLines: { color: '#161616' },
      },
      crosshair: {
        mode: 0, // Normal
      },
      rightPriceScale: {
        borderColor: '#2d3748',
      },
      timeScale: {
        borderColor: '#2d3748',
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderVisible: false,
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350',
    });

    series.setData(candlesData);
    chart.timeScale().fitContent();

    // Set initial OHLC to the last candle
    if (candlesData.length > 0) {
      updateOHLC(candlesData[candlesData.length - 1], false);
    }

    chart.subscribeCrosshairMove(param => {
      if (param.time) {
        const data = param.seriesData.get(series);
        if (data) {
          updateOHLC(data, false);
        }
      } else {
        // Fallback to the last candle on mouse leave
        if (candlesData.length > 0) {
          updateOHLC(candlesData[candlesData.length - 1], false);
        }
      }
    });

    chartRef.current = chart;
    seriesRef.current = series;

    const resizeObserver = new ResizeObserver(entries => {
      if (entries.length === 0 || !entries[0].contentRect) return;
      const { width } = entries[0].contentRect;
      const currentHeight = window.location.pathname === '/chart' ? (window.innerHeight - 36) : 300;
      chart.resize(width, currentHeight);
    });
    resizeObserver.observe(chartContainerRef.current);

    const handleWindowResize = () => {
      if (window.location.pathname === '/chart' && chartContainerRef.current) {
        chart.resize(chartContainerRef.current.clientWidth, window.innerHeight - 36);
      }
    };
    window.addEventListener('resize', handleWindowResize);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [candlesData]);

  // Initialize and rebuild lightweight-charts fullscreen widget
  useEffect(() => {
    if (!isFullscreen || !fullscreenContainerRef.current || candlesData.length === 0) return;

    fullscreenContainerRef.current.innerHTML = '';

    const chart = createChart(fullscreenContainerRef.current, {
      width: fullscreenContainerRef.current.clientWidth || window.innerWidth,
      height: fullscreenContainerRef.current.clientHeight || window.innerHeight,
      layout: {
        background: { type: 'solid', color: '#0e0e0e' },
        textColor: '#a0aec0',
      },
      grid: {
        vertLines: { color: '#161616' },
        horzLines: { color: '#161616' },
      },
      crosshair: {
        mode: 0,
      },
      rightPriceScale: {
        borderColor: '#2d3748',
      },
      timeScale: {
        borderColor: '#2d3748',
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderVisible: false,
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350',
    });

    series.setData(candlesData);
    chart.timeScale().fitContent();

    // Set initial OHLC to the last candle
    if (candlesData.length > 0) {
      updateOHLC(candlesData[candlesData.length - 1], true);
    }

    chart.subscribeCrosshairMove(param => {
      if (param.time) {
        const data = param.seriesData.get(series);
        if (data) {
          updateOHLC(data, true);
        }
      } else {
        // Fallback to last candle on mouse leave
        if (candlesData.length > 0) {
          updateOHLC(candlesData[candlesData.length - 1], true);
        }
      }
    });

    fullscreenChartRef.current = chart;
    fullscreenSeriesRef.current = series;

    const handleResize = () => {
      if (fullscreenContainerRef.current) {
        chart.resize(
          fullscreenContainerRef.current.clientWidth,
          fullscreenContainerRef.current.clientHeight
        );
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
      fullscreenChartRef.current = null;
      fullscreenSeriesRef.current = null;
    };
  }, [isFullscreen, candlesData]);

  // Real-time tick update to both inline and fullscreen charts
  useEffect(() => {
    if (ltp > 0 && candlesData.length > 0) {
      const isIntraday = ['3min', '5min', '10min', '1hour'].includes(selectedInterval);
      let timeKey;

      if (isIntraday) {
        let binSize = 300; // default 5min
        if (selectedInterval === '3min') binSize = 180;
        else if (selectedInterval === '5min') binSize = 300;
        else if (selectedInterval === '10min') binSize = 600;
        else if (selectedInterval === '1hour') binSize = 3600;

        // Shift by +5:30 to align with IST and match the backend's shifted timestamp
        const nowSec = Math.floor(Date.now() / 1000) + 19800;
        timeKey = nowSec - (nowSec % binSize);
      } else {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const formattedDate = `${year}-${month}-${day}`;

        timeKey = formattedDate;
        if (selectedInterval === '1W') {
          const dt = new Date(year, now.getMonth(), now.getDate());
          const dayOfWeek = dt.getDay(); // Sunday = 0, Monday = 1
          const diff = dt.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
          const monday = new Date(dt.setDate(diff));
          const monYear = monday.getFullYear();
          const monMonth = String(monday.getMonth() + 1).padStart(2, '0');
          const monDay = String(monday.getDate()).padStart(2, '0');
          timeKey = `${monYear}-${monMonth}-${monDay}`;
        } else if (selectedInterval === '1M') {
          timeKey = `${year}-${month}-01`;
        } else if (selectedInterval === '1Y') {
          timeKey = `${year}-01-01`;
        }
      }

      let open = ltp;
      let high = ltp;
      let low = ltp;
      let close = ltp;

      if (currentCandleRef.current && currentCandleRef.current.time === timeKey) {
        open = currentCandleRef.current.open;
        high = Math.max(currentCandleRef.current.high, ltp);
        low = Math.min(currentCandleRef.current.low, ltp);
      } else {
        const lastCandle = candlesData[candlesData.length - 1];
        if (lastCandle && lastCandle.time === timeKey) {
          open = lastCandle.open;
          high = Math.max(lastCandle.high, ltp);
          low = Math.min(lastCandle.low, ltp);
        } else {
          open = ltp;
          high = ltp;
          low = ltp;
        }
      }

      const updatedCandle = {
        time: timeKey,
        open,
        high,
        low,
        close
      };

      currentCandleRef.current = updatedCandle;

      if (seriesRef.current) {
        seriesRef.current.update(updatedCandle);
        updateOHLC(updatedCandle, false);
      }
      if (fullscreenSeriesRef.current) {
        fullscreenSeriesRef.current.update(updatedCandle);
        updateOHLC(updatedCandle, true);
      }
    }
  }, [ltp, candlesData, selectedInterval]);

  const rangeVal = high - low;
  const positionPercent = rangeVal > 0 ? Math.min(100, Math.max(0, ((ltp - low) / rangeVal) * 100)) : 0;

  const isPageMode = window.location.pathname === '/chart';

  if (isPageMode) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          width: '100vw',
          boxSizing: 'border-box',
          overflow: 'hidden',
          backgroundColor: '#0c0c0c',
          padding: 0
        }}
      >
        {/* Index LTP Progress Segment */}
        <div
          className="index-ltp-section"
          style={{
            padding: '6px 12px 0 12px',
            height: '32px',
            boxSizing: 'border-box'
          }}
        >
          <div className="index-box-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'nowrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              <span className="chip" style={{ backgroundColor: 'var(--bg-soft)', color: 'var(--text)', margin: 0 }}>
                {symbol}
              </span>
              <span className="index-value" style={{ color: 'var(--green)', margin: 0, fontWeight: '700' }}>
                {ltp > 0 ? `₹${ltp.toFixed(2)}` : '—'}
              </span>
            </div>

            <div className="ltp-row" style={{ display: 'flex', alignItems: 'center', maxWidth: '300px', width: '100%' }}>
              <div className="lh-wrapper" style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
                <span className="lh-text">Low</span>
                <span className="lh-value">{low > 0 ? low.toFixed(1) : '—'}</span>
              </div>
              <div className="ltp-bar" style={{ flexGrow: 1, margin: '0 8px', minWidth: '60px' }}>
                {high > 0 && (
                  <div
                    className="ltp-bubble"
                    style={{ left: `${positionPercent}%`, transition: 'left 0.2s linear' }}
                  />
                )}
              </div>
              <div className="lh-wrapper" style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
                <span className="lh-text">High</span>
                <span className="lh-value">{high > 0 ? high.toFixed(1) : '—'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Primary Chart Container Card */}
        <div
          style={{
            border: 'none',
            borderRadius: '0px',
            overflow: 'hidden',
            backgroundColor: '#0e0e0e',
            display: 'flex',
            flexDirection: 'column',
            height: 'calc(100vh - 32px)',
            boxSizing: 'border-box',
            flexGrow: 1
          }}
        >
          {/* Top Horizontal Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: '#151515',
              padding: '6px 12px',
              borderBottom: '1px solid var(--border)',
              height: '36px',
              boxSizing: 'border-box'
            }}
          >
            {/* Left Side: Symbol Badge, Interval Dropdown, OHLC */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  paddingRight: '8px',
                  borderRight: '1px solid var(--border)',
                  lineHeight: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <span>{symbol} · </span>
                {symbol === 'SENSEX' || symbol === 'BANKEX' ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <svg width="14" height="14" viewBox="0 0 32 32" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
                      <rect width="32" height="32" rx="6" fill="#1b0d0d" />
                      <path d="M16 6L8 14H24L16 6Z" fill="#ef5350" />
                      <path d="M10 14H22V24C22 25.1 21.1 26 20 26H12C10.9 26 10 25.1 10 24V14Z" fill="#ffb300" />
                      <path d="M13 14H19V24H13V14Z" fill="#00529b" />
                    </svg>
                    <span>BSE</span>
                  </span>
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <svg width="14" height="14" viewBox="0 0 32 32" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
                      <rect width="32" height="32" rx="6" fill="#0d1b2a" />
                      <path d="M10 22C7.79 22 6 20.21 6 18C6 14.5 11 10 16 10C21 10 26 14.5 26 18C26 20.21 24.21 22 22 22C19.79 22 18 20.21 18 18C18 16.5 19.5 15 21 15C22.5 15 23 16 23 17" stroke="#00b4b4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none" />
                      <path d="M22 10C24.21 10 26 11.79 26 14C26 17.5 21 22 16 22C11 22 6 17.5 6 14C6 11.79 7.79 10 10 10C12.21 10 14 11.79 14 14C14 15.5 12.5 17 11 17C9.5 17 9 16 9 15" stroke="#ff5f00" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none" />
                    </svg>
                    <span>NSE</span>
                  </span>
                )}
              </span>

              {/* Clickable Interval Toggle Button */}
              <div style={{ position: 'relative' }}>
                <button
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#ffffff',
                    borderRadius: '4px',
                    padding: '2px 8px',
                    fontSize: '12px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    height: '24px'
                  }}
                >
                  <span>{selectedInterval}</span>
                  <i className="fa-solid fa-chevron-down" style={{ fontSize: '9px', color: '#a0aec0' }}></i>
                </button>

                {isDropdownOpen && (
                  <>
                    <div
                      onClick={() => setIsDropdownOpen(false)}
                      style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        zIndex: 9999,
                        background: 'transparent'
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        top: '28px',
                        left: '0px',
                        background: '#121212',
                        border: '1px solid var(--border)',
                        borderRadius: '6px',
                        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
                        zIndex: 10000,
                        display: 'flex',
                        flexDirection: 'column',
                        padding: '4px',
                        minWidth: '95px',
                      }}
                    >
                      {['3min', '5min', '10min', '1hour', '1D'].map(interval => (
                        <button
                          key={interval}
                          onClick={() => {
                            setSelectedInterval(interval);
                            setIsDropdownOpen(false);
                          }}
                          style={{
                            background: selectedInterval === interval ? 'var(--blue)' : 'transparent',
                            border: 'none',
                            color: selectedInterval === interval ? '#ffffff' : '#a0aec0',
                            borderRadius: '4px',
                            padding: '6px 10px',
                            fontSize: '12px',
                            fontWeight: 'bold',
                            textAlign: 'left',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px'
                          }}
                        >
                          <span>{interval}</span>
                          {selectedInterval === interval && <i className="fa-solid fa-check" style={{ fontSize: '9px', color: '#fff' }}></i>}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* OHLC Display Inline */}
              <div
                style={{
                  display: 'flex',
                  gap: '10px',
                  fontSize: '12px',
                  color: '#a0aec0',
                  marginLeft: '6px',
                  borderLeft: '1px solid var(--border)',
                  paddingLeft: '10px',
                  lineHeight: '20px'
                }}
              >
                <span>O <span id="ohlc-o-inline" style={{ color: '#ffffff', fontWeight: 'bold' }}>—</span></span>
                <span>H <span id="ohlc-h-inline" style={{ color: '#26a69a', fontWeight: 'bold' }}>—</span></span>
                <span>L <span id="ohlc-l-inline" style={{ color: '#ef5350', fontWeight: 'bold' }}>—</span></span>
                <span>C <span id="ohlc-c-inline" style={{ color: '#ffffff', fontWeight: 'bold' }}>—</span></span>
              </div>
            </div>

            {/* Right Side: Refresh & controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                onClick={() => {
                  setRefreshKey(prev => prev + 1);
                  const icon = document.getElementById('inline-refresh-icon');
                  if (icon) {
                    icon.style.transition = 'transform 0.5s ease-in-out';
                    icon.style.transform = 'rotate(360deg)';
                    setTimeout(() => {
                      icon.style.transition = 'none';
                      icon.style.transform = 'rotate(0deg)';
                    }, 500);
                  }
                }}
                title="Refresh Chart"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#a0aec0',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '12px',
                  transition: 'color 0.2s ease',
                }}
                onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
                onMouseLeave={(e) => e.currentTarget.style.color = '#a0aec0'}
              >
                <i id="inline-refresh-icon" className="fa-solid fa-arrows-rotate"></i>
              </button>
            </div>
          </div>

          {/* Lower Row: Sidebar + Canvas */}
          <div style={{ display: 'flex', flexDirection: 'row', width: '100%', height: 'calc(100vh - 32px - 36px)' }}>
            {/* Left Vertical Toolbar */}
            <div
              style={{
                width: '40px',
                backgroundColor: '#121212',
                borderRight: '1px solid var(--border)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                padding: '8px 0',
                gap: '8px',
                flexShrink: 0,
                boxSizing: 'border-box'
              }}
            >
              {[
                { id: 'crosshair', icon: 'fa-crosshairs', label: 'Crosshair' },
                { id: 'trend', icon: 'fa-arrow-trend-up', label: 'Trend Line' },
                { id: 'fibo', icon: 'fa-chart-line', label: 'Fibonacci Retracement' },
                { id: 'brush', icon: 'fa-brush', label: 'Brush' },
                { id: 'text', icon: 'fa-font', label: 'Text' },
                { id: 'ruler', icon: 'fa-ruler', label: 'Ruler' },
              ].map(tool => (
                <button
                  key={tool.id}
                  onClick={() => setActiveTool(tool.id)}
                  title={tool.label}
                  style={{
                    background: activeTool === tool.id ? 'var(--blue)' : 'transparent',
                    border: 'none',
                    color: activeTool === tool.id ? '#ffffff' : '#a0aec0',
                    width: '28px',
                    height: '28px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '13px',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (activeTool !== tool.id) {
                      e.currentTarget.style.color = '#ffffff';
                      e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (activeTool !== tool.id) {
                      e.currentTarget.style.color = '#a0aec0';
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }
                  }}
                >
                  <i className={`fa-solid ${tool.icon}`}></i>
                </button>
              ))}
              <div style={{ flexGrow: 1 }} />
              <button
                onClick={() => setActiveTool('crosshair')}
                title="Clear / Reset Tools"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#ef5350',
                  width: '28px',
                  height: '28px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '13px',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = '#ff6b6b';
                  e.currentTarget.style.backgroundColor = 'rgba(239,83,80,0.1)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = '#ef5350';
                  e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <i className="fa-solid fa-trash-can"></i>
              </button>
            </div>

            {/* Chart Canvas Area */}
            <div
              ref={chartContainerRef}
              style={{
                flexGrow: 1,
                height: 'calc(100vh - 32px - 36px)',
                position: 'relative'
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* 1. Index LTP Console */}
      <div className="panel index-ltp-section" style={{ padding: '8px 12px', marginBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
        <div className="index-box-row" style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', flexWrap: 'nowrap' }}>
          {/* Symbol + LTP */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <span className="chip" style={{ backgroundColor: 'var(--bg-soft)', color: 'var(--text)', margin: 0 }}>
              {symbol}
            </span>
            <span className="index-value" style={{ color: 'var(--green)', margin: 0, fontWeight: '700' }}>
              {ltp > 0 ? `₹${ltp.toFixed(2)}` : '—'}
            </span>
          </div>

          {/* Low — Bar — High */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '55px' }}>
              <span style={{ fontSize: '10px', color: 'var(--text)', fontWeight: 400 }}>Low</span>
              <span style={{ fontSize: '11px', color: '#ef5350', fontWeight: 600 }}>{low > 0 ? low.toFixed(1) : '—'}</span>
            </div>
            <div className="ltp-bar" style={{ width: '600px', margin: '0', flexShrink: 0, position: 'relative' }}>
              {high > 0 && (
                <div
                  className="ltp-bubble"
                  style={{ left: `${positionPercent}%`, transition: 'left 0.2s linear' }}
                />
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '55px' }}>
              <span style={{ fontSize: '10px', color: 'var(--text)', fontWeight: 400 }}>High</span>
              <span style={{ fontSize: '11px', color: '#26a69a', fontWeight: 600 }}>{high > 0 ? high.toFixed(1) : '—'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Chart Console */}
      <div
        className="panel"
        style={{
          border: '1px solid var(--border)',
          borderRadius: '8px',
          overflow: 'hidden',
          backgroundColor: '#0e0e0e',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          marginBottom: '9px'
        }}
      >
        {/* Top Horizontal Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: '#151515',
            padding: '6px 12px',
            borderBottom: '1px solid var(--border)',
            height: '36px',
            boxSizing: 'border-box'
          }}
        >
          {/* Left Side: Symbol Badge, Interval Dropdown, OHLC */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 'bold',
                paddingRight: '8px',
                borderRight: '1px solid var(--border)',
                lineHeight: '20px',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <span>{symbol} · </span>
              {symbol === 'SENSEX' || symbol === 'BANKEX' ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <svg width="14" height="14" viewBox="0 0 32 32" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
                    <rect width="32" height="32" rx="6" fill="#1b0d0d" />
                    <path d="M16 6L8 14H24L16 6Z" fill="#ef5350" />
                    <path d="M10 14H22V24C22 25.1 21.1 26 20 26H12C10.9 26 10 25.1 10 24V14Z" fill="#ffb300" />
                    <path d="M13 14H19V24H13V14Z" fill="#00529b" />
                  </svg>
                  <span>BSE</span>
                </span>
              ) : (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <svg width="14" height="14" viewBox="0 0 32 32" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
                    <rect width="32" height="32" rx="6" fill="#0d1b2a" />
                    <path d="M10 22C7.79 22 6 20.21 6 18C6 14.5 11 10 16 10C21 10 26 14.5 26 18C26 20.21 24.21 22 22 22C19.79 22 18 20.21 18 18C18 16.5 19.5 15 21 15C22.5 15 23 16 23 17" stroke="#00b4b4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none" />
                    <path d="M22 10C24.21 10 26 11.79 26 14C26 17.5 21 22 16 22C11 22 6 17.5 6 14C6 11.79 7.79 10 10 10C12.21 10 14 11.79 14 14C14 15.5 12.5 17 11 17C9.5 17 9 16 9 15" stroke="#ff5f00" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none" />
                  </svg>
                  <span>NSE</span>
                </span>
              )}
            </span>

            {/* Clickable Interval Toggle Button */}
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#ffffff',
                  borderRadius: '4px',
                  padding: '2px 8px',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  height: '24px'
                }}
              >
                <span>{selectedInterval}</span>
                <i className="fa-solid fa-chevron-down" style={{ fontSize: '9px', color: '#a0aec0' }}></i>
              </button>

              {isDropdownOpen && (
                <>
                  <div
                    onClick={() => setIsDropdownOpen(false)}
                    style={{
                      position: 'fixed',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      zIndex: 9999,
                      background: 'transparent'
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      top: '28px',
                      left: '0px',
                      background: '#121212',
                      border: '1px solid var(--border)',
                      borderRadius: '6px',
                      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
                      zIndex: 10000,
                      display: 'flex',
                      flexDirection: 'column',
                      padding: '4px',
                      minWidth: '95px',
                    }}
                  >
                    {['3min', '5min', '10min', '1hour', '1D'].map(interval => (
                      <button
                        key={interval}
                        onClick={() => {
                          setSelectedInterval(interval);
                          setIsDropdownOpen(false);
                        }}
                        style={{
                          background: selectedInterval === interval ? 'var(--blue)' : 'transparent',
                          border: 'none',
                          color: selectedInterval === interval ? '#ffffff' : '#a0aec0',
                          borderRadius: '4px',
                          padding: '6px 10px',
                          fontSize: '12px',
                          fontWeight: 'bold',
                          textAlign: 'left',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px'
                        }}
                      >
                        <span>{interval}</span>
                        {selectedInterval === interval && <i className="fa-solid fa-check" style={{ fontSize: '9px', color: '#fff' }}></i>}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* OHLC Display Inline */}
            <div
              style={{
                display: 'flex',
                gap: '10px',
                fontSize: '12px',
                color: '#a0aec0',
                marginLeft: '6px',
                borderLeft: '1px solid var(--border)',
                paddingLeft: '10px',
                lineHeight: '20px'
              }}
            >
              <span>O <span id="ohlc-o-inline" style={{ color: '#ffffff', fontWeight: 'bold' }}>—</span></span>
              <span>H <span id="ohlc-h-inline" style={{ color: '#26a69a', fontWeight: 'bold' }}>—</span></span>
              <span>L <span id="ohlc-l-inline" style={{ color: '#ef5350', fontWeight: 'bold' }}>—</span></span>
              <span>C <span id="ohlc-c-inline" style={{ color: '#ffffff', fontWeight: 'bold' }}>—</span></span>
            </div>
          </div>

          {/* Right Side: Refresh, Pop-out & Fullscreen buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={() => {
                setRefreshKey(prev => prev + 1);
                const icon = document.getElementById('inline-refresh-icon');
                if (icon) {
                  icon.style.transition = 'transform 0.5s ease-in-out';
                  icon.style.transform = 'rotate(360deg)';
                  setTimeout(() => {
                    icon.style.transition = 'none';
                    icon.style.transform = 'rotate(0deg)';
                  }, 500);
                }
              }}
              title="Refresh Chart"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#a0aec0',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '12px',
                transition: 'color 0.2s ease',
              }}
              onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
              onMouseLeave={(e) => e.currentTarget.style.color = '#a0aec0'}
            >
              <i id="inline-refresh-icon" className="fa-solid fa-arrows-rotate"></i>
            </button>

            {/* Pop-out button */}
            <button
              onClick={() => {
                window.open(`/chart?symbol=${symbol}&interval=${selectedInterval}`, '_blank');
              }}
              title="Pop-out Chart in New Tab"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#a0aec0',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '12px',
                transition: 'color 0.2s ease',
              }}
              onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
              onMouseLeave={(e) => e.currentTarget.style.color = '#a0aec0'}
            >
              <i className="fa-solid fa-up-right-from-square"></i>
            </button>

            <button
              onClick={() => setIsFullscreen(true)}
              title="Fullscreen Chart"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#a0aec0',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '12px',
                transition: 'color 0.2s ease',
              }}
              onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
              onMouseLeave={(e) => e.currentTarget.style.color = '#a0aec0'}
            >
              <i className="fa-solid fa-expand"></i>
            </button>
          </div>
        </div>

        {/* Lower Row: Sidebar + Canvas */}
        <div style={{ display: 'flex', flexDirection: 'row', width: '100%', height: '300px' }}>
          {/* Left Vertical Toolbar */}
          <div
            style={{
              width: '40px',
              backgroundColor: '#121212',
              borderRight: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '8px 0',
              gap: '8px',
              flexShrink: 0,
              boxSizing: 'border-box'
            }}
          >
            {[
              { id: 'crosshair', icon: 'fa-crosshairs', label: 'Crosshair' },
              { id: 'trend', icon: 'fa-arrow-trend-up', label: 'Trend Line' },
              { id: 'fibo', icon: 'fa-chart-line', label: 'Fibonacci Retracement' },
              { id: 'brush', icon: 'fa-brush', label: 'Brush' },
              { id: 'text', icon: 'fa-font', label: 'Text' },
              { id: 'ruler', icon: 'fa-ruler', label: 'Ruler' },
            ].map(tool => (
              <button
                key={tool.id}
                onClick={() => setActiveTool(tool.id)}
                title={tool.label}
                style={{
                  background: activeTool === tool.id ? 'var(--blue)' : 'transparent',
                  border: 'none',
                  color: activeTool === tool.id ? '#ffffff' : '#a0aec0',
                  width: '28px',
                  height: '28px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '13px',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (activeTool !== tool.id) {
                    e.currentTarget.style.color = '#ffffff';
                    e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (activeTool !== tool.id) {
                    e.currentTarget.style.color = '#a0aec0';
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
              >
                <i className={`fa-solid ${tool.icon}`}></i>
              </button>
            ))}
            <div style={{ flexGrow: 1 }} />
            <button
              onClick={() => setActiveTool('crosshair')}
              title="Clear / Reset Tools"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ef5350',
                width: '28px',
                height: '28px',
                borderRadius: '4px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '13px',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#ff6b6b';
                e.currentTarget.style.backgroundColor = 'rgba(239,83,80,0.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#ef5350';
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <i className="fa-solid fa-trash-can"></i>
            </button>
          </div>

          {/* Chart Canvas Area */}
          <div
            ref={chartContainerRef}
            style={{
              flexGrow: 1,
              height: '300px',
              position: 'relative'
            }}
          />
        </div>
      </div>

      {/* 3. Trading Actions Console */}
      <div className="panel" style={{ padding: '8px 12px' }}>
        <div
          className="chart-bottom-row d-flex align-items-center justify-content-between"
          style={{
            borderTop: 'none',
            padding: '0',
            marginTop: '0',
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
      </div>

      {/* Fullscreen Candle Widget Overlay Modal Portal */}
      {isFullscreen && createPortal(
        <div
          id="chartFullscreenOverlay"
          className="chart-fullscreen-visible"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: '#0c0c0c',
            zIndex: 999999
          }}
        >
          {/* Top Horizontal Bar (Fullscreen) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: '#151515',
              padding: '8px 16px',
              borderBottom: '1px solid var(--border)',
              height: '44px',
              boxSizing: 'border-box',
              width: '100%',
              zIndex: 100
            }}
          >
            {/* Left Side: Symbol Badge, Interval Dropdown, OHLC */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {/* Active Symbol / Index Badge */}
              <span
                style={{
                  color: '#ffffff',
                  fontSize: '14px',
                  fontWeight: 'bold',
                  paddingRight: '10px',
                  borderRight: '1px solid var(--border)',
                  lineHeight: '22px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <span>{symbol} · </span>
                {symbol === 'SENSEX' || symbol === 'BANKEX' ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <svg width="16" height="16" viewBox="0 0 32 32" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
                      <rect width="32" height="32" rx="6" fill="#1b0d0d" />
                      <path d="M16 6L8 14H24L16 6Z" fill="#ef5350" />
                      <path d="M10 14H22V24C22 25.1 21.1 26 20 26H12C10.9 26 10 25.1 10 24V14Z" fill="#ffb300" />
                      <path d="M13 14H19V24H13V14Z" fill="#00529b" />
                    </svg>
                    <span>BSE</span>
                  </span>
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <svg width="16" height="16" viewBox="0 0 32 32" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
                      <rect width="32" height="32" rx="6" fill="#0d1b2a" />
                      <path d="M10 22C7.79 22 6 20.21 6 18C6 14.5 11 10 16 10C21 10 26 14.5 26 18C26 20.21 24.21 22 22 22C19.79 22 18 20.21 18 18C18 16.5 19.5 15 21 15C22.5 15 23 16 23 17" stroke="#00b4b4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none" />
                      <path d="M22 10C24.21 10 26 11.79 26 14C26 17.5 21 22 16 22C11 22 6 17.5 6 14C6 11.79 7.79 10 10 10C12.21 10 14 11.79 14 14C14 15.5 12.5 17 11 17C9.5 17 9 16 9 15" stroke="#ff5f00" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none" />
                    </svg>
                    <span>NSE</span>
                  </span>
                )}
              </span>

              {/* Clickable Interval Toggle Button (Fullscreen) */}
              <div style={{ position: 'relative' }}>
                <button
                  onClick={() => setIsFullscreenDropdownOpen(!isFullscreenDropdownOpen)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#ffffff',
                    borderRadius: '4px',
                    padding: '2px 10px',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    height: '28px'
                  }}
                >
                  <span>{selectedInterval}</span>
                  <i className="fa-solid fa-chevron-down" style={{ fontSize: '10px', color: '#a0aec0' }}></i>
                </button>

                {isFullscreenDropdownOpen && (
                  <>
                    <div
                      onClick={() => setIsFullscreenDropdownOpen(false)}
                      style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        zIndex: 9999,
                        background: 'transparent'
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        top: '32px',
                        left: '0px',
                        background: '#121212',
                        border: '1px solid var(--border)',
                        borderRadius: '6px',
                        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
                        zIndex: 10000,
                        display: 'flex',
                        flexDirection: 'column',
                        padding: '4px',
                        minWidth: '110px',
                      }}
                    >
                      {['3min', '5min', '10min', '1hour', '1D'].map(interval => (
                        <button
                          key={interval}
                          onClick={() => {
                            setSelectedInterval(interval);
                            setIsFullscreenDropdownOpen(false);
                          }}
                          style={{
                            background: selectedInterval === interval ? 'var(--blue)' : 'transparent',
                            border: 'none',
                            color: selectedInterval === interval ? '#ffffff' : '#a0aec0',
                            borderRadius: '4px',
                            padding: '6px 12px',
                            fontSize: '14px',
                            fontWeight: 'bold',
                            textAlign: 'left',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '12px'
                          }}
                        >
                          <span>{interval}</span>
                          {selectedInterval === interval && <i className="fa-solid fa-check" style={{ fontSize: '10px', color: '#fff' }}></i>}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* OHLC Display Fullscreen */}
              <div
                style={{
                  display: 'flex',
                  gap: '12px',
                  fontSize: '14px',
                  color: '#a0aec0',
                  marginLeft: '8px',
                  borderLeft: '1px solid var(--border)',
                  paddingLeft: '12px',
                  lineHeight: '22px'
                }}
              >
                <span>O <span id="ohlc-o-fullscreen" style={{ color: '#ffffff', fontWeight: 'bold' }}>—</span></span>
                <span>H <span id="ohlc-h-fullscreen" style={{ color: '#26a69a', fontWeight: 'bold' }}>—</span></span>
                <span>L <span id="ohlc-l-fullscreen" style={{ color: '#ef5350', fontWeight: 'bold' }}>—</span></span>
                <span>C <span id="ohlc-c-fullscreen" style={{ color: '#ffffff', fontWeight: 'bold' }}>—</span></span>
              </div>
            </div>

            {/* Right Side: Refresh & Compress Fullscreen buttons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button
                onClick={() => {
                  setRefreshKey(prev => prev + 1);
                  const icon = document.getElementById('fs-refresh-icon');
                  if (icon) {
                    icon.style.transition = 'transform 0.5s ease-in-out';
                    icon.style.transform = 'rotate(360deg)';
                    setTimeout(() => {
                      icon.style.transition = 'none';
                      icon.style.transform = 'rotate(0deg)';
                    }, 500);
                  }
                }}
                title="Refresh Chart"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#a0aec0',
                  cursor: 'pointer',
                  padding: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '14px',
                  transition: 'color 0.2s ease',
                }}
                onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
                onMouseLeave={(e) => e.currentTarget.style.color = '#a0aec0'}
              >
                <i id="fs-refresh-icon" className="fa-solid fa-arrows-rotate"></i>
              </button>

              <button
                onClick={() => setIsFullscreen(false)}
                title="Exit Fullscreen"
                style={{
                  background: 'var(--red)',
                  border: 'none',
                  color: '#ffffff',
                  cursor: 'pointer',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '13px',
                  fontWeight: 'bold',
                  transition: 'background 0.2s ease',
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#d32f2f'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--red)'}
              >
                <i className="fa-solid fa-compress"></i>
                <span>Exit Fullscreen</span>
              </button>
            </div>
          </div>

          {/* Lower Section (Fullscreen): Sidebar + Canvas */}
          <div style={{ display: 'flex', flexDirection: 'row', width: '100vw', flexGrow: 1, overflow: 'hidden' }}>

            {/* Left Vertical Toolbar (Fullscreen) */}
            <div
              style={{
                width: '46px',
                backgroundColor: '#121212',
                borderRight: '1px solid var(--border)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                padding: '12px 0',
                gap: '10px',
                flexShrink: 0,
                boxSizing: 'border-box'
              }}
            >
              {[
                { id: 'crosshair', icon: 'fa-crosshairs', label: 'Crosshair' },
                { id: 'trend', icon: 'fa-arrow-trend-up', label: 'Trend Line' },
                { id: 'fibo', icon: 'fa-chart-line', label: 'Fibonacci Retracement' },
                { id: 'brush', icon: 'fa-brush', label: 'Brush' },
                { id: 'text', icon: 'fa-font', label: 'Text' },
                { id: 'ruler', icon: 'fa-ruler', label: 'Ruler' },
              ].map(tool => (
                <button
                  key={tool.id}
                  onClick={() => setActiveTool(tool.id)}
                  title={tool.label}
                  style={{
                    background: activeTool === tool.id ? 'var(--blue)' : 'transparent',
                    border: 'none',
                    color: activeTool === tool.id ? '#ffffff' : '#a0aec0',
                    width: '32px',
                    height: '32px',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '15px',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (activeTool !== tool.id) {
                      e.currentTarget.style.color = '#ffffff';
                      e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (activeTool !== tool.id) {
                      e.currentTarget.style.color = '#a0aec0';
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }
                  }}
                >
                  <i className={`fa-solid ${tool.icon}`}></i>
                </button>
              ))}

              <div style={{ flexGrow: 1 }} />

              <button
                onClick={() => setActiveTool('crosshair')}
                title="Clear / Reset Tools"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#ef5350',
                  width: '32px',
                  height: '32px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '15px',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = '#ff6b6b';
                  e.currentTarget.style.backgroundColor = 'rgba(239,83,80,0.1)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = '#ef5350';
                  e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <i className="fa-solid fa-trash-can"></i>
              </button>
            </div>

            {/* Fullscreen Chart Canvas Area */}
            <div
              ref={fullscreenContainerRef}
              style={{
                flexGrow: 1,
                height: '100%',
                position: 'relative'
              }}
            />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export default React.memo(ChartWidget, (prevProps, nextProps) => {
  return (
    prevProps.symbol === nextProps.symbol &&
    prevProps.globalMTM === nextProps.globalMTM &&
    prevProps.activeBroker?.id === nextProps.activeBroker?.id &&
    prevProps.expiry === nextProps.expiry &&
    prevProps.expiries?.length === nextProps.expiries?.length &&
    prevProps.wsAdditionalSymbols?.length === nextProps.wsAdditionalSymbols?.length
  );
});
