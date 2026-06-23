import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import { isIndianMarketOpen } from '../utils/market';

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
import LimitOrderModal from '../components/terminal/LimitOrderModal';
import KillSwitchModal from '../components/terminal/KillSwitchModal';
import MtmModal from '../components/terminal/MtmModal';

// Import Custom Hooks
import { useTerminalParams } from '../hooks/terminal/useTerminalParams';
import { useTerminalDataSync } from '../hooks/terminal/useTerminalDataSync';
import { useTerminalMarketData } from '../hooks/terminal/useTerminalMarketData';
import { useTerminalWebSockets } from '../hooks/terminal/useTerminalWebSockets';
import { useTerminalTradingActions } from '../hooks/terminal/useTerminalTradingActions';
import { useTerminalSounds } from '../hooks/terminal/useTerminalSounds';

// Helper to parse option symbol components (underlying, optionType, strike) for matching
const parseSymbolComponents = (sym) => {
  if (!sym) return null;
  const upper = sym.toUpperCase().trim();

  // 1. Detect option type
  let optionType = null;
  let strike = null;

  // Support Zebu format: e.g. NIFTY30JUN26C23850 or NIFTY30JUN26P23850
  const zebuMatch = upper.match(/([CP])(\d+)$/);
  if (zebuMatch) {
    optionType = zebuMatch[1] === 'C' ? 'CE' : 'PE';
    strike = parseFloat(zebuMatch[2]);
  } else if (upper.endsWith('CE') || upper.includes(' CE ') || upper.includes('-CE') || upper.includes(' CE')) {
    optionType = 'CE';
  } else if (upper.endsWith('PE') || upper.includes(' PE ') || upper.includes('-PE') || upper.includes(' PE')) {
    optionType = 'PE';
  }

  // 2. Extract underlying index/stock/commodity
  let underlying = null;
  const underlyings = ['BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTY', 'SENSEX', 'BANKEX', 'CRUDEOIL', 'GOLD'];
  for (const u of underlyings) {
    if (upper.includes(u)) {
      underlying = u;
      break;
    }
  }
  if (!underlying) {
    underlying = upper.split(/[- ]/)[0];
  }

  // 3. Extract strike price (numeric) if it's an option
  if (optionType && strike === null) {
    const parts = upper.replace(/-/g, ' ').split(/\s+/);
    const cePeIdx = parts.findIndex(p => p === optionType || p.endsWith(optionType));
    if (cePeIdx > 0) {
      const potentialStrikeStr = parts[cePeIdx - 1].replace(/[^0-9.]/g, '');
      const potentialStrike = parseFloat(potentialStrikeStr);
      if (!isNaN(potentialStrike)) {
        strike = potentialStrike;
      }
    }

    // Fallback: try to find a number >= 100
    if (strike === null) {
      const numbers = upper.match(/\d+(\.\d+)?/g);
      if (numbers) {
        for (let i = numbers.length - 1; i >= 0; i--) {
          const num = parseFloat(numbers[i]);
          if (num >= 100) {
            strike = num;
            break;
          }
        }
      }
    }
  }

  return { underlying, optionType, strike };
};

// Helper to check if two option symbols are equivalent regardless of formatting differences
const matchSymbols = (sym1, sym2) => {
  if (!sym1 || !sym2) return false;
  const p1 = parseSymbolComponents(sym1);
  const p2 = parseSymbolComponents(sym2);
  if (!p1 || !p2) return false;

  if (p1.optionType && p2.optionType) {
    return p1.underlying === p2.underlying &&
      p1.optionType === p2.optionType &&
      Math.abs(p1.strike - p2.strike) < 0.1;
  }

  // Fallback for non-options: match by normalized alphanumeric string
  const clean1 = sym1.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const clean2 = sym2.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return clean1 === clean2;
};

export default function TradingTerminalPage() {
  const { brokers, subscription } = useAuth();
  const location = useLocation();

  // Detect if terminal is opened in paper trading mode
  const isPaper = new URLSearchParams(location.search).get('mode') === 'paper';

  // Selected broker state
  const [selectedBrokerId, setSelectedBrokerId] = useState(() => localStorage.getItem('touchx_selected_broker_id') || '');

  // Only show brokers with active tokens in the terminal, sorted by last started (token_generated_at) first
  const activeBrokers = [...brokers]
    .filter(b => b.status === 'active')
    .sort((a, b) => {
      const timeA = a.token_generated_at ? new Date(a.token_generated_at).getTime() : 0;
      const timeB = b.token_generated_at ? new Date(b.token_generated_at).getTime() : 0;
      return timeB - timeA;
    });

  // Track the last generated token timestamp to auto-select the newest started broker
  const lastGeneratedRef = useRef('');

  useEffect(() => {
    if (activeBrokers.length > 0) {
      const topBroker = activeBrokers[0];
      const topTimestamp = topBroker.token_generated_at || '';

      // If a broker just started (has a new token generated timestamp), select it
      if (topTimestamp && topTimestamp !== lastGeneratedRef.current) {
        setSelectedBrokerId(topBroker.id);
        lastGeneratedRef.current = topTimestamp;
      } else if (!selectedBrokerId || !activeBrokers.some(b => b.id === selectedBrokerId)) {
        // Fallback for initial load or if the stored broker is no longer active
        setSelectedBrokerId(topBroker.id);
      }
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
  const [theme, setTheme] = useState(() => localStorage.getItem('touchx_theme') || 'light');

  const toggleTheme = () => {
    setTheme(prev => {
      const next = prev === 'dark' ? 'light' : prev === 'light' ? 'teal' : 'dark';
      localStorage.setItem('touchx_theme', next);
      return next;
    });
  };

  const isBrokerActive = selectedBroker &&
    (selectedBroker.brokerName?.toLowerCase() === 'dhan' ||
      selectedBroker.brokerName?.toLowerCase() === 'zerodha' ||
      selectedBroker.brokerName?.toLowerCase() === 'upstox' ||
      selectedBroker.brokerName?.toLowerCase() === 'angelone' ||
      selectedBroker.brokerName?.toLowerCase() === 'angel one' ||
      selectedBroker.brokerName?.toLowerCase() === 'zebu' ||
      selectedBroker.brokerName?.toLowerCase() === 'fyers' ||
      selectedBroker.broker_name?.toLowerCase() === 'dhan' ||
      selectedBroker.broker_name?.toLowerCase() === 'zerodha' ||
      selectedBroker.broker_name?.toLowerCase() === 'upstox' ||
      selectedBroker.broker_name?.toLowerCase() === 'angelone' ||
      selectedBroker.broker_name?.toLowerCase() === 'angel one' ||
      selectedBroker.broker_name?.toLowerCase() === 'zebu' ||
      selectedBroker.broker_name?.toLowerCase() === 'fyers') &&
    selectedBroker.status === 'active';

  // 1. Terminal parameters and Lot Size State
  const {
    exchange, setExchange,
    symbol, setSymbol,
    expiry, setExpiry,
    qty, setQty,
    segment, setSegment,
    product, setProduct,
    orderType, setOrderType,
    riskProtect, setRiskProtect,
    riskProtectEnabled, setRiskProtectEnabled,
    entryZone, setEntryZone,
    lotSize
  } = useTerminalParams(selectedBrokerId);

  // Option charting state variables
  const [chartSymbol, setChartSymbol] = useState(null);
  const [chartSecurityId, setChartSecurityId] = useState(null);

  // Dynamically resolved underlying security ID
  const [underlyingSecId, setUnderlyingSecId] = useState('13');

  useEffect(() => {
    let active = true;
    const fetchSymbolInfo = async () => {
      try {
        const brokerId = localStorage.getItem('touchx_selected_broker_id');
        const brokerIdParam = brokerId ? `&broker_id=${encodeURIComponent(brokerId)}` : '';
        const res = await api.get(`/api/v1/brokers/instruments/info?exchange=${exchange}&symbol=${symbol}${brokerIdParam}`);
        if (active && res.success && res.info && res.info.security_id) {
          setUnderlyingSecId(res.info.security_id);
        }
      } catch (err) {
        console.warn('Failed to fetch symbol info:', err);
      }
    };
    if (symbol && exchange) {
      fetchSymbolInfo();
    }
    return () => { active = false; };
  }, [exchange, symbol, selectedBrokerId]);

  const [latencyStats, setLatencyStats] = useState({
    processTime: 0, transitTime: 0, renderTime: 0, totalTime: 0,
    providerToBackend: 0, backendProcessing: 0, backendToFrontend: 0, frontendRender: 0
  });
  const [notifications, setNotifications] = useState([]);

  // Trigger quick toast alert
  const triggerToast = useCallback((message, type = 'success') => {
    let safeMessage = message;
    if (typeof message !== 'string') {
      if (message instanceof Error) {
        safeMessage = message.message || String(message);
      } else if (message && typeof message === 'object') {
        safeMessage = message.detail || message.message || message.msg || JSON.stringify(message);
      } else {
        safeMessage = String(message || 'Unknown error');
      }
    }
    const id = Math.random().toString();
    setNotifications(prev => [...prev, { id, message: safeMessage, type }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 3500);
  }, []);

  useEffect(() => {
    if (location.state?.toastMessage) {
      triggerToast(location.state.toastMessage, location.state.toastType || 'success');
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  // 2. REST Data Fetching Sync
  const {
    orders, setOrders,
    trades, setTrades,
    positions, setPositions,
    holdings, setHoldings,
    funds, setFunds,
    basketOrders, setBasketOrders,
    loading,
    fetchTerminalData
  } = useTerminalDataSync(selectedBrokerId, triggerToast, isPaper);

  // Fetch initial terminal data when selected broker changes
  useEffect(() => {
    if (selectedBrokerId) {
      console.log('[TradingTerminalPage] Fetching initial terminal data for broker:', selectedBrokerId);
      fetchTerminalData();
    }
  }, [selectedBrokerId, fetchTerminalData]);

  // Refresh terminal data on visibility change (throttled to max once per 30 seconds to prevent Dhan 429 rate limits)
  const lastTabSyncTimeRef = useRef(0);
  useEffect(() => {
    const handleSync = () => {
      if (document.visibilityState === 'visible' && selectedBrokerId) {
        const now = Date.now();
        if (now - lastTabSyncTimeRef.current > 30000) {
          lastTabSyncTimeRef.current = now;
          console.log('[TradingTerminalPage] Tab became visible. Syncing terminal data...');
          fetchTerminalData();
        }
      }
    };
    document.addEventListener('visibilitychange', handleSync);
    return () => {
      document.removeEventListener('visibilitychange', handleSync);
    };
  }, [selectedBrokerId, fetchTerminalData]);


  // 3. Option Chain & Market Data Sync
  const isDhanActive = selectedBroker &&
    (selectedBroker.brokerName?.toLowerCase() === 'dhan' ||
      selectedBroker.brokerName?.toLowerCase() === 'zerodha' ||
      selectedBroker.brokerName?.toLowerCase() === 'upstox' ||
      selectedBroker.brokerName?.toLowerCase() === 'angelone' ||
      selectedBroker.brokerName?.toLowerCase() === 'angel one' ||
      selectedBroker.brokerName?.toLowerCase() === 'zebu' ||
      selectedBroker.brokerName?.toLowerCase() === 'fyers' ||
      selectedBroker.brokerName?.toLowerCase() === 'kotakneo' ||
      selectedBroker.brokerName?.toLowerCase() === 'kotak neo' ||
      selectedBroker.broker_name?.toLowerCase() === 'dhan' ||
      selectedBroker.broker_name?.toLowerCase() === 'zerodha' ||
      selectedBroker.broker_name?.toLowerCase() === 'upstox' ||
      selectedBroker.broker_name?.toLowerCase() === 'angelone' ||
      selectedBroker.broker_name?.toLowerCase() === 'angel one' ||
      selectedBroker.broker_name?.toLowerCase() === 'zebu' ||
      selectedBroker.broker_name?.toLowerCase() === 'fyers' ||
      selectedBroker.broker_name?.toLowerCase() === 'kotakneo' ||
      selectedBroker.broker_name?.toLowerCase() === 'kotak neo') &&
    selectedBroker.status === 'active';
  const {
    expiriesList,
    optionChainData, setOptionChainData,
    isOptionChainLoading,
    resolvedFuturesContract
  } = useTerminalMarketData(symbol, expiry, setExpiry, selectedBrokerId, isDhanActive, triggerToast, segment);

  // 4. WebSocket live updates subscription (TickEngine)
  const {
    callStrike, setCallStrike,
    putStrike, setPutStrike,
    callSecurityId,
    putSecurityId,
    callLtp,
    putLtp,
    callHigh,
    callLow,
    putHigh,
    putLow,
    indexLtp, setIndexLtp,
    indexHigh, setIndexHigh,
    indexLow, setIndexLow,
    wsConnected,
    wsReconnecting,
    additionalWsSymbols,
    lastTickTimeRef
  } = useTerminalWebSockets({
    selectedBroker,
    selectedBrokerId,
    isBrokerActive: isBrokerActive,
    symbol,
    expiry,
    exchange,
    underlyingSecId,
    positions, setPositions,
    orders, setOrders,
    holdings, setHoldings,
    setFunds,
    setTrades,
    optionChainData, setOptionChainData,
    fetchTerminalData,
    setLatencyStats,
    chartSymbol,
    chartSecurityId,
    isPaper,
    segment,
    resolvedFuturesContract,
    triggerToast
  });

  // 5. Sound alerts for order book status & closed positions
  useTerminalSounds(orders, positions);

  const [oneTouch, setOneTouch] = useState(() => localStorage.getItem('touchx_one_touch') === 'true');
  const [isKillSwitchActive, setIsKillSwitchActive] = useState(() => {
    return localStorage.getItem('touchx_kill_switch_active_date') === new Date().toDateString();
  });
  const handleSelectOption = React.useCallback((idxSymbol, strikePrice, optionType, optionExpiry, securityId) => {
    const optSymbol = optionType === 'FUT' ? idxSymbol : `${idxSymbol} ${strikePrice} ${optionType}`;
    setChartSymbol(optSymbol);
    setChartSecurityId(securityId);

    if (optionExpiry) {
      setExpiry(optionExpiry);
    }

    const strikeName = `${strikePrice} ${optionType}`;
    if (optionType === 'CE') {
      setCallStrike(strikeName);
    } else if (optionType === 'PE') {
      setPutStrike(strikeName);
    }
  }, [setExpiry, setCallStrike, setPutStrike]);

  const handleSelectOptionChart = React.useCallback((optSymbol, strikePrice, optionType, optionExpiry, securityId) => {
    const finalSymbol = (optionType && strikePrice)
      ? `${optSymbol} ${strikePrice} ${optionType}`
      : optSymbol;
    setChartSymbol(finalSymbol);
    setChartSecurityId(securityId);
  }, []);

  const optionChainWindowRef = useRef(null);

  const handleOpenOptionChain = useCallback(() => {
    const url = `/option-chain?symbol=${symbol}&brokerId=${selectedBroker?.id || ''}&expiry=${expiry}`;
    const width = 900;
    const height = 700;
    const left = (window.screen.width - width) / 2;
    const top = (window.screen.height - height) / 2;

    if (optionChainWindowRef.current && !optionChainWindowRef.current.closed) {
      optionChainWindowRef.current.focus();
      // Send message to update in case symbol/expiry changed
      optionChainWindowRef.current.postMessage({
        type: 'UPDATE_SYMBOL',
        symbol,
        expiry,
        expiries: expiriesList
      }, window.location.origin);
    } else {
      optionChainWindowRef.current = window.open(
        url,
        'OptionChainWindow',
        `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
      );
    }
  }, [symbol, selectedBroker?.id, expiry, expiriesList]);

  // Listen for messages from the popped-out option chain window
  useEffect(() => {
    const handleMessage = (event) => {
      if (event.origin !== window.location.origin) return;

      if (event.data && event.data.type === 'SELECT_OPTION_CHAIN_STRIKE') {
        const { symbol: idxSymbol, strike, optionType, expiry: optionExpiry, securityId } = event.data;
        handleSelectOption(idxSymbol, strike, optionType, optionExpiry, securityId);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [handleSelectOption]);

  // Synchronize symbol and expiry changes to the popped-out option chain window
  useEffect(() => {
    if (optionChainWindowRef.current && !optionChainWindowRef.current.closed) {
      optionChainWindowRef.current.postMessage({
        type: 'UPDATE_SYMBOL',
        symbol,
        expiry,
        expiries: expiriesList
      }, window.location.origin);
    }
  }, [symbol, expiry, expiriesList]);

  // Clean up opened child window on unmount
  useEffect(() => {
    return () => {
      if (optionChainWindowRef.current && !optionChainWindowRef.current.closed) {
        optionChainWindowRef.current.close();
      }
    };
  }, []);
  const [isMtmModalOpen, setIsMtmModalOpen] = useState(false);
  const [mtmTarget, setMtmTarget] = useState(() => localStorage.getItem('touchx_mtm_target') || '');
  const [mtmLoss, setMtmLoss] = useState(() => localStorage.getItem('touchx_mtm_loss') || '');
  const [isMtmLocked, setIsMtmLocked] = useState(() => localStorage.getItem('touchx_mtm_locked') === 'true');
  const [closeAllPositionsOnBreach, setCloseAllPositionsOnBreach] = useState(() => localStorage.getItem('touchx_mtm_close_all') === 'true');
  const [soundAlertOnBreach, setSoundAlertOnBreach] = useState(() => {
    const saved = localStorage.getItem('touchx_mtm_sound_alert');
    return saved !== null ? saved === 'true' : true;
  });
  const [popupAlertOnBreach, setPopupAlertOnBreach] = useState(() => localStorage.getItem('touchx_mtm_popup_alert') === 'true');
  const [ratSettingsCall, setRatSettingsCall] = useState(() => {
    const saved = localStorage.getItem('touchx_rat_settings_call');
    return saved ? JSON.parse(saved) : null;
  });
  const [ratSettingsPut, setRatSettingsPut] = useState(() => {
    const saved = localStorage.getItem('touchx_rat_settings_put');
    return saved ? JSON.parse(saved) : null;
  });

  // Reset option chart view when underlying index symbol changes
  useEffect(() => {
    setChartSymbol(null);
    setChartSecurityId(null);
  }, [symbol]);

  const handleResetChart = React.useCallback(() => {
    setChartSymbol(null);
    setChartSecurityId(null);
  }, []);

  const [feedStatus, setFeedStatus] = useState('POLLING_MODE');

  useEffect(() => {
    const checkStatus = () => {
      const now = Date.now();
      const timeSinceLastTick = now - lastTickTimeRef.current;
      const isOpen = isIndianMarketOpen(symbol);

      if (wsConnected && (lastTickTimeRef.current > 0 && timeSinceLastTick < 7000) && isOpen) {
        setFeedStatus('LIVE');
      } else if ((wsReconnecting || (!wsConnected && lastTickTimeRef.current > 0 && timeSinceLastTick < 7000)) && isOpen) {
        setFeedStatus('RECONNECTING');
      } else {
        if (!isOpen) {
          setFeedStatus('MARKET_CLOSED');
        } else {
          setFeedStatus('POLLING_MODE');
        }
      }
    };

    checkStatus();
    const interval = setInterval(checkStatus, 1000);
    return () => clearInterval(interval);
  }, [wsConnected, wsReconnecting, symbol]);

  useEffect(() => {
    localStorage.setItem('touchx_one_touch', String(oneTouch));
  }, [oneTouch]);

  useEffect(() => {
    if (ratSettingsCall) {
      localStorage.setItem('touchx_rat_settings_call', JSON.stringify(ratSettingsCall));
    } else {
      localStorage.removeItem('touchx_rat_settings_call');
    }
  }, [ratSettingsCall]);

  useEffect(() => {
    if (ratSettingsPut) {
      localStorage.setItem('touchx_rat_settings_put', JSON.stringify(ratSettingsPut));
    } else {
      localStorage.removeItem('touchx_rat_settings_put');
    }
  }, [ratSettingsPut]);

  const pendingRatProtectionsRef = useRef([]);

  // 6. Action Handlers (Placing/Exiting/Cancelling/Kill Switch)
  const {
    isLimitModalOpen, setIsLimitModalOpen,
    limitModalData, setLimitModalData,
    isKillSwitchModalOpen, setIsKillSwitchModalOpen,
    handleCreateBasket,
    handleLimitModalConfirm,
    handlePlaceOrder,
    handleAddMoreQuantity,
    handlePlaceCustomOrder,
    handleExitPosition,
    handleCloseAllPositions,
    handleCancelAllOrders,
    handleCancelOrder,
    handleKillSwitch,
    handleConfirmKillSwitch,
    handleDeleteBasket,
    handleExecuteBasket
  } = useTerminalTradingActions({
    selectedBrokerId,
    selectedBroker,
    exchange,
    orderType,
    entryZone,
    qty,
    subscription,
    symbol,
    expiry,
    optionChainData,
    fetchTerminalData,
    oneTouch,
    isKillSwitchActive,
    setIsKillSwitchActive,
    product,
    positions,
    setPositions,
    orders,
    setOrders,
    triggerToast,
    setBasketOrders,
    pendingRatProtectionsRef,
    isPaper,
    segment,
    resolvedFuturesContract
  });

  const riskTriggeredRef = useRef(false);

  // Calculate global cumulative MTM across all positions.
  // Use currentMTM (live tick-computed) when available, else fall back to pos.pnl.
  // Do NOT re-add realizedPnl + unrealizedPnl separately as pnl already = realized + unrealized.
  const globalMTM = positions.reduce(
    (sum, pos) => {
      const val = Number(pos.currentMTM ?? pos.pnl ?? 0);
      return sum + (isNaN(val) ? 0 : val);
    },
    0
  );

  const hasActivePositions = positions.some(pos => pos.qty && Number(pos.qty) !== 0);

  // Reset the risk trigger ref when there are no active positions
  useEffect(() => {
    if (!hasActivePositions && riskTriggeredRef.current) {
      riskTriggeredRef.current = false;
    }
  }, [hasActivePositions]);

  // Risk Protection logic: automatically close positions if MTM loss meets or exceeds selected risk threshold
  useEffect(() => {
    if (riskProtect === '%' || !riskProtectEnabled) return;
    const riskPercent = parseFloat(riskProtect);
    if (isNaN(riskPercent)) return;

    const hasFundsLoaded = funds && !funds._initial && (funds.available !== undefined || funds.cash !== undefined);
    const capitalAmount = hasFundsLoaded ? Number(funds.available ?? funds.cash ?? 0) : 100000;
    const threshold = (capitalAmount * riskPercent) / 100;

    if (hasActivePositions && globalMTM <= -threshold && !riskTriggeredRef.current) {
      riskTriggeredRef.current = true;
      console.log(`[RISK PROTECTION] MTM (${globalMTM}) meets/exceeds risk threshold (-${threshold}). Auto closing all positions.`);
      handleCloseAllPositions(true);
    }
  }, [riskProtect, riskProtectEnabled, funds, positions, globalMTM, hasActivePositions, handleCloseAllPositions]);

  const mtmBreachTriggeredRef = useRef(false);

  // Reset the MTM breach trigger ref when there are no active positions
  useEffect(() => {
    if (!hasActivePositions && mtmBreachTriggeredRef.current) {
      mtmBreachTriggeredRef.current = false;
    }
  }, [hasActivePositions]);

  const handleSaveMtmSettings = useCallback((target, loss, closeAll, soundAlert, popupAlert) => {
    setMtmTarget(target);
    setMtmLoss(loss);
    setIsMtmLocked(true);
    setCloseAllPositionsOnBreach(closeAll);
    setSoundAlertOnBreach(soundAlert);
    setPopupAlertOnBreach(popupAlert);

    localStorage.setItem('touchx_mtm_target', target);
    localStorage.setItem('touchx_mtm_loss', loss);
    localStorage.setItem('touchx_mtm_locked', 'true');
    localStorage.setItem('touchx_mtm_close_all', String(closeAll));
    localStorage.setItem('touchx_mtm_sound_alert', String(soundAlert));
    localStorage.setItem('touchx_mtm_popup_alert', String(popupAlert));

    setIsMtmModalOpen(false);
    triggerToast('MTM Protection targets configured successfully.', 'success');
  }, [triggerToast]);

  const handleClearMtmSettings = useCallback(() => {
    setMtmTarget('');
    setMtmLoss('');
    setIsMtmLocked(false);
    setCloseAllPositionsOnBreach(false);
    setSoundAlertOnBreach(true);
    setPopupAlertOnBreach(false);

    localStorage.removeItem('touchx_mtm_target');
    localStorage.removeItem('touchx_mtm_loss');
    localStorage.removeItem('touchx_mtm_locked');
    localStorage.removeItem('touchx_mtm_close_all');
    localStorage.removeItem('touchx_mtm_sound_alert');
    localStorage.removeItem('touchx_mtm_popup_alert');

    setIsMtmModalOpen(false);
    triggerToast('MTM Protection targets cleared.', 'info');
  }, [triggerToast]);

  // MTM protection check logic
  useEffect(() => {
    if (!isMtmLocked || !hasActivePositions || mtmBreachTriggeredRef.current) return;

    const target = parseFloat(mtmTarget);
    const loss = parseFloat(mtmLoss);

    let breached = false;
    let message = '';

    if (!isNaN(target) && mtmTarget !== '' && globalMTM >= target) {
      breached = true;
      message = `MTM Target breached: ₹${globalMTM.toFixed(2)} >= ₹${target.toFixed(2)}`;
    } else if (!isNaN(loss) && mtmLoss !== '' && globalMTM <= loss) {
      breached = true;
      message = `MTM Loss limit breached: ₹${globalMTM.toFixed(2)} <= ₹${loss.toFixed(2)}`;
    }

    if (breached) {
      mtmBreachTriggeredRef.current = true;
      console.log(`[MTM PROTECTION] ${message}`);

      if (closeAllPositionsOnBreach) {
        handleCloseAllPositions(true);
        triggerToast(`${message}. Auto-closing all positions.`, 'warning');
      }

      if (popupAlertOnBreach) {
        alert(message);
      }

      handleClearMtmSettings();
    }
  }, [globalMTM, isMtmLocked, mtmTarget, mtmLoss, closeAllPositionsOnBreach, popupAlertOnBreach, hasActivePositions, handleCloseAllPositions, handleClearMtmSettings, triggerToast]);

  // Auto-apply RAT Protection to newly opened positions
  const inFlightProtectionsRef = useRef(new Set());

  useEffect(() => {
    if (positions.length === 0 || pendingRatProtectionsRef.current.length === 0) return;

    // Clean up old stashed protections (older than 5 minutes)
    pendingRatProtectionsRef.current = pendingRatProtectionsRef.current.filter(
      p => Date.now() - p.timestamp < 300000
    );

    // Process positions sequentially to avoid race conditions with same-strike CE/PE orders.
    // Using forEach(async...) caused concurrent splices on pendingRatProtectionsRef with stale indices.
    (async () => {
      for (const pos of positions) {
        // Check if position is active/open and has no SL and Target set
        if (pos.qty > 0 && (pos.slPrice === 0 || !pos.slPrice) && (pos.targetPrice === 0 || !pos.targetPrice)) {
          // Re-read matchIdx each iteration to avoid stale indices after prior splices
          const matchIdx = pendingRatProtectionsRef.current.findIndex(p =>
            matchSymbols(pos.symbol, p.symbol)
          );

          if (matchIdx !== -1 && !inFlightProtectionsRef.current.has(pos.id)) {
            inFlightProtectionsRef.current.add(pos.id);
            const protection = pendingRatProtectionsRef.current[matchIdx];
            const { sl, target } = protection;
            console.log(`[AUTO-PROTECT] Applying RAT protection to ${pos.symbol} (ID: ${pos.id}): SL=${sl}, Target=${target}`);
            try {
              const res = await api.post(`/api/v1/trading/positions/${pos.id}/sl-target`, {
                sl_price: sl,
                target_price: target
              });
              if (res && res.success) {

                // Add the position ID to the set of RAT position IDs in localStorage
                try {
                  const saved = localStorage.getItem('touchx_rat_position_ids');
                  let ratIds = [];
                  if (saved) {
                    ratIds = JSON.parse(saved);
                  }
                  if (!ratIds.includes(pos.id)) {
                    ratIds.push(pos.id);
                    localStorage.setItem('touchx_rat_position_ids', JSON.stringify(ratIds));
                  }
                } catch (e) {
                  console.error("Failed to write to touchx_rat_position_ids:", e);
                }

                // Remove the stashed protection after applying it (index is still valid since we process sequentially)
                pendingRatProtectionsRef.current.splice(matchIdx, 1);
              } else {
                console.error("Failed to auto-apply RAT protection:", res);
              }
            } catch (err) {
              console.error("Error auto-applying RAT protection:", err);
            } finally {
              inFlightProtectionsRef.current.delete(pos.id);
            }
          }
        }
      }
      // Refresh positions once after all protections are applied
      if (pendingRatProtectionsRef.current.length === 0 || positions.some(p => p.qty > 0 && (!p.slPrice || p.slPrice === 0) && (!p.targetPrice || p.targetPrice === 0))) {
        await fetchTerminalData({ positions: true });
      }
    })();
  }, [positions, fetchTerminalData]);

  // Sync/clean up RAT position IDs in localStorage
  useEffect(() => {
    if (positions.length === 0) return;
    try {
      const saved = localStorage.getItem('touchx_rat_position_ids');
      if (saved) {
        const ratIds = JSON.parse(saved);
        const activeIds = new Set(
          positions
            .filter(p => p.qty && Number(p.qty) > 0)
            .map(p => p.id)
        );
        const cleanIds = ratIds.filter(id => activeIds.has(id));
        if (cleanIds.length !== ratIds.length) {
          localStorage.setItem('touchx_rat_position_ids', JSON.stringify(cleanIds));
        }
      }
    } catch (e) { }
  }, [positions]);


  return (
    <div className={`terminal-view theme-${theme}`}>
      <div className="app">
        {/* Scoped Collapsible Header */}
        <TerminalHeader
          theme={theme}
          toggleTheme={toggleTheme}
          brokers={activeBrokers}
          selectedBrokerId={selectedBrokerId}
          onSelectBroker={setSelectedBrokerId}
          latencyStats={latencyStats}
          feedStatus={feedStatus}
          isPaper={isPaper}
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
                borderLeft: n.type === 'danger' ? '4px solid var(--red)' : n.type === 'warning' ? '4px solid var(--warning)' : n.type === 'info' ? '4px solid var(--blue)' : '4px solid var(--green)',
                borderRadius: '6px',
                boxShadow: 'var(--shadow)',
                backdropFilter: 'blur(8px)',
                transition: 'all 0.3s ease'
              }}
            >
              <i
                className={`fa-solid ${n.type === 'danger' || n.type === 'warning' ? 'fa-triangle-exclamation' : 'fa-circle-info'}`}
                style={{
                  color: n.type === 'danger' ? 'var(--red)' : n.type === 'warning' ? 'var(--warning)' : n.type === 'info' ? 'var(--blue)' : 'var(--green)',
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
          riskProtectEnabled={riskProtectEnabled} setRiskProtectEnabled={setRiskProtectEnabled}
          entryZone={entryZone} setEntryZone={setEntryZone}
          activeBroker={selectedBroker}
          expiries={expiriesList}
          lotSize={lotSize}
          oneTouch={oneTouch}
          setOneTouch={setOneTouch}
          callStrike={callStrike}
          putStrike={putStrike}
          funds={funds}
          triggerToast={triggerToast}
          ratSettingsCall={ratSettingsCall}
          setRatSettingsCall={setRatSettingsCall}
          ratSettingsPut={ratSettingsPut}
          setRatSettingsPut={setRatSettingsPut}
        />

        {/* THREE COLUMN TRADING SPLIT */}
        <div className={`trading-split-grid ${segment === 'FUTURES' ? 'futures-layout' : ''}`}>
          {/* Column 1: Call Strike */}
          <div className="trading-split-side call-side">
            <CallStrike
              symbol={symbol}
              expiry={expiry}
              onPlaceOrder={handlePlaceOrder}
              onExit={(strike, percentage = 100) => {
                const targetSymbol = segment === 'FUTURES' ? (resolvedFuturesContract?.symbol || symbol) : `${symbol} ${strike}`;
                const matchedPos = positions.find(p => p.qty !== 0 && matchSymbols(p.symbol, targetSymbol));
                const finalLotSize = parseInt(lotSize) || 1;

                const isAllowed = (lots, pct) => {
                  if (pct >= 100) return true;
                  if (lots <= 1) return false;
                  if (lots === 2) return pct === 50;
                  if (lots === 3) return pct === 50 || pct === 75;
                  return pct === 25 || pct === 50 || pct === 75;
                };

                const getLotsToExit = (lots, pct) => {
                  if (pct >= 100) return lots;
                  if (lots === 2) {
                    if (pct === 50) return 1;
                  }
                  if (lots === 3) {
                    if (pct === 50) return 1;
                    if (pct === 75) return 2;
                  }
                  if (lots >= 4) {
                    if (pct === 25) return Math.round(lots * 0.25);
                    if (pct === 50) return Math.round(lots * 0.50);
                    if (pct === 75) return Math.round(lots * 0.75);
                  }
                  return Math.max(1, Math.round((lots * pct) / 100));
                };

                if (matchedPos) {
                  const fullQty = Math.abs(matchedPos.qty);
                  const totalLots = Math.round(fullQty / finalLotSize);
                  if (!isAllowed(totalLots, percentage)) {
                    triggerToast(`Exit ${percentage}% is not allowed for a ${totalLots}-lot position.`, 'warning');
                    return;
                  }
                  const exitLots = getLotsToExit(totalLots, percentage);
                  const desiredExitQty = exitLots * finalLotSize;
                  const adjustedPercentage = fullQty > 0 ? (desiredExitQty / fullQty) * 100 : percentage;
                  handleExitPosition(matchedPos.id, matchedPos.symbol, adjustedPercentage);
                } else {
                  const currentQty = parseInt(qty) || finalLotSize;
                  const totalLots = Math.round(currentQty / finalLotSize);
                  if (!isAllowed(totalLots, percentage)) {
                    triggerToast(`Exit ${percentage}% is not allowed for a ${totalLots}-lot quantity.`, 'warning');
                    return;
                  }
                  const exitLots = getLotsToExit(totalLots, percentage);
                  const desiredExitQty = exitLots * finalLotSize;
                  triggerToast(`No active position found. Placing market exit order (SELL) of ${desiredExitQty} qty for ${targetSymbol}...`, 'info');
                  handlePlaceOrder(strike, 'SELL', 0, { qty: desiredExitQty, orderType: 'MARKET' });
                }
              }}
              activeBroker={selectedBroker}
              optionChain={optionChainData}
              isOptionChainLoading={isOptionChainLoading}
              underlyingLtp={indexLtp}
              underlyingHigh={indexHigh}
              underlyingLow={indexLow}
              strike={callStrike}
              onChangeStrike={setCallStrike}
              liveLtp={callLtp}
              liveHigh={callHigh}
              liveLow={callLow}
              funds={funds}
              qty={qty}
              lotSize={lotSize}
              onPlaceCustomOrder={handlePlaceCustomOrder}
              triggerToast={triggerToast}
              oneTouch={oneTouch}
              setOneTouch={setOneTouch}
              ratSettings={ratSettingsCall}
              setRatSettings={setRatSettingsCall}
              onOptionChain={handleOpenOptionChain}
              onSelectChart={handleSelectOption}
              segment={segment}
              futureSymbol={resolvedFuturesContract?.symbol}
              securityId={segment === 'FUTURES' ? resolvedFuturesContract?.security_id : callSecurityId}
            />
          </div>

          {/* Column 2: Candlestick Chart Widget */}
          <div className="trading-split-center">
            <ChartWidget
              theme={theme}
              symbol={symbol}
              chartSymbol={chartSymbol}
              chartSecurityId={chartSecurityId}
              isSubChart={!!chartSymbol}
              onSelectOption={handleSelectOption}
              onResetChart={handleResetChart}
              globalMTM={globalMTM}
              positions={positions}
              onCloseAllPositions={handleCloseAllPositions}
              onCancelAllOrders={handleCancelAllOrders}
              onKillSwitch={handleKillSwitch}
              isKillSwitchActive={isKillSwitchActive}
              isMtmLocked={isMtmLocked}
              mtmTarget={mtmTarget}
              mtmLoss={mtmLoss}
              setIsMtmModalOpen={setIsMtmModalOpen}
              activeBroker={selectedBroker || activeBrokers[0] || brokers[0] || null}
              onLtpUpdate={(price, high, low) => {
                if (price && price > 0) setIndexLtp(price);
                if (high && high > 0) setIndexHigh(high);
                if (low && low > 0) setIndexLow(low);
              }}
              expiry={expiry}
              expiries={expiriesList}
              wsAdditionalSymbols={additionalWsSymbols}
              underlyingSecId={underlyingSecId}
              triggerToast={triggerToast}
              onSymbolChange={(newSymbol, newExchange, item) => {
                if (item && (item.category === 'options' || item.instrument_type === 'OP')) {
                  const underlying = item.trading_symbol.split(' ')[0];
                  setSymbol(underlying);
                  setExchange(item.exchange || 'NSE');
                  handleSelectOption(
                    underlying,
                    item.strike_price,
                    item.option_type,
                    item.expiry_date,
                    item.security_id
                  );
                } else if (item && item.category === 'futures') {
                  const underlying = (item.trading_symbol || item.symbol_name || '').split('-')[0].trim();
                  setSymbol(underlying);
                  setExchange(item.exchange || 'NSE');
                  setSegment('FUTURES');
                  if (item.expiry_date) {
                    setExpiry(item.expiry_date);
                  }
                } else {
                  setSymbol(newSymbol);
                  setExchange(newExchange);
                  if (item && item.category === 'indices') {
                    setSegment('OPTIONS');
                  }
                }
              }}
            />
          </div>

          {/* Column 3: Put Strike */}
          {segment !== 'FUTURES' && (
            <div className="trading-split-side put-side">
              <PutStrike
                symbol={symbol}
                expiry={expiry}
                onPlaceOrder={handlePlaceOrder}
                onExit={(strike, percentage = 100) => {
                  const targetSymbol = segment === 'FUTURES' ? (resolvedFuturesContract?.symbol || symbol) : `${symbol} ${strike}`;
                  const matchedPos = positions.find(p => p.qty !== 0 && matchSymbols(p.symbol, targetSymbol));
                  const finalLotSize = parseInt(lotSize) || 1;

                  const isAllowed = (lots, pct) => {
                    if (pct >= 100) return true;
                    if (lots <= 1) return false;
                    if (lots === 2) return pct === 50;
                    if (lots === 3) return pct === 50 || pct === 75;
                    return pct === 25 || pct === 50 || pct === 75;
                  };

                  const getLotsToExit = (lots, pct) => {
                    if (pct >= 100) return lots;
                    if (lots === 2) {
                      if (pct === 50) return 1;
                    }
                    if (lots === 3) {
                      if (pct === 50) return 1;
                      if (pct === 75) return 2;
                    }
                    if (lots >= 4) {
                      if (pct === 25) return Math.round(lots * 0.25);
                      if (pct === 50) return Math.round(lots * 0.50);
                      if (pct === 75) return Math.round(lots * 0.75);
                    }
                    return Math.max(1, Math.round((lots * pct) / 100));
                  };

                  if (matchedPos) {
                    const fullQty = Math.abs(matchedPos.qty);
                    const totalLots = Math.round(fullQty / finalLotSize);
                    if (!isAllowed(totalLots, percentage)) {
                      triggerToast(`Exit ${percentage}% is not allowed for a ${totalLots}-lot position.`, 'warning');
                      return;
                    }
                    const exitLots = getLotsToExit(totalLots, percentage);
                    const desiredExitQty = exitLots * finalLotSize;
                    const adjustedPercentage = fullQty > 0 ? (desiredExitQty / fullQty) * 100 : percentage;
                    handleExitPosition(matchedPos.id, matchedPos.symbol, adjustedPercentage);
                  } else {
                    const currentQty = parseInt(qty) || finalLotSize;
                    const totalLots = Math.round(currentQty / finalLotSize);
                    if (!isAllowed(totalLots, percentage)) {
                      triggerToast(`Exit ${percentage}% is not allowed for a ${totalLots}-lot quantity.`, 'warning');
                      return;
                    }
                    const exitLots = getLotsToExit(totalLots, percentage);
                    const desiredExitQty = exitLots * finalLotSize;
                    triggerToast(`No active position found. Placing market exit order (SELL) of ${desiredExitQty} qty for ${targetSymbol}...`, 'info');
                    handlePlaceOrder(strike, 'SELL', 0, { qty: desiredExitQty, orderType: 'MARKET' });
                  }
                }}
                activeBroker={selectedBroker}
                optionChain={optionChainData}
                isOptionChainLoading={isOptionChainLoading}
                underlyingLtp={indexLtp}
                underlyingHigh={indexHigh}
                underlyingLow={indexLow}
                strike={putStrike}
                onChangeStrike={setPutStrike}
                liveLtp={putLtp}
                liveHigh={putHigh}
                liveLow={putLow}
                funds={funds}
                qty={qty}
                lotSize={lotSize}
                onPlaceCustomOrder={handlePlaceCustomOrder}
                triggerToast={triggerToast}
                ratSettings={ratSettingsPut}
                setRatSettings={setRatSettingsPut}
                onOptionChain={handleOpenOptionChain}
                onSelectChart={handleSelectOption}
                segment={segment}
                futureSymbol={resolvedFuturesContract?.symbol}
                securityId={segment === 'FUTURES' ? resolvedFuturesContract?.security_id : putSecurityId}
              />
            </div>
          )}
        </div>

        {/* BOTTOM LOGS & POSITIONS TABS PORTAL */}
        <TabsPortal
          theme={theme}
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
          onCancelOrder={handleCancelOrder}
          onKillSwitch={handleKillSwitch}
          isKillSwitchActive={isKillSwitchActive}
          triggerToast={triggerToast}
          onOptionChain={handleOpenOptionChain}
          onCancelAllOrders={handleCancelAllOrders}
          onCloseAllPositions={handleCloseAllPositions}
          isPaper={isPaper}
          onSelectChart={handleSelectOptionChart}
        />

        {/* BOTTOM NOTES & DISCLAIMER */}
        <TerminalDisclaimer />
      </div>

      {/* Limit Order Confirmation Modal */}
      <LimitOrderModal
        isOpen={isLimitModalOpen}
        onClose={() => setIsLimitModalOpen(false)}
        onConfirm={handleLimitModalConfirm}
        symbol={limitModalData?.symbol || ''}
        strikeName={limitModalData?.strikeName || ''}
        expiry={limitModalData?.expiry || ''}
        ltp={
          limitModalData
            ? (limitModalData.strikeName?.includes('CE')
              ? (callLtp || limitModalData.ltp)
              : (limitModalData.strikeName?.includes('PE')
                ? (putLtp || limitModalData.ltp)
                : limitModalData.ltp))
            : 0
        }
        defaultQty={limitModalData?.qty || parseInt(qty) || 30}
        lotSize={lotSize}
        defaultTransactionType={limitModalData?.transactionType || 'BUY'}
        defaultOrderType={limitModalData?.orderType || 'LIMIT'}
        defaultEntryZone={limitModalData?.entryZone || entryZone || '%'}
        defaultProductType={product}
      />

      <KillSwitchModal
        isOpen={isKillSwitchModalOpen}
        onClose={() => setIsKillSwitchModalOpen(false)}
        onConfirm={handleConfirmKillSwitch}
        theme={theme}
      />

      <MtmModal
        isOpen={isMtmModalOpen}
        onClose={() => setIsMtmModalOpen(false)}
        theme={theme}
        mtmTarget={mtmTarget}
        mtmLoss={mtmLoss}
        closeAllPositions={closeAllPositionsOnBreach}
        soundAlert={soundAlertOnBreach}
        popupAlert={popupAlertOnBreach}
        onSave={handleSaveMtmSettings}
        onClear={handleClearMtmSettings}
      />
    </div>
  );
}
