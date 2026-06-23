import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import OptionChain from './OptionChain';
import CloseAll from './CloseAll';
import CancelAll from './CancelAll';
import LightweightChart from './LightweightChart';
import { api } from '../../utils/api';
import { isIndianMarketOpen } from '../../utils/market';
import tickEngineInstance from '../../services/TickEngine';
import SymbolSearchModal from './SymbolSearchModal';
import ChartSettingsPanel from './chart/ChartSettingsPanel';
import IndexLtpBar from './chart/IndexLtpBar';
import TradingConsole from './chart/TradingConsole';
import ChartHeader from './chart/ChartHeader';
import DrawingToolbar from './DrawingToolbar';
import OhlcOverlay from './chart/OhlcOverlay';
import { getBucketTime, aggregateTick } from '../../utils/candleAggregator';

function ChartWidget({
  symbol = 'SENSEX',
  chartSymbol = null,
  chartSecurityId = null,
  isSubChart = false,
  onSelectOption = null,
  onResetChart = null,
  globalMTM = 0.00,
  // eslint-disable-next-line no-unused-vars
  positions = [],
  onCloseAllPositions = () => { },
  onCancelAllOrders = () => { },
  activeBroker = null,
  onLtpUpdate = null,
  // eslint-disable-next-line no-unused-vars
  onPositionPriceUpdate = null,
  expiry = null,
  expiries = [],
  // eslint-disable-next-line no-unused-vars
  wsAdditionalSymbols = [],
  theme = 'dark',
  latency = null,
  isLocked = false,
  onSymbolChange = null,
  isMtmLocked = false,
  mtmTarget = '',
  mtmLoss = '',
  setIsMtmModalOpen = () => { },
  underlyingSecId = '13',
  triggerToast = null
}) {
  const activeChartSymbol = chartSymbol || symbol;
  const [ltp, setLtp] = useState(0);
  const [low, setLow] = useState(0);
  const [high, setHigh] = useState(0);
  const [idxLtp, setIdxLtp] = useState(0);
  const [idxLow, setIdxLow] = useState(0);
  const [idxHigh, setIdxHigh] = useState(0);
  const [idxClose, setIdxClose] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [chartDataRefreshKey, setChartDataRefreshKey] = useState(0);
  const [candlesData, setCandlesData] = useState([]);
  const [selectedInterval, setSelectedInterval] = useState('5m');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isFullscreenDropdownOpen, setIsFullscreenDropdownOpen] = useState(false);
  const [activeTool, setActiveTool] = useState('crosshair');
  const [drawings, setDrawings] = useState([]);
  const [isDrawingsLocked, setIsDrawingsLocked] = useState(false);
  const [isToolbarVisible, setIsToolbarVisible] = useState(true);
  const onLtpUpdateRef = useRef(onLtpUpdate);
  useEffect(() => {
    onLtpUpdateRef.current = onLtpUpdate;
  }, [onLtpUpdate]);

  // Load drawings from localStorage when symbol changes
  useEffect(() => {
    const savedDrawings = localStorage.getItem(`touchx_drawings_${symbol}`);
    if (savedDrawings) {
      try {
        setDrawings(JSON.parse(savedDrawings));
      } catch (e) {
        setDrawings([]);
      }
    } else {
      setDrawings([]);
    }
    setSelectedDrawingId(null);
  }, [symbol]);

  const saveDrawings = (newDrawings) => {
    setDrawings(newDrawings);
    localStorage.setItem(`touchx_drawings_${symbol}`, JSON.stringify(newDrawings));
  };

  const [indicatorSettings, setIndicatorSettings] = useState(() => {
    const saved = localStorage.getItem('touchx_chart_indicator_settings');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return {
      ema9: { enabled: false, period: 9, color: '#2196F3', width: 2 },
      ema20: { enabled: false, period: 20, color: '#4CAF50', width: 2 },
      ema50: { enabled: false, period: 50, color: '#FF9800', width: 2 },
      ema200: { enabled: false, period: 200, color: '#E91E63', width: 2 },
      rsi: { enabled: false, period: 14, overbought: 70, oversold: 30, color: '#E91E63', width: 1.5 },
      bb: { enabled: false, period: 20, stdDev: 2, upperColor: '#26a69a', middleColor: '#ffb74d', lowerColor: '#ef5350', width: 1.5 },
      cpr: { enabled: false, color: '#9C27B0' }
    };
  });

  const [selectedDrawingId, setSelectedDrawingId] = useState(null);
  const [settingsPanelOpen, setSettingsPanelOpen] = useState(false);
  const [isIndicatorsDropdownOpen, setIsIndicatorsDropdownOpen] = useState(false);
  const [isFullscreenIndicatorsDropdownOpen, setIsFullscreenIndicatorsDropdownOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const currentCandleRef = useRef(null);

  const [chartTheme, setChartTheme] = useState(() => {
    const saved = localStorage.getItem('touchx_chart_theme');
    if (saved === 'teal') {
      return theme === 'teal' ? 'dark' : (theme || 'dark');
    }
    return saved || theme || 'dark';
  });
  const isLight = chartTheme === 'light';
  const isTeal = chartTheme === 'teal';
  const activeTheme = chartTheme;

  useEffect(() => {
    if (theme) {
      setChartTheme(theme === 'teal' ? 'dark' : theme);
    }
  }, [theme]);

  const toggleChartTheme = () => {
    setChartTheme(prev => {
      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('touchx_chart_theme', next);
      return next;
    });
  };

  const [inlineOhlc, setInlineOhlc] = useState(null);
  const [fullscreenOhlc, setFullscreenOhlc] = useState(null);
  const inlineHoveredTimeRef = useRef(null);
  const fullscreenHoveredTimeRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('touchx_chart_indicator_settings', JSON.stringify(indicatorSettings));
  }, [indicatorSettings]);

  useEffect(() => {
    if (selectedDrawingId) {
      setSettingsPanelOpen(true);
    }
  }, [selectedDrawingId]);

  const handleUpdateDrawing = (id, updatedDrawing) => {
    saveDrawings(drawings.map(d => d.id === id ? updatedDrawing : d));
  };

  const handleDeleteDrawing = (id) => {
    saveDrawings(drawings.filter(d => d.id !== id));
  };

  const updateOHLC = (candle, isFullscreenMode = false, hoveredTime = undefined) => {
    if (isFullscreenMode) {
      setFullscreenOhlc(candle);
      if (hoveredTime !== undefined) {
        fullscreenHoveredTimeRef.current = hoveredTime;
      }
    } else {
      setInlineOhlc(candle);
      if (hoveredTime !== undefined) {
        inlineHoveredTimeRef.current = hoveredTime;
      }
    }
  };

  // Reset LTP and high/low stats when the chart symbol changes to prevent cross-contamination of prices
  useEffect(() => {
    setLtp(0);
    setHigh(0);
    setLow(0);
    currentCandleRef.current = null;
    inlineHoveredTimeRef.current = null;
    fullscreenHoveredTimeRef.current = null;
    updateOHLC(null, false);
    updateOHLC(null, true);
  }, [activeChartSymbol]);

  // Reset Index LTP and stats only when the underlying symbol changes
  useEffect(() => {
    setIdxLtp(0);
    setIdxHigh(0);
    setIdxLow(0);
    setIdxClose(0);
  }, [symbol]);

  const handleClearAllDrawings = () => {
    saveDrawings([]);
    setSelectedDrawingId(null);
  };

  const chartRef = useRef(null);
  const fullscreenChartRef = useRef(null);
  const seriesRef = useRef(null);
  const fullscreenSeriesRef = useRef(null);

  const canvasRef = useRef(null);
  const fullscreenCanvasRef = useRef(null);



  const isDhanActive = activeBroker && activeBroker.status === 'active';


  // Subscribe to central TickEngine status and price streams
  const [isConnected, setIsConnected] = useState(false);
  const isConnectedRef = useRef(false);
  const lastWsTickRef = useRef(0);

  useEffect(() => {
    const unsubscribe = tickEngineInstance.subscribe((msg) => {
      if (msg.type === 'STATUS') {
        setIsConnected(msg.isConnected);
        isConnectedRef.current = msg.isConnected;
      } else if (msg.type === 'TICK_BATCH') {
        lastWsTickRef.current = Date.now();
        const { prices } = msg;

        // 1. Resolve Index Security ID
        const wsSymbol = symbol === 'SENSEX' ? 'SENSEX' : symbol;
        const symbolUpper = wsSymbol.toUpperCase().replace(/\s+/g, '');
        const brokerNameLower = (activeBroker?.brokerName || activeBroker?.broker_name || '').toLowerCase();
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
        const indexSecId = securityIdMap[symbolUpper] || underlyingSecId || defaultSecId;

        // 2. Update Index LTP stats from index ticks
        if (prices[indexSecId]) {
          const indexPrice = prices[indexSecId];
          setIdxLtp(indexPrice);
          const indexOhlc = msg.ohlc?.[indexSecId];
          if (indexOhlc && indexOhlc.high !== undefined && indexOhlc.high > 0) {
            setIdxHigh(indexOhlc.high);
          } else {
            setIdxHigh(prev => (prev <= 0 || indexPrice > prev) ? indexPrice : prev);
          }
          if (indexOhlc && indexOhlc.low !== undefined && indexOhlc.low > 0) {
            setIdxLow(indexOhlc.low);
          } else {
            setIdxLow(prev => (prev <= 0 || indexPrice < prev) ? indexPrice : prev);
          }
          if (indexOhlc && indexOhlc.close !== undefined && indexOhlc.close > 0) {
            const closeVal = indexOhlc.close;
            if (indexPrice > 0 && Math.abs(indexPrice - closeVal) / closeVal <= 0.15) {
              setIdxClose(closeVal);
            }
          }
          if (onLtpUpdateRef.current) {
            const calculatedHigh = (indexOhlc && indexOhlc.high > 0) ? indexOhlc.high : (indexPrice * 1.005);
            const calculatedLow = (indexOhlc && indexOhlc.low > 0) ? indexOhlc.low : (indexPrice * 0.995);
            onLtpUpdateRef.current(indexPrice, calculatedHigh, calculatedLow);
          }
        }

        // 3. Resolve active chart symbol Security ID
        let activeSecId = null;
        if (chartSecurityId) {
          activeSecId = String(chartSecurityId);
        } else {
          activeSecId = indexSecId;
        }

        // 4. Update active chart LTP (drives candlestick updates)
        if (activeSecId && prices[activeSecId]) {
          const lastPrice = prices[activeSecId];
          setLtp(lastPrice);
          const activeOhlc = msg.ohlc?.[activeSecId];
          if (activeOhlc && activeOhlc.high !== undefined && activeOhlc.high > 0) {
            setHigh(activeOhlc.high);
          } else {
            setHigh(prev => (prev <= 0 || lastPrice > prev) ? lastPrice : prev);
          }
          if (activeOhlc && activeOhlc.low !== undefined && activeOhlc.low > 0) {
            setLow(activeOhlc.low);
          } else {
            setLow(prev => (prev <= 0 || lastPrice < prev) ? lastPrice : prev);
          }
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [symbol, chartSecurityId, activeBroker, underlyingSecId]);

  // Fetch historical candlestick data (triggered reload)
  // Uses a `cancelled` flag to prevent stale responses from overwriting current data
  // when the user rapidly switches symbols or intervals. Without this guard, a slow
  // request for the previous symbol could resolve after the new one, corrupting the chart.
  useEffect(() => {
    if (!activeBroker || !activeChartSymbol) return;

    let cancelled = false;

    const fetchHistoricalCandles = async () => {
      try {
        console.log('CHARTWIDGET: Fetching historical candlestick data for symbol:', activeChartSymbol, 'interval:', selectedInterval, 'securityId:', chartSecurityId);
        const queryParams = new URLSearchParams();
        queryParams.append('interval', selectedInterval);
        if (chartSecurityId) {
          queryParams.append('security_id', chartSecurityId);
        }
        queryParams.append('t', Date.now().toString());
        const response = await api.get(`/api/v1/brokers/${activeBroker.id}/charts/historical/${encodeURIComponent(activeChartSymbol)}?${queryParams.toString()}`);

        // Guard: if the symbol/interval changed while this request was in flight,
        // discard the response to prevent stale data from overwriting the current chart.
        if (cancelled) return;

        if (response.success && response.data) {
          setCandlesData(response.data);
          currentCandleRef.current = null;
          if (refreshKey > 0) {
            setChartDataRefreshKey(prev => prev + 1);
          }
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Error fetching historical candlestick data:', err);
      }
    };

    fetchHistoricalCandles();

    return () => {
      cancelled = true;
    };
  }, [symbol, chartSymbol, chartSecurityId, activeBroker?.id, refreshKey, selectedInterval]);

  // Fetch real-time market data for the index with fallback polling
  useEffect(() => {
    if (!activeBroker) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setLtp(0);
      setHigh(0);
      setLow(0);
      setIdxLtp(0);
      setIdxHigh(0);
      setIdxLow(0);
      /* eslint-enable react-hooks/set-state-in-effect */
      if (onLtpUpdate) onLtpUpdate(0, 0, 0);
      return;
    }

    console.log('CHARTWIDGET: Starting market data fetch. Active chart symbol:', activeChartSymbol, 'securityId:', chartSecurityId, 'Index symbol:', symbol);

    const wsSymbol = activeChartSymbol;
    const mcxSymbols = ['CRUDEOIL', 'GOLD'];
    const bseSymbols = ['SENSEX', 'BANKEX'];
    const exchangeSegment = mcxSymbols.includes(symbol) ? 'MCX' : bseSymbols.includes(symbol) ? 'BSE' : 'NSE';

    const idxWsSymbol = symbol === 'SENSEX' ? 'SENSEX' : symbol;
    const idxExchangeSegment = mcxSymbols.includes(symbol) ? 'MCX' : bseSymbols.includes(symbol) ? 'BSE' : 'NSE';

    // 1. Fetch initial index data via REST API for Index LTP Console
    const fetchInitialIndexData = async () => {
      try {
        const url = `/api/v1/brokers/${activeBroker.id}/market-quote/${idxExchangeSegment}/${encodeURIComponent(idxWsSymbol)}`;
        const response = await api.get(url);
        if (response.success && response.last_price) {
          const lastPrice = parseFloat(response.last_price);
          setIdxLtp(lastPrice);

          let calculatedHigh = lastPrice * 1.005;
          let calculatedLow = lastPrice * 0.995;
          if (response.ohlc && response.ohlc.high !== undefined && response.ohlc.low !== undefined) {
            calculatedHigh = parseFloat(response.ohlc.high);
            calculatedLow = parseFloat(response.ohlc.low);
            setIdxHigh(calculatedHigh);
            setIdxLow(calculatedLow);
          } else {
            const change = parseFloat(response.change || 0);
            const changeAmt = Math.abs(change);
            calculatedHigh = changeAmt > 0 ? (lastPrice + changeAmt * 2) : (lastPrice * 1.005);
            calculatedLow = changeAmt > 0 ? (lastPrice - changeAmt * 2) : (lastPrice * 0.995);
            setIdxHigh(calculatedHigh);
            setIdxLow(calculatedLow);
          }

          let prevCloseVal = 0;
          if (response.ohlc && response.ohlc.close !== undefined && parseFloat(response.ohlc.close) > 0) {
            prevCloseVal = parseFloat(response.ohlc.close);
          } else if (response.change !== undefined && response.change !== null) {
            prevCloseVal = lastPrice - parseFloat(response.change);
          }
          if (prevCloseVal > 0) {
            setIdxClose(prevCloseVal);
          }

          // If no option is selected, index is the active chart, so sync active chart values
          if (!chartSymbol) {
            setLtp(lastPrice);
            setHigh(calculatedHigh);
            setLow(calculatedLow);
          }

          // Always update the parent page's index LTP
          if (onLtpUpdate) onLtpUpdate(lastPrice, calculatedHigh, calculatedLow);
        }
      } catch (err) {
        console.error('Error fetching initial index ltp:', err);
      }
    };

    // 2. Fetch initial active chart quote (only if it's an option chart)
    const fetchInitialActiveData = async () => {
      try {
        const queryParams = new URLSearchParams();
        if (chartSecurityId) {
          queryParams.append('security_id', chartSecurityId);
        }
        const url = `/api/v1/brokers/${activeBroker.id}/market-quote/${exchangeSegment}/${encodeURIComponent(wsSymbol)}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
        const response = await api.get(url);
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
        }
      } catch (err) {
        console.error('Error fetching initial active chart quote:', err);
        setLtp(0);
        setHigh(0);
        setLow(0);
      }
    };

    fetchInitialIndexData();
    if (chartSymbol) {
      fetchInitialActiveData();
    }

    // Fallback polling loop (only updates if WebSocket is not connected)
    let interval = null;
    const startPolling = () => {
      const pollData = async () => {
        // Skip polling if WebSocket is successfully feeding live data.
        // Use ref (not state) to avoid stale closure — the interval callback
        // captured the old isConnected value and never polled even when WS died.
        // Also check tick recency: if WS is "connected" but no ticks have arrived
        // in 15 seconds, the feed has stalled and we should poll as a fallback.
        const ticksAreFlowing = lastWsTickRef.current > 0 && (Date.now() - lastWsTickRef.current) < 15000;
        if (isConnectedRef.current && ticksAreFlowing) return;

        // A. Poll Index quote
        try {
          const response = await api.get(`/api/v1/brokers/${activeBroker.id}/market-quote/${idxExchangeSegment}/${encodeURIComponent(idxWsSymbol)}`);
          if (response.success && response.last_price) {
            const lastPrice = parseFloat(response.last_price);
            setIdxLtp(lastPrice);

            let calculatedHigh = lastPrice * 1.005;
            let calculatedLow = lastPrice * 0.995;
            if (response.ohlc && response.ohlc.high !== undefined && response.ohlc.low !== undefined) {
              calculatedHigh = parseFloat(response.ohlc.high);
              calculatedLow = parseFloat(response.ohlc.low);
              setIdxHigh(calculatedHigh);
              setIdxLow(calculatedLow);
            } else {
              const change = parseFloat(response.change || 0);
              const changeAmt = Math.abs(change);
              calculatedHigh = changeAmt > 0 ? (lastPrice + changeAmt * 2) : (lastPrice * 1.005);
              calculatedLow = changeAmt > 0 ? (lastPrice - changeAmt * 2) : (lastPrice * 0.995);
              setIdxHigh(calculatedHigh);
              setIdxLow(calculatedLow);
            }

            if (response.ohlc && response.ohlc.close !== undefined) {
              setIdxClose(parseFloat(response.ohlc.close));
            }

            // If no option is selected, index is the active chart, so sync active chart values
            if (!chartSymbol) {
              setLtp(lastPrice);
              setHigh(calculatedHigh);
              setLow(calculatedLow);
            }

            // Always update parent page's index LTP
            if (onLtpUpdate) onLtpUpdate(lastPrice, calculatedHigh, calculatedLow);
          }
        } catch (err) {
          console.error('Error polling index quote:', err);
        }

        // B. Poll Option quote (only if option chart is open)
        if (chartSymbol) {
          try {
            const queryParams = new URLSearchParams();
            if (chartSecurityId) {
              queryParams.append('security_id', chartSecurityId);
            }
            const url = `/api/v1/brokers/${activeBroker.id}/market-quote/${exchangeSegment}/${encodeURIComponent(wsSymbol)}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
            const response = await api.get(url);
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
            }
          } catch (err) {
            console.error('Error polling option quote:', err);
          }
        }
      };
      // Fallback poll only runs when WebSocket is down (15s to avoid Dhan rate limits)
      const pollTime = isIndianMarketOpen(symbol) ? 15000 : 30000;
      interval = setInterval(pollData, pollTime);
    };

    startPolling();

    return () => {
      console.log('CHARTWIDGET: Clearing market data polling interval');
      if (interval) clearInterval(interval);
    };
    // NOTE: isConnected intentionally excluded — we use isConnectedRef inside
    // the interval to avoid re-creating the polling loop on every WS toggle.
  }, [symbol, chartSymbol, chartSecurityId, isDhanActive, activeBroker?.id]);

  // Heartbeat watchdog: detect stale data feed and force recovery
  useEffect(() => {
    if (!activeBroker) return;

    const STALE_THRESHOLD_MS = 10000; // 10 seconds without a tick = stale
    const watchdog = setInterval(() => {
      if (!isIndianMarketOpen(symbol)) return;
      if (!isConnectedRef.current) return; // already in polling mode

      const elapsed = Date.now() - lastWsTickRef.current;
      if (lastWsTickRef.current > 0 && elapsed > STALE_THRESHOLD_MS) {
        console.warn(`[CHARTWIDGET WATCHDOG] No tick data for ${(elapsed / 1000).toFixed(1)}s — forcing recovery`);
        // Mark as disconnected so polling fallback kicks in immediately
        isConnectedRef.current = false;
        setIsConnected(false);
        // Force a historical data refresh
        setRefreshKey(prev => prev + 1);
      }
    }, 5000);

    return () => clearInterval(watchdog);
  }, [activeBroker?.id]);

  // Real-time tick update to both inline and fullscreen charts
  useEffect(() => {
    if (ltp > 0 && candlesData.length > 0) {
      // Sanity check: reject LTP values that are wildly out of range compared to the
      // last historical candle. This prevents cross-contamination when the WebSocket
      // briefly delivers index prices (~58,000) while the chart is loaded with option
      // prices (~900), which would corrupt the candle high/close and stretch the Y-axis
      // making the chart render as a flat line.
      const lastCandle = candlesData[candlesData.length - 1];
      if (lastCandle && lastCandle.close > 0) {
        const ratio = ltp / lastCandle.close;
        if (ratio > 5 || ratio < 0.2) {
          return;
        }
      }

      const isIntraday = ['3m', '5m', '10m', '1h'].includes(selectedInterval);
      let updatedCandle;

      if (isIntraday) {
        // Map interval string to minutes for getBucketTime
        const intervalMinutesMap = { '3m': 3, '5m': 5, '10m': 10, '1h': 60 };
        const timeframeMinutes = intervalMinutesMap[selectedInterval] || 5;

        // Shift by +5:30 (+19800s) to align with IST — matches backend's shifted timestamps
        const nowSec = Math.floor(Date.now() / 1000) + 19800;

        // Build a tick object for the aggregator
        const tick = { price: ltp, timestamp: nowSec, volume: 0 };

        // Seed from the last historical candle if it matches the current bucket,
        // otherwise let aggregateTick create a fresh candle
        let seedCandle = currentCandleRef.current;
        if (!seedCandle && lastCandle && lastCandle.time === getBucketTime(nowSec, timeframeMinutes)) {
          seedCandle = { ...lastCandle, volume: lastCandle.volume ?? 0 };
        }

        updatedCandle = aggregateTick(seedCandle, tick, timeframeMinutes);
      } else {
        // Non-intraday: daily/weekly/monthly use date strings (supported by Lightweight Charts)
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');

        let timeKey = `${year}-${month}-${day}`;
        if (selectedInterval === '1W') {
          const dt = new Date(year, now.getMonth(), now.getDate());
          const dayOfWeek = dt.getDay();
          const diff = dt.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
          const monday = new Date(dt.setDate(diff));
          timeKey = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
        } else if (selectedInterval === '1M') {
          timeKey = `${year}-${month}-01`;
        } else if (selectedInterval === '1Y') {
          timeKey = `${year}-01-01`;
        }

        // Manual aggregation for date-string keyed candles (getBucketTime only works with numeric seconds)
        let open, high, low;
        const close = ltp;

        if (currentCandleRef.current && currentCandleRef.current.time === timeKey) {
          open = currentCandleRef.current.open;
          high = Math.max(currentCandleRef.current.high, ltp);
          low = Math.min(currentCandleRef.current.low, ltp);
        } else if (lastCandle && lastCandle.time === timeKey) {
          open = lastCandle.open;
          high = Math.max(lastCandle.high, ltp);
          low = Math.min(lastCandle.low, ltp);
        } else {
          open = ltp;
          high = ltp;
          low = ltp;
        }

        updatedCandle = { time: timeKey, open, high, low, close };
      }

      // Ensure the new candle time is >= the last historical candle time.
      // lightweight-charts throws "Cannot update oldest data" otherwise, crashing the page.
      const lastHistoricalTime = lastCandle?.time;
      if (lastHistoricalTime !== undefined && typeof lastHistoricalTime === typeof updatedCandle.time && updatedCandle.time < lastHistoricalTime) {
        updatedCandle.time = lastHistoricalTime;
      }

      currentCandleRef.current = updatedCandle;

      try {
        if (seriesRef.current) {
          seriesRef.current.update(updatedCandle);
          if (inlineHoveredTimeRef.current === null || inlineHoveredTimeRef.current === updatedCandle.time) {
            updateOHLC(updatedCandle, false);
          }
        }
        if (fullscreenSeriesRef.current) {
          fullscreenSeriesRef.current.update(updatedCandle);
          if (fullscreenHoveredTimeRef.current === null || fullscreenHoveredTimeRef.current === updatedCandle.time) {
            updateOHLC(updatedCandle, true);
          }
        }
      } catch {
        // Safety net: prevent chart library errors from crashing the React tree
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
          backgroundColor: isLight ? '#ffffff' : isTeal ? '#02262b' : '#0c0c0c',
          padding: 0
        }}
      >
        {/* Index LTP Progress Segment */}
        <IndexLtpBar
          symbol={symbol}
          ltp={idxLtp}
          low={idxLow}
          high={idxHigh}
          closePrice={idxClose}
          isPageMode={true}
        />

        {/* Primary Chart Container Card */}
        <div
          style={{
            border: 'none',
            borderRadius: '0px',
            overflow: 'hidden',
            backgroundColor: isLight ? '#ffffff' : isTeal ? '#02262b' : '#0e0e0e',
            display: 'flex',
            flexDirection: 'column',
            height: 'calc(100vh - 32px)',
            boxSizing: 'border-box',
            flexGrow: 1
          }}
        >
          <ChartHeader
            isLight={isLight}
            isTeal={isTeal}
            activeChartSymbol={activeChartSymbol}
            chartSymbol={chartSymbol}
            isSubChart={isSubChart}
            onResetChart={onResetChart}
            setIsSearchOpen={setIsSearchOpen}
            selectedInterval={selectedInterval}
            setSelectedInterval={setSelectedInterval}
            indicatorSettings={indicatorSettings}
            setIndicatorSettings={setIndicatorSettings}
            settingsPanelOpen={settingsPanelOpen}
            setSettingsPanelOpen={setSettingsPanelOpen}
            activeTool={activeTool}
            setActiveTool={setActiveTool}
            ohlc={inlineOhlc}
            onRefresh={() => setRefreshKey(prev => prev + 1)}
            isPageMode={true}
            onToggleTheme={toggleChartTheme}
          />

          {/* Lower Row: Sidebar + Canvas */}
          <div style={{ display: 'flex', flexDirection: 'row', width: '100%', height: 'calc(100vh - 32px - 36px)' }}>
            <DrawingToolbar
              activeTool={activeTool}
              setActiveTool={setActiveTool}
              isDrawingsLocked={isDrawingsLocked}
              setIsDrawingsLocked={setIsDrawingsLocked}
              handleClearAllDrawings={handleClearAllDrawings}
              isToolbarVisible={isToolbarVisible}
              setIsToolbarVisible={setIsToolbarVisible}
              isLight={isLight}
              isTeal={isTeal}
              isFullscreen={false}
            />

            {/* Chart Canvas Area with Drawing Overlay */}
            <div style={{ position: 'relative', flexGrow: 1, height: 'calc(100vh - 32px - 36px)' }}>
              <OhlcOverlay
                symbol={activeChartSymbol}
                interval={selectedInterval}
                ohlc={inlineOhlc}
                isLight={isLight}
              />

              <LightweightChart
                candlesData={candlesData}
                theme={activeTheme}
                chartDataRefreshKey={chartDataRefreshKey}
                isPageMode={true}
                height={window.innerHeight - 36}
                indicatorSettings={indicatorSettings}
                drawings={drawings}
                onAddDrawing={(newDrawing) => saveDrawings([...drawings, newDrawing])}
                onUpdateDrawing={handleUpdateDrawing}
                selectedDrawingId={selectedDrawingId}
                setSelectedDrawingId={setSelectedDrawingId}
                isDrawingsLocked={isDrawingsLocked}
                activeTool={activeTool}
                setActiveTool={setActiveTool}
                updateOHLC={(candle, hoveredTime) => updateOHLC(candle, false, hoveredTime)}
                isFullscreenMode={false}
                chartRef={chartRef}
                seriesRef={seriesRef}
                canvasRef={canvasRef}
              />
              <ChartSettingsPanel
                isOpen={settingsPanelOpen}
                onClose={() => setSettingsPanelOpen(false)}
                indicatorSettings={indicatorSettings}
                onUpdateIndicatorSettings={setIndicatorSettings}
                drawings={drawings}
                onUpdateDrawing={handleUpdateDrawing}
                onDeleteDrawing={handleDeleteDrawing}
                theme={activeTheme}
                selectedDrawingId={selectedDrawingId}
                setSelectedDrawingId={setSelectedDrawingId}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Open symbol search with '/' hotkey when chart is in view
  useEffect(() => {
    const handleHotkey = (e) => {
      // '/' key opens search, but only when no input/textarea is focused
      if (e.key === '/' && !isSearchOpen) {
        const tag = document.activeElement?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          e.preventDefault();
          setIsSearchOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleHotkey);
    return () => window.removeEventListener('keydown', handleHotkey);
  }, [isSearchOpen]);

  const handleSymbolSelect = (item) => {
    if (onSymbolChange) {
      const exchange = item.exchange || (item.symbol_name === 'SENSEX' || item.symbol_name === 'BANKEX' ? 'BSE' : 'NSE');
      onSymbolChange(item.trading_symbol || item.symbol_name, exchange, item);
    }
    setIsSearchOpen(false);
  };

  return (
    <>
      {/* 1. Index LTP Console */}
      <IndexLtpBar
        symbol={symbol}
        ltp={idxLtp}
        low={idxLow}
        high={idxHigh}
        closePrice={idxClose}
        isPageMode={false}
      />

      {/* Chart Console */}
      <div
        className="panel"
        style={{
          border: `1px solid ${isLight ? '#e2e8f0' : isTeal ? '#0f858b' : 'var(--border)'}`,
          borderRadius: '8px',
          overflow: 'hidden',
          backgroundColor: isLight ? '#ffffff' : isTeal ? '#01464e' : '#0e0e0e',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          marginBottom: '2px'
        }}
      >
        <ChartHeader
          isLight={isLight}
          isTeal={isTeal}
          activeChartSymbol={activeChartSymbol}
          chartSymbol={chartSymbol}
          isSubChart={isSubChart}
          onResetChart={onResetChart}
          setIsSearchOpen={setIsSearchOpen}
          selectedInterval={selectedInterval}
          setSelectedInterval={setSelectedInterval}
          indicatorSettings={indicatorSettings}
          setIndicatorSettings={setIndicatorSettings}
          settingsPanelOpen={settingsPanelOpen}
          setSettingsPanelOpen={setSettingsPanelOpen}
          activeTool={activeTool}
          setActiveTool={setActiveTool}
          ohlc={inlineOhlc}
          onRefresh={() => setRefreshKey(prev => prev + 1)}
          onPopout={() => {
            window.open(`/chart?symbol=${encodeURIComponent(activeChartSymbol)}&interval=${selectedInterval}${chartSecurityId ? `&security_id=${chartSecurityId}` : ''}`, '_blank');
          }}
          onFullscreenToggle={() => setIsFullscreen(true)}
          onToggleTheme={toggleChartTheme}
        />

        {/* Lower Row: Sidebar + Canvas */}
        <div style={{ display: 'flex', flexDirection: 'row', width: '100%', height: '300px', position: 'relative' }}>
          <DrawingToolbar
            activeTool={activeTool}
            setActiveTool={setActiveTool}
            isDrawingsLocked={isDrawingsLocked}
            setIsDrawingsLocked={setIsDrawingsLocked}
            handleClearAllDrawings={handleClearAllDrawings}
            isToolbarVisible={isToolbarVisible}
            setIsToolbarVisible={setIsToolbarVisible}
            isLight={isLight}
            isTeal={isTeal}
            isFullscreen={false}
          />

          {/* Chart Canvas Area with Drawing Overlay */}
          <div style={{ position: 'relative', flexGrow: 1, height: '300px', overflow: 'hidden', borderBottomRightRadius: '7px', borderBottomLeftRadius: isToolbarVisible ? '0px' : '7px' }}>
            <OhlcOverlay
              symbol={activeChartSymbol}
              interval={selectedInterval}
              ohlc={inlineOhlc}
              isLight={isLight}
            />

              <LightweightChart
               candlesData={candlesData}
               theme={activeTheme}
               chartDataRefreshKey={chartDataRefreshKey}
               isPageMode={false}
              height={300}
              indicatorSettings={indicatorSettings}
              drawings={drawings}
              onAddDrawing={(newDrawing) => saveDrawings([...drawings, newDrawing])}
              onUpdateDrawing={handleUpdateDrawing}
              onDeleteDrawing={handleDeleteDrawing}
              onReorderDrawings={saveDrawings}
              selectedDrawingId={selectedDrawingId}
              setSelectedDrawingId={setSelectedDrawingId}
              isDrawingsLocked={isDrawingsLocked}
              activeTool={activeTool}
              setActiveTool={setActiveTool}
              updateOHLC={(candle, hoveredTime) => updateOHLC(candle, false, hoveredTime)}
              isFullscreenMode={false}
              chartRef={chartRef}
              seriesRef={seriesRef}
              canvasRef={canvasRef}
            />
            <ChartSettingsPanel
              isOpen={settingsPanelOpen}
              onClose={() => setSettingsPanelOpen(false)}
              indicatorSettings={indicatorSettings}
              onUpdateIndicatorSettings={setIndicatorSettings}
              drawings={drawings}
              onUpdateDrawing={handleUpdateDrawing}
              onDeleteDrawing={handleDeleteDrawing}
              theme={activeTheme}
              selectedDrawingId={selectedDrawingId}
              setSelectedDrawingId={setSelectedDrawingId}
            />
          </div>
        </div>
      </div>

      {/* 3. Trading Actions Console */}
      <TradingConsole
        symbol={symbol}
        activeBroker={activeBroker}
        expiry={expiry}
        expiries={expiries}
        globalMTM={globalMTM}
        isMtmLocked={isMtmLocked}
        mtmTarget={mtmTarget}
        mtmLoss={mtmLoss}
        setIsMtmModalOpen={setIsMtmModalOpen}
        onCloseAllPositions={onCloseAllPositions}
        onCancelAllOrders={onCancelAllOrders}
        onSelectOption={onSelectOption}
      />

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
            backgroundColor: isLight ? '#ffffff' : isTeal ? '#02262b' : '#0c0c0c',
            zIndex: 999999
          }}
        >
          <ChartHeader
            isLight={isLight}
            isTeal={isTeal}
            activeChartSymbol={activeChartSymbol}
            chartSymbol={chartSymbol}
            isSubChart={isSubChart}
            onResetChart={onResetChart}
            setIsSearchOpen={setIsSearchOpen}
            selectedInterval={selectedInterval}
            setSelectedInterval={setSelectedInterval}
            indicatorSettings={indicatorSettings}
            setIndicatorSettings={setIndicatorSettings}
            settingsPanelOpen={settingsPanelOpen}
            setSettingsPanelOpen={setSettingsPanelOpen}
            activeTool={activeTool}
            setActiveTool={setActiveTool}
            ohlc={fullscreenOhlc}
            onRefresh={() => setRefreshKey(prev => prev + 1)}
            isFullscreen={true}
            onFullscreenToggle={() => setIsFullscreen(false)}
            onToggleTheme={toggleChartTheme}
          />

          {/* Lower Section (Fullscreen): Sidebar + Canvas */}
          <div style={{ display: 'flex', flexDirection: 'row', width: '100vw', flexGrow: 1, overflow: 'hidden' }}>
            <DrawingToolbar
              activeTool={activeTool}
              setActiveTool={setActiveTool}
              isDrawingsLocked={isDrawingsLocked}
              setIsDrawingsLocked={setIsDrawingsLocked}
              handleClearAllDrawings={handleClearAllDrawings}
              isToolbarVisible={isToolbarVisible}
              setIsToolbarVisible={setIsToolbarVisible}
              isLight={isLight}
              isTeal={isTeal}
              isFullscreen={true}
            />

            {/* Fullscreen Chart Canvas Area with Drawing Overlay */}
            <div
              style={{
                flexGrow: 1,
                height: '100%',
                position: 'relative'
              }}
            >
              <OhlcOverlay
                symbol={activeChartSymbol}
                interval={selectedInterval}
                ohlc={fullscreenOhlc}
                isLight={isLight}
              />

              <LightweightChart
                candlesData={candlesData}
                theme={activeTheme}
                chartDataRefreshKey={chartDataRefreshKey}
                isPageMode={false}
                height={window.innerHeight}
                indicatorSettings={indicatorSettings}
                drawings={drawings}
                onAddDrawing={(newDrawing) => saveDrawings([...drawings, newDrawing])}
                onUpdateDrawing={handleUpdateDrawing}
                onDeleteDrawing={handleDeleteDrawing}
                onReorderDrawings={saveDrawings}
                selectedDrawingId={selectedDrawingId}
                setSelectedDrawingId={setSelectedDrawingId}
                isDrawingsLocked={isDrawingsLocked}
                activeTool={activeTool}
                setActiveTool={setActiveTool}
                updateOHLC={(candle, hoveredTime) => updateOHLC(candle, true, hoveredTime)}
                isFullscreenMode={true}
                chartRef={fullscreenChartRef}
                seriesRef={fullscreenSeriesRef}
                canvasRef={fullscreenCanvasRef}
              />
              <ChartSettingsPanel
                isOpen={settingsPanelOpen}
                onClose={() => setSettingsPanelOpen(false)}
                indicatorSettings={indicatorSettings}
                onUpdateIndicatorSettings={setIndicatorSettings}
                drawings={drawings}
                onUpdateDrawing={handleUpdateDrawing}
                onDeleteDrawing={handleDeleteDrawing}
                theme={activeTheme}
                selectedDrawingId={selectedDrawingId}
                setSelectedDrawingId={setSelectedDrawingId}
              />
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── Symbol Search Modal ── */}
      <SymbolSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelect={handleSymbolSelect}
        theme={activeTheme}
        activeBroker={activeBroker}
      />
    </>
  );
}

export default React.memo(ChartWidget, (prevProps, nextProps) => {
  return (
    prevProps.symbol === nextProps.symbol &&
    prevProps.chartSymbol === nextProps.chartSymbol &&
    prevProps.chartSecurityId === nextProps.chartSecurityId &&
    prevProps.globalMTM === nextProps.globalMTM &&
    prevProps.activeBroker?.id === nextProps.activeBroker?.id &&
    prevProps.expiry === nextProps.expiry &&
    prevProps.latency === nextProps.latency &&
    prevProps.expiries?.length === nextProps.expiries?.length &&
    prevProps.wsAdditionalSymbols?.length === nextProps.wsAdditionalSymbols?.length &&
    prevProps.theme === nextProps.theme &&
    prevProps.onCloseAllPositions === nextProps.onCloseAllPositions &&
    prevProps.onCancelAllOrders === nextProps.onCancelAllOrders &&
    prevProps.isLocked === nextProps.isLocked &&
    prevProps.onSelectOption === nextProps.onSelectOption &&
    prevProps.onResetChart === nextProps.onResetChart &&
    prevProps.isSubChart === nextProps.isSubChart &&
    prevProps.isMtmLocked === nextProps.isMtmLocked &&
    prevProps.mtmTarget === nextProps.mtmTarget &&
    prevProps.mtmLoss === nextProps.mtmLoss &&
    prevProps.setIsMtmModalOpen === nextProps.setIsMtmModalOpen &&
    prevProps.triggerToast === nextProps.triggerToast
  );
});
