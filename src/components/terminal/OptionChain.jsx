import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../utils/api';
import { getDeterministicValue, isIndianMarketOpen } from '../../utils/market';
import tickEngineInstance from '../../services/TickEngine';
import OptionChainToolbar from './option-chain/OptionChainToolbar';
import OptionChainTable from './option-chain/OptionChainTable';
import ColumnSettingsModal from './ColumnSettingsModal';

function OptionChain({
  symbol: initialSymbol = 'SENSEX',
  activeBroker = null,
  parentExpiry = null,
  parentExpiries = [],
  externalOpen = false,
  onExternalClose = null,
  hideButton = false,
  onSelectOption = null,
  isStandalone = false
}) {
  const [symbol, setSymbol] = useState(initialSymbol);
  const [isOpen, setIsOpen] = useState(isStandalone);

  const [callColumnLayout, setCallColumnLayout] = useState(() => {
    try {
      const saved = localStorage.getItem('touchx_option_chain_call_columns');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Failed to load call column layout:', e);
    }
    return ['oiInt', 'oiPct', 'oi', 'oiChg', 'iv', 'ltpPct', 'ltpChg', 'ltp', 'action'];
  });

  const [putColumnLayout, setPutColumnLayout] = useState(() => {
    try {
      const saved = localStorage.getItem('touchx_option_chain_put_columns');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Failed to load put column layout:', e);
    }
    return ['action', 'ltp', 'ltpChg', 'ltpPct', 'iv', 'oiChg', 'oi', 'oiPct', 'oiInt'];
  });

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsSide, setSettingsSide] = useState('CALL'); // 'CALL' | 'PUT'

  useEffect(() => {
    try {
      localStorage.setItem('touchx_option_chain_call_columns', JSON.stringify(callColumnLayout));
    } catch (e) {
      console.warn('Failed to save call column layout:', e);
    }
  }, [callColumnLayout]);

  useEffect(() => {
    try {
      localStorage.setItem('touchx_option_chain_put_columns', JSON.stringify(putColumnLayout));
    } catch (e) {
      console.warn('Failed to save put column layout:', e);
    }
  }, [putColumnLayout]);

  // Sync with initialSymbol prop
  useEffect(() => {
    setSymbol(initialSymbol);
  }, [initialSymbol]);

  // Sync with external open trigger
  useEffect(() => {
    if (isStandalone) {
      setIsOpen(true);
    } else {
      setIsOpen(externalOpen);
    }
  }, [externalOpen, isStandalone]);

  const handleClose = () => {
    setIsOpen(false);
    if (onExternalClose) onExternalClose();
  };
  const [optionChainData, setOptionChainData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [underlyingData, setUnderlyingData] = useState(null);

  const [expiries, setExpiries] = useState(parentExpiries && parentExpiries.length > 0 ? parentExpiries : []);
  const [selectedExpiry, setSelectedExpiry] = useState(parentExpiry || ''); // Default expiry
  const baselineProcessedDataRef = useRef(null);

  // Synchronize expiries and selectedExpiry state when parent props change
  useEffect(() => {
    if (parentExpiry) {
      setSelectedExpiry(parentExpiry);
    }
    if (parentExpiries && parentExpiries.length > 0) {
      setExpiries(parentExpiries);
    }
  }, [parentExpiry, parentExpiries]);

  const { activeBroker: contextActiveBroker } = useAuth();
  const resolvedBroker = activeBroker || contextActiveBroker;

  const isBrokerActive = resolvedBroker && resolvedBroker.status === 'active';
  const isDhanBroker = resolvedBroker && (
    resolvedBroker.brokerName?.toLowerCase() === 'dhan' ||
    resolvedBroker.brokerName?.toLowerCase() === 'zerodha' ||
    resolvedBroker.brokerName?.toLowerCase() === 'upstox' ||
    resolvedBroker.brokerName?.toLowerCase() === 'angelone' ||
    resolvedBroker.brokerName?.toLowerCase() === 'angel one' ||
    resolvedBroker.brokerName?.toLowerCase() === 'zebu' ||
    resolvedBroker.brokerName?.toLowerCase() === 'fyers' ||
    resolvedBroker.brokerName?.toLowerCase() === 'fivepaisa' ||
    resolvedBroker.broker_name?.toLowerCase() === 'dhan' ||
    resolvedBroker.broker_name?.toLowerCase() === 'zerodha' ||
    resolvedBroker.broker_name?.toLowerCase() === 'upstox' ||
    resolvedBroker.broker_name?.toLowerCase() === 'angelone' ||
    resolvedBroker.broker_name?.toLowerCase() === 'angel one' ||
    resolvedBroker.broker_name?.toLowerCase() === 'zebu' ||
    resolvedBroker.broker_name?.toLowerCase() === 'fyers' ||
    resolvedBroker.broker_name?.toLowerCase() === 'fivepaisa'
  );

  // Load Expiries on mount
  useEffect(() => {
    const loadExpiries = async () => {
      if (parentExpiries && parentExpiries.length > 0 && symbol === initialSymbol) {
        return; // Prioritize parent expiries list
      }
      if (!isBrokerActive || !isDhanBroker) {
        setExpiries([]);
        return;
      }
      try {
        const cleanSym = (symbol || '').replace(/\s+/g, '');
        const response = await api.get(`/api/v1/brokers/${resolvedBroker.id}/option-chain/${cleanSym}/expiries`);
        if (response.success && response.data && response.data.length > 0) {
          setExpiries(response.data);
          if (!selectedExpiry || !response.data.includes(selectedExpiry)) {
            const matchedExp = response.data.find(e => selectedExpiry && e.toLowerCase() === selectedExpiry.toLowerCase());
            setSelectedExpiry(matchedExp || response.data[0]);
          }
        } else {
          setExpiries([]);
        }
      } catch (err) {
        console.warn('Could not fetch expiries:', err);
        setExpiries([]);
      }
    };

    if (isOpen || isStandalone) {
      loadExpiries();
    }
  }, [symbol, isOpen, isStandalone, isBrokerActive, isDhanBroker, resolvedBroker?.id, parentExpiries]);

  const fetchOptionChain = useCallback(async (isBackground = false) => {
    if (!isBrokerActive) {
      setOptionChainData(null);
      setError('Please connect an active broker to view option chain details.');
      return;
    }
    if (!isDhanBroker) {
      setOptionChainData(null);
      setError('Option chain is only supported for Dhan, Zerodha, Upstox, AngelOne, Zebu, Fyers, and Fivepaisa brokers.');
      return;
    }

    if (!selectedExpiry) {
      return;
    }

    if (!isBackground) {
      setIsLoading(true);
      setError(null);
    }

    try {
      // Get option chain for the symbol and selected expiry
      const cleanSym = (symbol || '').replace(/\s+/g, '');
      const response = await api.get(`/api/v1/brokers/${resolvedBroker.id}/option-chain/${cleanSym}/${selectedExpiry}`);

      if (response.success) {
        setOptionChainData(prev => {
          if (!prev || !prev.oc || !isBackground) {
            return response.data;
          }
          const existingPricesMap = {};
          prev.oc.forEach(r => {
            if (r.ce?.security_id && r.ce.ltp > 0) existingPricesMap[String(r.ce.security_id)] = r.ce.ltp;
            if (r.pe?.security_id && r.pe.ltp > 0) existingPricesMap[String(r.pe.security_id)] = r.pe.ltp;
            if (r.ce?.trading_symbol && r.ce.ltp > 0) existingPricesMap[r.ce.trading_symbol] = r.ce.ltp;
            if (r.pe?.trading_symbol && r.pe.ltp > 0) existingPricesMap[r.pe.trading_symbol] = r.pe.ltp;
          });

          const mergedOc = (response.data?.oc || []).map(row => {
            let nextRow = { ...row };
            const ceSecStr = String(row.ce?.security_id || '');
            const peSecStr = String(row.pe?.security_id || '');
            const ceSym = row.ce?.trading_symbol || '';
            const peSym = row.pe?.trading_symbol || '';

            const liveCeLtp = existingPricesMap[ceSecStr] || existingPricesMap[ceSym];
            const livePeLtp = existingPricesMap[peSecStr] || existingPricesMap[peSym];

            if (row.ce && liveCeLtp) {
              nextRow.ce = { ...row.ce, ltp: liveCeLtp };
            }
            if (row.pe && livePeLtp) {
              nextRow.pe = { ...row.pe, ltp: livePeLtp };
            }
            return nextRow;
          });

          return { ...response.data, oc: mergedOc };
        });

        if (response.data) {
          if (!isBackground) {
            baselineProcessedDataRef.current = processOptionChainData(response.data, null, symbol, response.data.underlying_value);
          }
          setUnderlyingData({
            ltp: response.data.underlying_value || 0,
            close: response.data.underlying_close || response.data.underlying_value || 0,
            timestamp: Date.now()
          });
        }
      } else {
        throw new Error(response.message || 'Failed to fetch option chain');
      }
    } catch (err) {
      console.error('Error fetching option chain:', err);
      if (!isBackground) {
        setError(err.message || 'Failed to load option chain data');
      }
    } finally {
      if (!isBackground) {
        setIsLoading(false);
      }
    }
  }, [symbol, isBrokerActive, isDhanBroker, resolvedBroker?.id, selectedExpiry]);

  // Fetch data when symbol changes, expiry changes, or when opening the chain
  useEffect(() => {
    if (isOpen || isStandalone) {
      fetchOptionChain(false);
    }
  }, [isOpen, isStandalone, fetchOptionChain]);

  // Polling fallback for Option Chain (every 60 seconds during market hours when visible)
  useEffect(() => {
    if (!isOpen && !isStandalone) return;

    const marketOpen = isIndianMarketOpen(symbol);
    if (!marketOpen) return;

    const interval = setInterval(() => {
      if (!tickEngineInstance.isConnected) {
        fetchOptionChain(true);
      }
    }, 60000);


    return () => clearInterval(interval);
  }, [isOpen, isStandalone, fetchOptionChain, symbol]);

  const wsSymbol = symbol === 'SENSEX' ? 'SENSEX' : symbol;
  const symbolUpper = wsSymbol.toUpperCase().replace(/\s+/g, '');
  const brokerNameLower = (resolvedBroker?.brokerName || resolvedBroker?.broker_name || '').toLowerCase();

  const isZerodha = brokerNameLower === 'zerodha';
  const isZebu = brokerNameLower === 'zebu';
  const isUpstox = brokerNameLower === 'upstox';
  const isAngelOne = brokerNameLower === 'angelone' || brokerNameLower === 'angel one';
  const isFyers = brokerNameLower === 'fyers';

  let securityIdMap, defaultSecId;
  if (isZerodha) {
    securityIdMap = {
      'NIFTY': '256265', 'BANKNIFTY': '260105', 'FINNIFTY': '257801', 'MIDCPNIFTY': '288009', 'SENSEX': '265', 'BANKEX': '274441',
      'CRUDEOIL': symbolUpper === 'CRUDEOIL' && optionChainData?.underlying_security_id ? optionChainData.underlying_security_id : '256265',
      'GOLD': symbolUpper === 'GOLD' && optionChainData?.underlying_security_id ? optionChainData.underlying_security_id : '256265'
    };
    defaultSecId = '256265';
  } else if (isZebu) {
    securityIdMap = {
      'NIFTY': '26000', 'BANKNIFTY': '26009', 'FINNIFTY': '26017', 'MIDCPNIFTY': '26074', 'SENSEX': '1', 'BANKEX': '12',
      'CRUDEOIL': symbolUpper === 'CRUDEOIL' && optionChainData?.underlying_security_id ? optionChainData.underlying_security_id : '26000',
      'GOLD': symbolUpper === 'GOLD' && optionChainData?.underlying_security_id ? optionChainData.underlying_security_id : '26000'
    };
    defaultSecId = '26000';
  } else if (isUpstox) {
    securityIdMap = {
      'NIFTY': 'NSE_INDEX|Nifty 50', 'BANKNIFTY': 'NSE_INDEX|Nifty Bank', 'FINNIFTY': 'NSE_INDEX|Nifty Fin Service', 'MIDCPNIFTY': 'NSE_INDEX|NIFTY MID SELECT', 'SENSEX': 'BSE_INDEX|SENSEX', 'BANKEX': 'BSE_INDEX|BANKEX',
      'CRUDEOIL': optionChainData?.underlying_security_id || 'MCX_FO|CRUDEOIL',
      'GOLD': optionChainData?.underlying_security_id || 'MCX_FO|GOLD'
    };
    defaultSecId = 'NSE_INDEX|Nifty 50';
  } else if (isAngelOne) {
    securityIdMap = {
      'NIFTY': '99926000', 'BANKNIFTY': '99926009', 'FINNIFTY': '99926037', 'MIDCPNIFTY': '99926074', 'SENSEX': '99919000', 'BANKEX': '99919012',
      'CRUDEOIL': symbolUpper === 'CRUDEOIL' && optionChainData?.underlying_security_id ? optionChainData.underlying_security_id : '99926000',
      'GOLD': symbolUpper === 'GOLD' && optionChainData?.underlying_security_id ? optionChainData.underlying_security_id : '99926000'
    };
    defaultSecId = '99926000';
  } else if (isFyers) {
    securityIdMap = {
      'NIFTY': 'NSE:NIFTY50-INDEX', 'BANKNIFTY': 'NSE:NIFTYBANK-INDEX', 'FINNIFTY': 'NSE:FINNIFTY-INDEX', 'MIDCPNIFTY': 'NSE:MIDCPNIFTY-INDEX', 'SENSEX': 'BSE:SENSEX-INDEX', 'BANKEX': 'BSE:BANKEX-INDEX',
      'CRUDEOIL': optionChainData?.underlying_security_id || 'MCX:CRUDEOIL-INDEX',
      'GOLD': optionChainData?.underlying_security_id || 'MCX:GOLD-INDEX'
    };
    defaultSecId = 'NSE:NIFTY50-INDEX';
  } else {
    securityIdMap = {
      'NIFTY': '13', 'BANKNIFTY': '25', 'FINNIFTY': '27', 'MIDCPNIFTY': '442', 'SENSEX': '51', 'BANKEX': '69',
      'CRUDEOIL': optionChainData?.underlying_security_id || '444',
      'GOLD': optionChainData?.underlying_security_id || '445'
    };
    defaultSecId = '13';
  }
  const indexSecId = securityIdMap[symbolUpper] || optionChainData?.underlying_security_id || defaultSecId;
  const indexSecIdLower = String(indexSecId || '').toLowerCase();

  const indexSecIdLowerRef = useRef(indexSecIdLower);
  useEffect(() => {
    indexSecIdLowerRef.current = indexSecIdLower;
  }, [indexSecIdLower]);

  // Memoize subSymbols to prevent resubscriptions on option price updates
  const subSymbols = useMemo(() => {
    if (!resolvedBroker || resolvedBroker.status !== 'active') return [];

    const subSymbolsList = [];
    const isMcx = ['CRUDEOIL', 'GOLD'].includes(symbolUpper);
    const exchange = isMcx ? 'MCX' : (resolvedBroker.brokerName?.toLowerCase() === 'mcx' ? 'MCX' : (wsSymbol === 'SENSEX' || wsSymbol === 'BANKEX' ? 'BSE' : 'NSE'));

    subSymbolsList.push({
      symbol: wsSymbol,
      exchange,
      securityId: indexSecId
    });

    if (optionChainData && optionChainData.oc) {
      const spot = optionChainData.underlying_value || 0;
      let lowerDiff = 2500;
      let upperDiff = 2500;
      const symUpper = symbol.toUpperCase();
      if (symUpper.includes('NIFTY')) {
        lowerDiff = 2800;
        upperDiff = 2200;
      } else if (symUpper.includes('BANKNIFTY') || symUpper.includes('BANK NIFTY')) {
        lowerDiff = 5000;
        upperDiff = 5000;
      } else if (symUpper.includes('SENSEX')) {
        lowerDiff = 6000;
        upperDiff = 6000;
      } else {
        lowerDiff = spot * 0.12;
        upperDiff = spot * 0.10;
      }

      const minStrike = spot - lowerDiff;
      const maxStrike = spot + upperDiff;

      const optExchange = isMcx ? 'MCX' : ((wsSymbol === 'SENSEX' || wsSymbol === 'BANKEX') ? 'BFO' : 'NFO');
      optionChainData.oc.forEach(row => {
        if (row.strike_price >= minStrike && row.strike_price <= maxStrike) {
          if (row.ce && row.ce.security_id) {
            subSymbolsList.push({
              symbol: row.ce.trading_symbol || `${wsSymbol} ${row.strike_price} CE`,
              exchange: optExchange,
              securityId: String(row.ce.security_id)
            });
          }
          if (row.pe && row.pe.security_id) {
            subSymbolsList.push({
              symbol: row.pe.trading_symbol || `${wsSymbol} ${row.strike_price} PE`,
              exchange: optExchange,
              securityId: String(row.pe.security_id)
            });
          }
        }
      });
    }

    return subSymbolsList;
  }, [
    resolvedBroker?.id,
    resolvedBroker?.status,
    symbol,
    optionChainData?.oc?.map(row => `${row.strike_price}:${row.ce?.security_id}:${row.pe?.security_id}`).join(',')
  ]);

  // Handle tick engine lifecycle and symbol updates
  useEffect(() => {
    if (!resolvedBroker || resolvedBroker.status !== 'active' || subSymbols.length === 0) return;

    const jwtToken = localStorage.getItem('touchx_access_token');
    const isSecure = window.location.protocol === 'https:';
    const rawWsUrl = import.meta.env.VITE_WS_URL || '';
    const wsHost = rawWsUrl || (
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'localhost:8000'
        : window.location.host
    );
    const wsHostClean = wsHost.replace(/^wss?:\/\//, '');
    const scheme = isSecure || rawWsUrl.startsWith('wss:') ? 'wss' : 'ws';
    const wsUrl = rawWsUrl.startsWith('ws') ? rawWsUrl : `${scheme}://${wsHostClean}/api/v1/trading/ws?token=${encodeURIComponent(jwtToken || '')}&broker_id=${encodeURIComponent(resolvedBroker.id)}`;

    if (isStandalone || !tickEngineInstance.isConnected) {
      console.log('[OPTION_CHAIN] Ensuring active tick worker connection...');
      tickEngineInstance.start(
        resolvedBroker.accessToken || '',
        resolvedBroker.clientId || '',
        subSymbols,
        jwtToken,
        resolvedBroker.id,
        wsUrl
      );
    } else {
      tickEngineInstance.setSymbols(subSymbols);
    }
  }, [subSymbols, isStandalone, resolvedBroker?.id, resolvedBroker?.status, resolvedBroker?.accessToken, resolvedBroker?.clientId]);


  // Subscribe to central WebSocket ticks (Decoupled from optionChainData)
  useEffect(() => {
    if (!resolvedBroker || resolvedBroker.status !== 'active') return;

    const unsubscribe = tickEngineInstance.subscribe((msg) => {
      if (msg.type === 'TICK_BATCH') {
        const { prices } = msg;
        if (!prices) return;

        const currentSecIdLower = indexSecIdLowerRef.current;

        const matchedPriceKey = Object.keys(prices).find(k => k.toLowerCase() === currentSecIdLower || k.toUpperCase() === symbol.toUpperCase());
        if (matchedPriceKey && prices[matchedPriceKey]) {
          const ltp = prices[matchedPriceKey];
          const indexOhlc = msg.ohlc?.[matchedPriceKey];

          setUnderlyingData(prev => {
            const close = (indexOhlc && indexOhlc.close > 0)
              ? indexOhlc.close
              : (prev?.close || ltp);
            return {
              ltp,
              close,
              timestamp: Date.now()
            };
          });
        }

        setOptionChainData(prev => {
          if (!prev || !prev.oc || prev.oc.length === 0) return prev;
          let hasChanged = false;
          const updatedOc = prev.oc.map(row => {
            let nextRow = { ...row };
            let ceChanged = false;
            let peChanged = false;

            if (row.ce) {
              const ceSecStr = String(row.ce.security_id || '');
              const ceSym = row.ce.trading_symbol || '';
              const newCeLtp = (row.ce.security_id && prices[row.ce.security_id] !== undefined)
                ? prices[row.ce.security_id]
                : (ceSecStr && prices[ceSecStr] !== undefined)
                  ? prices[ceSecStr]
                  : (ceSym && prices[ceSym] !== undefined)
                    ? prices[ceSym]
                    : undefined;

              if (newCeLtp !== undefined && newCeLtp > 0 && newCeLtp !== row.ce.ltp) {
                nextRow.ce = { ...row.ce, ltp: newCeLtp };
                ceChanged = true;
                hasChanged = true;
              }
            }

            if (row.pe) {
              const peSecStr = String(row.pe.security_id || '');
              const peSym = row.pe.trading_symbol || '';
              const newPeLtp = (row.pe.security_id && prices[row.pe.security_id] !== undefined)
                ? prices[row.pe.security_id]
                : (peSecStr && prices[peSecStr] !== undefined)
                  ? prices[peSecStr]
                  : (peSym && prices[peSym] !== undefined)
                    ? prices[peSym]
                    : undefined;

              if (newPeLtp !== undefined && newPeLtp > 0 && newPeLtp !== row.pe.ltp) {
                nextRow.pe = { ...row.pe, ltp: newPeLtp };
                peChanged = true;
                hasChanged = true;
              }
            }

            return ceChanged || peChanged ? nextRow : row;
          });

          if (hasChanged) {
            return { ...prev, oc: updatedOc };
          }
          return prev;
        });
      }
    });

    return () => {
      unsubscribe();
    };
  }, [resolvedBroker?.id, resolvedBroker?.status, symbol, selectedExpiry]);


  // Standalone mode disconnect cleanup on unmount
  useEffect(() => {
    return () => {
      if (isStandalone) {
        console.log('[OPTION_CHAIN] Standalone unmount: disconnecting tick worker.');
        tickEngineInstance.disconnect();
      }
    };
  }, [isStandalone]);

  const renderUnderlyingHeader = () => {
    if (!underlyingData) return null;

    const { ltp, close, timestamp } = underlyingData;
    const change = ltp - close;
    const changePercent = close > 0 ? (change / close) * 100 : 0;
    const isNegative = change < 0;

    const formattedChange = change.toFixed(2);
    const formattedPercent = changePercent.toFixed(2);

    const optionsDate = { day: 'numeric', month: 'short', year: 'numeric' };
    const optionsTime = { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false };
    const displayDate = new Date(timestamp).toLocaleDateString('en-GB', optionsDate);
    const displayTime = new Date(timestamp).toLocaleTimeString('en-GB', optionsTime);

    return (
      <div
        className="underlying-header d-flex align-items-center flex-wrap gap-2 px-1 animate__animated animate__fadeIn"
        style={{
          marginTop: '-12px',
          marginBottom: '6px',
          fontSize: '13.5px',
          color: 'var(--text-muted)',
          fontFamily: 'Inter, sans-serif',
          fontWeight: '500',
          letterSpacing: '0.2px'
        }}
      >
        <span>Underlying:</span>
        <strong style={{ color: 'var(--text)', fontSize: '14px', fontWeight: '700' }}>{symbol}</strong>
        <span>at</span>
        <strong style={{ color: 'var(--text)', fontSize: '14px', fontWeight: '700' }}>{ltp.toFixed(2)}</strong>
        <span className="ms-2">Chg:</span>
        <strong style={{ color: isNegative ? 'var(--red)' : 'var(--green)', fontSize: '14px', fontWeight: '700' }}>
          {isNegative ? '' : '+'}{formattedChange} ({isNegative ? '' : '+'}{formattedPercent}%)
        </strong>
        <span className="ms-auto" style={{ fontSize: '14px', color: 'var(--text)', fontWeight: '500' }}>
          as on {displayDate}, {displayTime} IST
        </span>
      </div>
    );
  };

  // Process the option chain data for display, using baseline data for change calculations
  const processedData = optionChainData ? processOptionChainData(optionChainData, baselineProcessedDataRef.current, symbol, underlyingData?.ltp) : null;

  // Helper to determine active theme
  const getActiveTheme = () => {
    if (document.body.classList.contains('theme-dark')) return 'dark';
    if (document.body.classList.contains('theme-teal')) return 'teal';
    return 'light';
  };

  const ALL_OPTION_CHAIN_COLUMNS = [
    { id: 'oiInt', label: 'OI Interpretation' },
    { id: 'oiPct', label: 'OI % Change' },
    { id: 'oi', label: 'Open Interest' },
    { id: 'oiChg', label: 'OI Change' },
    { id: 'delta', label: 'Delta' },
    { id: 'theta', label: 'Theta' },
    { id: 'gamma', label: 'Gamma' },
    { id: 'vega', label: 'Vega' },
    { id: 'straddle', label: 'Straddle' },
    { id: 'combinedPremium', label: 'Combined Premium' },
    { id: 'premium', label: 'Premium' },
    { id: 'intrinsic', label: 'Intrinsic Value' },
    { id: 'iv', label: 'Implied Volatility' },
    { id: 'ltpPct', label: 'LTP % Change' },
    { id: 'ltpChg', label: 'LTP Change' },
    { id: 'ltp', label: 'LTP' },
    { id: 'action', label: 'Action' }
  ];

  if (isStandalone) {
    return (
      <div
        className="option-chain-standalone-container"
        style={{
          backgroundColor: 'var(--bg-panel)',
          color: 'var(--text)',
          minHeight: '100vh',
          width: '100vw',
          display: 'flex',
          flexDirection: 'row',
          overflow: 'hidden'
        }}
      >
        <OptionChainToolbar
          symbol={symbol}
          setSymbol={setSymbol}
          expiries={expiries}
          selectedExpiry={selectedExpiry}
          setSelectedExpiry={setSelectedExpiry}
          fetchOptionChain={fetchOptionChain}
          isLoading={isLoading}
          callColumnLayout={callColumnLayout}
          setCallColumnLayout={setCallColumnLayout}
          putColumnLayout={putColumnLayout}
          setPutColumnLayout={setPutColumnLayout}
          onOpenSettings={(side) => {
            setSettingsSide(side);
            setIsSettingsOpen(true);
          }}
        />

        <div
          style={{
            flexGrow: 1,
            padding: '24px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            height: '100vh',
            boxSizing: 'border-box'
          }}
        >
          {renderUnderlyingHeader()}

          {/* Loading/Error states */}
          {isLoading && !optionChainData && (
            <div className="text-center py-5">
              <div className="spinner-border text-primary spinner-border-sm" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="mt-2 text-muted" style={{ fontSize: '13px' }}>Loading option chain data...</p>
            </div>
          )}

          {error && !optionChainData && (
            <div className="alert alert-danger mx-1 mt-2">
              <i className="fa-solid fa-triangle-exclamation me-2"></i>
              <strong>Error:</strong> {error}
            </div>
          )}

          {/* Grid Table */}
          {optionChainData && !isLoading && (
            <OptionChainTable
              symbol={symbol}
              processedData={processedData}
              underlyingData={underlyingData}
              callColumnLayout={callColumnLayout}
              setCallColumnLayout={setCallColumnLayout}
              putColumnLayout={putColumnLayout}
              setPutColumnLayout={setPutColumnLayout}
              onSelectOption={onSelectOption}
              selectedExpiry={selectedExpiry}
              onOpenSettings={(side) => {
                setSettingsSide(side);
                setIsSettingsOpen(true);
              }}
              maxHeight="calc(100vh - 120px)"
            />
          )}
        </div>

        <ColumnSettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          theme={getActiveTheme()}
          tabName={settingsSide === 'CALL' ? `${symbol} Call Options` : `${symbol} Put Options`}
          columns={ALL_OPTION_CHAIN_COLUMNS}
          visibleColumns={settingsSide === 'CALL' ? callColumnLayout : putColumnLayout}
          onSave={(newVisible) => {
            if (settingsSide === 'CALL') {
              setCallColumnLayout(newVisible);
            } else {
              setPutColumnLayout(newVisible);
            }
          }}
          onReset={(type) => {
            if (type === 'VISIBILITY' || type === 'ALL') {
              if (settingsSide === 'CALL') {
                setCallColumnLayout(['oiInt', 'oiPct', 'oi', 'oiChg', 'iv', 'ltpPct', 'ltpChg', 'ltp', 'action']);
              } else {
                setPutColumnLayout(['action', 'ltp', 'ltpChg', 'ltpPct', 'iv', 'oiChg', 'oi', 'oiPct', 'oiInt']);
              }
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="d-inline-block">
      {!hideButton && (
        <button
          onClick={() => {
            if (isOpen) {
              handleClose();
            } else {
              setIsOpen(true);
            }
          }}
          className="btn d-inline-flex align-items-center gap-2 px-3 py-1.5 fw-semibold transition-all"
          style={{
            color: 'var(--text)',
            border: 'none',
            fontSize: '12px',
            fontWeight: '700',
            letterSpacing: '0.5px'
          }}
        >
          {isLoading ? (
            <span className="spinner-border spinner-border-sm me-1"></span>
          ) : (
            <i className="fa-solid fa-list-ul"></i>
          )}
          OPTION CHAIN
        </button>
      )}

      {/* Popover overlay modal displaying option chain grid */}
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            top: '0',
            left: '0',
            width: '100vw',
            height: '100vh',
            backgroundColor: 'rgba(0, 0, 0, 0.25)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          onClick={handleClose}
        >
          <div
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderRadius: '8px',
              border: '1px solid var(--border)',
              boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
              width: '90%',
              maxWidth: '800px',
              padding: '20px',
              color: 'var(--text)',
              animation: 'fadeIn 0.2s ease'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="d-flex justify-content-between align-items-center mb-3 border-bottom pb-2" style={{ borderColor: 'var(--border)' }}>
              <div className="d-flex align-items-center">
                <h5 className="fw-bold mb-0" style={{ color: 'var(--text)' }}>{symbol} Options Chain</h5>
                <select
                  value={selectedExpiry}
                  onChange={(e) => {
                    setSelectedExpiry(e.target.value);
                  }}
                  className="form-select form-select-sm ms-2"
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: '4px',
                    backgroundColor: 'var(--bg-soft)',
                    color: 'var(--text)',
                    fontSize: '12px',
                    paddingTop: '2px',
                    paddingBottom: '2px',
                    paddingLeft: '0px',
                    paddingRight: '24px',
                    width: 'auto'
                  }}
                >
                  {expiries.map(exp => (
                    <option key={exp} value={exp}>{exp}</option>
                  ))}
                </select>

                {/* Column settings gear button in non-standalone overlay modal */}
                <select
                  onChange={(e) => {
                    if (e.target.value) {
                      setSettingsSide(e.target.value);
                      setIsSettingsOpen(true);
                      e.target.value = ""; // Reset
                    }
                  }}
                  className="form-select form-select-sm ms-3"
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: '4px',
                    backgroundColor: 'var(--bg-soft)',
                    color: 'var(--text)',
                    fontSize: '11px',
                    paddingTop: '2px',
                    paddingBottom: '2px',
                    paddingLeft: '6px',
                    paddingRight: '24px',
                    width: 'auto',
                    cursor: 'pointer'
                  }}
                >
                  <option value="">⚙ Configure Columns</option>
                  <option value="CALL">Configure Calls</option>
                  <option value="PUT">Configure Puts</option>
                </select>
              </div>
              <button
                className="btn btn-link text-secondary p-0 border-0"
                onClick={handleClose}
                style={{ color: 'var(--text-muted)' }}
              >
                <i className="fa-solid fa-xmark fs-5" style={{ color: 'var(--text-muted)' }}></i>
              </button>
            </div>

            {renderUnderlyingHeader()}

            {/* Loading/Error states */}
            {isLoading && !optionChainData && (
              <div className="text-center py-4">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
                <p className="mt-2">Loading option chain data...</p>
              </div>
            )}

            {error && !optionChainData && (
              <div className="alert alert-danger">
                <i className="fa-solid fa-triangle-exclamation me-2"></i>
                <strong>Error:</strong> {error}
              </div>
            )}

            {/* Grid Table */}
            {optionChainData && !isLoading && (
              <OptionChainTable
                symbol={symbol}
                processedData={processedData}
                underlyingData={underlyingData}
                callColumnLayout={callColumnLayout}
                setCallColumnLayout={setCallColumnLayout}
                putColumnLayout={putColumnLayout}
                setPutColumnLayout={setPutColumnLayout}
                selectedExpiry={selectedExpiry}
                onSelectOption={(sym, strike, type, exp, secId) => {
                  if (onSelectOption) {
                    onSelectOption(sym, strike, type, exp, secId);
                  }
                  handleClose();
                }}
                onOpenSettings={(side) => {
                  setSettingsSide(side);
                  setIsSettingsOpen(true);
                }}
                maxHeight="400px"
              />
            )}

            <div className="mt-3 text-end">
              <button
                className="btn py-1.5 px-4 fw-bold"
                style={{ backgroundColor: 'var(--green)', color: '#ffffff', border: 'none', borderRadius: '4px' }}
                onClick={handleClose}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ColumnSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        theme={getActiveTheme()}
        tabName={settingsSide === 'CALL' ? `${symbol} Call Options` : `${symbol} Put Options`}
        columns={ALL_OPTION_CHAIN_COLUMNS}
        visibleColumns={settingsSide === 'CALL' ? callColumnLayout : putColumnLayout}
        onSave={(newVisible) => {
          if (settingsSide === 'CALL') {
            setCallColumnLayout(newVisible);
          } else {
            setPutColumnLayout(newVisible);
          }
        }}
        onReset={(type) => {
          if (type === 'VISIBILITY' || type === 'ALL') {
            if (settingsSide === 'CALL') {
              setCallColumnLayout(['oiInt', 'oiPct', 'oi', 'oiChg', 'iv', 'ltpPct', 'ltpChg', 'ltp', 'action']);
            } else {
              setPutColumnLayout(['action', 'ltp', 'ltpChg', 'ltpPct', 'iv', 'oiChg', 'oi', 'oiPct', 'oiInt']);
            }
          }
        }}
      />
    </div>
  );
}

// Helper function to process option chain data from Dhan API
function processOptionChainData(data, prevProcessedData, symbol = '', underlyingLtp = null) {
  try {
    let ocData = data?.oc || [];
    if (!Array.isArray(ocData) || ocData.length === 0) {
      return null;
    }

    const underlyingValue = Number(underlyingLtp || data.underlying_value || 0);
    const spot = underlyingValue || 18000;

    let lowerDiff = 2500;
    let upperDiff = 2500;
    const symUpper = symbol ? symbol.toUpperCase() : (data.underlying_symbol || '').toUpperCase();
    if (symUpper.includes('NIFTY')) {
      lowerDiff = 2800;
      upperDiff = 2200;
    } else if (symUpper.includes('BANKNIFTY') || symUpper.includes('BANK NIFTY')) {
      lowerDiff = 5000;
      upperDiff = 5000;
    } else if (symUpper.includes('SENSEX')) {
      lowerDiff = 6000;
      upperDiff = 6000;
    } else {
      lowerDiff = spot * 0.12;
      upperDiff = spot * 0.10;
    }

    const minStrike = spot - lowerDiff;
    const maxStrike = spot + upperDiff;

    const mappedOcData = ocData.map(item => ({
      ...item,
      strike_price: Number(item.strike_price !== undefined ? item.strike_price : item.strike) || 0
    }));

    const filteredOcData = mappedOcData.filter(item => item.strike_price >= minStrike && item.strike_price <= maxStrike);
    const finalOcData = filteredOcData.length > 0 ? filteredOcData : mappedOcData;

    if (finalOcData.length === 0) {
      return null;
    }

    // Find ATM strike (closest to underlying value)
    const atmStrike = finalOcData.reduce((prev, curr) => {
      return Math.abs(curr.strike_price - underlyingValue) < Math.abs(prev.strike_price - underlyingValue) ? curr : prev;
    }, finalOcData[0]).strike_price;

    ocData = finalOcData;

    // Calculate simple mock Black-Scholes Greeks
    // Delta CE: 1 / (1 + exp((strike - spot) / (spot * 0.015)))
    const getDeltaCE = (strike) => {
      const x = (strike - spot) / (spot * 0.015);
      return 1 / (1 + Math.exp(x));
    };
    // Delta PE = Delta CE - 1
    const getDeltaPE = (strike) => {
      return getDeltaCE(strike) - 1;
    };
    // Theta: negative, peaking at ATM
    const getTheta = (strike) => {
      const diff = Math.abs(strike - spot) / (spot * 0.015);
      return -(15 + 15 * Math.exp(-diff * diff));
    };
    // Gamma: bell curve peaking at ATM
    const getGamma = (strike) => {
      const diff = (strike - spot) / (spot * 0.015);
      return 0.0017 * Math.exp(-diff * diff * 0.3);
    };
    // Vega: bell curve peaking at ATM
    const getVega = (strike) => {
      const diff = (strike - spot) / (spot * 0.015);
      return 6.0 * Math.exp(-diff * diff * 0.3);
    };

    // Simple IV approximation using Brenner-Subrahmanyam formula:
    // IV ≈ (LTP / spot) * sqrt(2π / T)  (very rough approximation)
    // We use T ≈ 7/365 for weekly, giving sqrt(2π/T) ≈ 16.06
    const ivMultiplier = Math.sqrt(2 * Math.PI / (7 / 365));
    const getIV = (ltp, strike) => {
      if (!ltp || ltp <= 0 || spot <= 0) return 0;
      // Use intrinsic-adjusted premium for IV calc
      const intrinsic = Math.max(0, strike > spot ? strike - spot : spot - strike);
      const timePremium = Math.max(0.01, ltp - intrinsic * 0.3);
      const iv = (timePremium / spot) * ivMultiplier * 100;
      return Math.min(200, Math.max(0, iv)); // Cap at 200%
    };

    // Build map from previous data for computing changes
    const prevRowMap = {};
    if (prevProcessedData && prevProcessedData.rows) {
      prevProcessedData.rows.forEach(r => {
        prevRowMap[r.strike] = r;
      });
    }

    // Compute total OI for percentage calculation
    const totalCeOi = ocData.reduce((sum, item) => sum + (item.ce?.oi || 0), 0);
    const totalPeOi = ocData.reduce((sum, item) => sum + (item.pe?.oi || 0), 0);

    // Process rows
    const rows = ocData.map(item => {
      const strike = item.strike_price;
      const ceOi = item.ce?.oi || 0;
      const ceLtp = item.ce?.ltp || 0;
      const peOi = item.pe?.oi || 0;
      const peLtp = item.pe?.ltp || 0;

      // Extract baseline metrics from backend or fallback to current
      const ceClosePrice = item.ce?.close_price || ceLtp;
      const cePrevOi = item.ce?.prev_oi || ceOi;
      const peClosePrice = item.pe?.close_price || peLtp;
      const pePrevOi = item.pe?.prev_oi || peOi;

      // Daily OI Change = current OI - previous day's OI
      const ceOiChg = ceOi - cePrevOi;
      const peOiChg = peOi - pePrevOi;

      // Daily OI Change % (relative to previous day's OI)
      const ceOiPct = cePrevOi > 0 ? (ceOiChg / cePrevOi) * 100 : 0;
      const peOiPct = pePrevOi > 0 ? (peOiChg / pePrevOi) * 100 : 0;

      // Implied Volatility (backend or approximation)
      const ceIv = (item.ce?.iv && item.ce.iv > 0) ? item.ce.iv : getIV(ceLtp, strike);
      const peIv = (item.pe?.iv && item.pe.iv > 0) ? item.pe.iv : getIV(peLtp, strike);

      // Daily IV change relative to previous close IV
      const cePrevIv = getIV(ceClosePrice, strike);
      const pePrevIv = getIV(peClosePrice, strike);
      const ceIvChg = cePrevIv > 0 ? ceIv - cePrevIv : 0;
      const peIvChg = pePrevIv > 0 ? peIv - pePrevIv : 0;

      // Daily LTP Change & LTP % change
      const ceLtpChg = ceLtp - ceClosePrice;
      const peLtpChg = peLtp - peClosePrice;
      const ceLtpPct = ceClosePrice > 0 ? ((ceLtp - ceClosePrice) / ceClosePrice) * 100 : 0;
      const peLtpPct = peClosePrice > 0 ? ((peLtp - peClosePrice) / peClosePrice) * 100 : 0;

      // Intrinsic values
      const ceIntrinsic = Math.max(0, spot - strike);
      const peIntrinsic = Math.max(0, strike - spot);

      // Greeks (backend or approximation)
      const ceDelta = (item.ce?.delta !== undefined && Math.abs(item.ce.delta) > 0) ? item.ce.delta : getDeltaCE(strike);
      const ceTheta = (item.ce?.theta !== undefined && item.ce.theta !== 0) ? item.ce.theta : getTheta(strike);
      const ceGamma = (item.ce?.gamma !== undefined && item.ce.gamma > 0) ? item.ce.gamma : getGamma(strike);
      const ceVega = (item.ce?.vega !== undefined && item.ce.vega > 0) ? item.ce.vega : getVega(strike);

      const peDelta = (item.pe?.delta !== undefined && Math.abs(item.pe.delta) > 0) ? item.pe.delta : getDeltaPE(strike);
      const peTheta = (item.pe?.theta !== undefined && item.pe.theta !== 0) ? item.pe.theta : getTheta(strike);
      const peGamma = (item.pe?.gamma !== undefined && item.pe.gamma > 0) ? item.pe.gamma : getGamma(strike);
      const peVega = (item.pe?.vega !== undefined && item.pe.vega > 0) ? item.pe.vega : getVega(strike);

      // Daily OI Interpretation
      let ceOiInt = '-';
      if (ceOi > cePrevOi && ceLtp > ceClosePrice) ceOiInt = 'L.B';
      else if (ceOi > cePrevOi && ceLtp < ceClosePrice) ceOiInt = 'S.B';
      else if (ceOi < cePrevOi && ceLtp > ceClosePrice) ceOiInt = 'S.C';
      else if (ceOi < cePrevOi && ceLtp < ceClosePrice) ceOiInt = 'L.U';

      let peOiInt = '-';
      if (peOi > pePrevOi && peLtp > peClosePrice) peOiInt = 'L.B';
      else if (peOi > pePrevOi && peLtp < peClosePrice) peOiInt = 'S.B';
      else if (peOi < pePrevOi && peLtp > peClosePrice) peOiInt = 'S.C';
      else if (peOi < pePrevOi && peLtp < peClosePrice) peOiInt = 'L.U';

      return {
        strike,
        ceOi,
        ceLtp,
        ceSecurityId: item.ce?.security_id || item.ce?.securityId || '',
        ceDelta,
        ceTheta,
        ceGamma,
        ceVega,
        ceOiPct,
        ceOiChg,
        ceIv,
        ceIvChg,
        ceLtpChg,
        ceLtpPct,
        ceIntrinsic,
        ceOiInt,
        peOi,
        peLtp,
        peSecurityId: item.pe?.security_id || item.pe?.securityId || '',
        peDelta,
        peTheta,
        peGamma,
        peVega,
        peOiPct,
        peOiChg,
        peIv,
        peIvChg,
        peLtpChg,
        peLtpPct,
        peIntrinsic,
        peOiInt
      };
    });

    return {
      rows,
      atMoneyStrike: atmStrike,
      underlyingValue
    };
  } catch (err) {
    console.error('Error processing option chain data:', err);
    return null;
  }
}

export default React.memo(OptionChain);

