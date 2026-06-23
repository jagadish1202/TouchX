import { useState, useEffect, useRef } from 'react';
import { api } from '../../utils/api';
import { isIndianMarketOpen } from '../../utils/market';
import { useAuth } from '../../context/AuthContext';
import tickEngineInstance from '../../services/TickEngine';


/**
 * useTerminalMarketData
 * ─────────────────────
 * Manages expiry list, option chain, and futures contract resolution.
 * When segment is 'FUTURES', fetches futures contracts instead of option chain.
 * When segment is 'OPTIONS' or 'EQ', fetches option chain expiries and polls option chain data.
 */
export function useTerminalMarketData(symbol, expiry, setExpiry, selectedBrokerId, isBrokerActive, triggerToast, segment) {
  const [expiriesList, setExpiriesList] = useState([]);
  const [optionChainData, setOptionChainData] = useState(null);
  const [isOptionChainLoading, setIsOptionChainLoading] = useState(false);

  // Futures-specific state
  const [futuresContracts, setFuturesContracts] = useState([]);
  const [resolvedFuturesContract, setResolvedFuturesContract] = useState(null);

  const { fetchBrokers } = useAuth();

  // Keep a ref of expiry to access its current value in the expiries sync effect
  // without triggering effect restarts when expiry changes.
  const expiryRef = useRef(expiry);
  useEffect(() => {
    expiryRef.current = expiry;
  }, [expiry]);

  // Reset expiry when segment changes to prevent stale data
  const prevSegmentRef = useRef(segment);
  useEffect(() => {
    if (prevSegmentRef.current !== segment) {
      prevSegmentRef.current = segment;
      setExpiry('');
    }
  }, [segment, setExpiry]);

  // 1. Sync expiries and resolved contract when symbol, broker, or segment changes
  useEffect(() => {
    let active = true;

    if (!isBrokerActive || !symbol) {
      setExpiriesList([]);
      setExpiry('');
      setFuturesContracts([]);
      setResolvedFuturesContract(null);
      return;
    }

    const fetchMarketMetadata = async () => {
      try {
        setIsOptionChainLoading(true);
        const cleanSymbol = symbol.toUpperCase().replace(' ', '');

        // ── FUTURES segment: fetch futures contracts ──
        if (segment === 'FUTURES') {
          console.log(`[MARKET_ORCHESTRATOR] Fetching futures contracts for ${cleanSymbol}...`);
          const futResponse = await api.get(`/api/v1/search/futures-contracts?symbol=${cleanSymbol}`);
          if (!active) return;

          if (futResponse && futResponse.success && futResponse.contracts && futResponse.contracts.length > 0) {
            const contracts = futResponse.contracts;
            setFuturesContracts(contracts);

            // Parse expiry dates from contracts into display format (DD-MMM-YY)
            const freshExpiries = contracts.map(c => {
              if (!c.expiry_date) return '';
              const dateParts = c.expiry_date.split('-');
              if (dateParts.length === 3) {
                const year = dateParts[0];
                const monthNum = parseInt(dateParts[1]) - 1;
                const day = dateParts[2];
                const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
                const monthName = months[monthNum];
                const yrShort = year.slice(2);
                return `${day}-${monthName}-${yrShort}`;
              }
              return c.expiry_date;
            });

            setExpiriesList(freshExpiries);

            // Auto-select first expiry if current is invalid
            const currentExpiry = expiryRef.current;
            let targetExpiry = currentExpiry;
            if (!targetExpiry || !freshExpiries.includes(targetExpiry)) {
              targetExpiry = freshExpiries[0];
              setExpiry(targetExpiry);
            }
          } else {
            setExpiriesList([]);
            setExpiry('');
            setFuturesContracts([]);
          }
          return;
        }

        // ── OPTIONS / EQ segment: fetch option chain expiries ──
        setFuturesContracts([]);
        console.log(`[MARKET_ORCHESTRATOR] Fetching expiries for ${symbol}...`);
        const expResponse = await api.get(
          `/api/v1/brokers/${selectedBrokerId}/option-chain/${cleanSymbol}/expiries`
        );
        if (!active) return;

        if (expResponse && expResponse.success && expResponse.data && expResponse.data.length > 0) {
          const freshExpiries = expResponse.data;
          setExpiriesList(freshExpiries);

          const currentExpiry = expiryRef.current;
          if (!currentExpiry || !freshExpiries.includes(currentExpiry)) {
            setExpiry(freshExpiries[0]);
          }
        } else {
          setExpiriesList([]);
          setExpiry('');
        }
      } catch (err) {
        console.error('[MARKET_ORCHESTRATOR] Failed to fetch market metadata:', err);
        if (active) {
          if (triggerToast) {
            triggerToast(`Failed to fetch expiries: ${err.message || err}`, 'error');
          }
          if (err.status === 401 || err.message?.includes('401') || err.message?.includes('expired') || err.message?.includes('token')) {
            try {
              fetchBrokers();
            } catch (authErr) {
              console.warn('Failed to refresh brokers state:', authErr);
            }
          }
          setExpiriesList([]);
          setExpiry('');
          setFuturesContracts([]);
        }
      } finally {
        if (active) {
          setIsOptionChainLoading(false);
        }
      }
    };

    fetchMarketMetadata();

    return () => {
      active = false;
    };
  }, [symbol, selectedBrokerId, isBrokerActive, setExpiry, segment]);

  // Resolve active futures contract based on selected expiry
  useEffect(() => {
    if (segment === 'FUTURES' && futuresContracts.length > 0 && expiriesList.length > 0) {
      const targetIdx = expiriesList.indexOf(expiry);
      if (targetIdx !== -1) {
        setResolvedFuturesContract(futuresContracts[targetIdx]);
      } else {
        setResolvedFuturesContract(futuresContracts[0]);
      }
    } else {
      setResolvedFuturesContract(null);
    }
  }, [expiry, futuresContracts, expiriesList, segment]);

  // 2. Fetch and poll option chain when symbol, expiry, or broker changes
  // Skip entirely when segment is FUTURES (no option chain needed)
  useEffect(() => {
    let active = true;
    let pollInterval = null;

    if (!isBrokerActive || !symbol || !expiry || segment === 'FUTURES') {
      setOptionChainData(null);
      return;
    }

    const fetchOptionChain = async () => {
      try {
        setIsOptionChainLoading(true);
        const cleanSymbol = symbol.toUpperCase().replace(' ', '');
        console.log(`[MARKET_ORCHESTRATOR] Fetching option chain for ${cleanSymbol} - ${expiry}...`);
        const ocResponse = await api.get(
          `/api/v1/brokers/${selectedBrokerId}/option-chain/${cleanSymbol}/${expiry}`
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
      } catch (err) {
        console.error('[MARKET_ORCHESTRATOR] Failed to sync option chain:', err);
        if (active) {
          if (triggerToast) {
            triggerToast(`Failed to fetch option chain: ${err.message || err}`, 'error');
          }
          if (err.status === 401 || err.message?.includes('401') || err.message?.includes('expired') || err.message?.includes('token')) {
            try {
              fetchBrokers();
            } catch (authErr) {
              console.warn('Failed to refresh brokers state:', authErr);
            }
          }
          setOptionChainData(null);
        }
      } finally {
        if (active) {
          setIsOptionChainLoading(false);
        }
      }
    };

    fetchOptionChain();

    // Re-fetch option chain on tab visibility change (throttled to max once per 30s)
    let lastOcSyncTime = 0;
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const now = Date.now();
        if (now - lastOcSyncTime > 30000) {
          lastOcSyncTime = now;
          console.log('[MARKET_ORCHESTRATOR] Tab visible, syncing option chain...');
          fetchOptionChain();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Set up polling loop only if active and market is open (60s to avoid Dhan rate limits in production)
    const marketOpen = isIndianMarketOpen(symbol);
    const pollTime = marketOpen ? 60000 : null;

    if (pollTime) {
      pollInterval = setInterval(async () => {
        if (!active) return;
        if (tickEngineInstance.isConnected) return; // Skip REST polling when live WebSocket feed is active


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

    return () => {
      active = false;
      if (pollInterval) clearInterval(pollInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [symbol, expiry, selectedBrokerId, isBrokerActive, segment]);


  return {
    expiriesList, setExpiriesList,
    optionChainData, setOptionChainData,
    isOptionChainLoading, setIsOptionChainLoading,
    futuresContracts,
    resolvedFuturesContract
  };
}
