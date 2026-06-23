import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../utils/api';
import SymbolSearchInput from './SymbolSearchInput';
import SymbolSearchTabs from './SymbolSearchTabs';
import SymbolSearchResults from './SymbolSearchResults';
import SymbolSearchFavorites, { addRecentSearch } from './SymbolSearchFavorites';

const DEBOUNCE_MS = 160;


/**
 * SymbolSearchModal — full-screen backdrop modal for category-based symbol search.
 *
 * Props:
 *   isOpen       — boolean, controls visibility
 *   onClose      — called when user closes (Esc or backdrop click)
 *   onSelect     — called with the selected instrument result object
 *   theme        — 'dark' | 'light' | 'teal'
 */
export default function SymbolSearchModal({ isOpen, onClose, onSelect, theme = 'dark', activeBroker = null }) {
    const [query, setQuery] = useState('');
    const [activeTab, setActiveTab] = useState('all');
    const [results, setResults] = useState([]);
    const [defaultResults, setDefaultResults] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(0);

    /* ── Option Chain states ── */
    const [selectedIndexForChain, setSelectedIndexForChain] = useState(null);
    const [chainExpiries, setChainExpiries] = useState([]);
    const [selectedChainExpiry, setSelectedChainExpiry] = useState('');
    const [chainData, setChainData] = useState(null);
    const [isChainLoading, setIsChainLoading] = useState(false);
    const [chainError, setChainError] = useState(null);
    const [brokerId, setBrokerId] = useState(activeBroker?.id || '');

    const debounceRef = useRef(null);
    const modalRef = useRef(null);

    const isLight = theme === 'light';
    const isTeal = theme === 'teal';

    /* ── Load brokers to fall back if activeBroker is missing ── */
    useEffect(() => {
        if (activeBroker?.id) {
            setBrokerId(activeBroker.id);
        } else {
            api.get('/api/v1/brokers')
                .then(res => {
                    if (res && res.success && res.data && res.data.length > 0) {
                        setBrokerId(res.data[0].id);
                    }
                })
                .catch(err => console.warn('[SYMBOL_SEARCH] Failed to load fallback brokers:', err));
        }
    }, [activeBroker]);

    /* ── Reset state when modal opens ── */
    useEffect(() => {
        if (isOpen) {
            setQuery('');
            setResults([]);
            setHighlightedIndex(0);
            setActiveTab('all');
            setDefaultResults([]);
            setSelectedIndexForChain(null);
            setChainExpiries([]);
            setSelectedChainExpiry('');
            setChainData(null);
            setChainError(null);
        }
    }, [isOpen]);

    /* ── Debounced search ── */
    const fetchResults = useCallback(async (q, category) => {
        if (!q || q.trim().length === 0) {
            setResults([]);
            setIsLoading(false);
            return;
        }
        setIsLoading(true);
        try {
            const data = await api.get(
                `/api/v1/search/instruments?q=${encodeURIComponent(q.trim())}&category=${category}&limit=30`
            );
            if (data && data.results) {
                setResults(data.results);
            } else {
                setResults([]);
            }
        } catch (err) {
            console.warn('[SYMBOL_SEARCH] Search failed:', err);
            setResults([]);
        } finally {
            setIsLoading(false);
        }
    }, []);

    /* ── Fetch defaults for a category tab (shown when query is empty) ── */
    const fetchDefaults = useCallback(async (category) => {
        if (category === 'all') { setDefaultResults([]); return; }
        if (category === 'options') {
            setDefaultResults(OPTION_INDICES);
            return;
        }
        try {
            const data = await api.get(`/api/v1/search/defaults?category=${category}&limit=30`);
            if (data && data.results) setDefaultResults(data.results);
            else setDefaultResults([]);
        } catch { setDefaultResults([]); }
    }, []);

    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        if (!query.trim()) {
            setResults([]);
            setIsLoading(false);
            return;
        }
        setHighlightedIndex(0);
        debounceRef.current = setTimeout(() => {
            fetchResults(query, activeTab);
        }, DEBOUNCE_MS);
        return () => clearTimeout(debounceRef.current);
    }, [query, activeTab, fetchResults]);

    /* ── Re-fetch when tab changes (if query already present) ── */
    const handleTabChange = (tab) => {
        setActiveTab(tab);
        setHighlightedIndex(0);
        if (query.trim()) {
            if (debounceRef.current) clearTimeout(debounceRef.current);
            fetchResults(query, tab);
        } else {
            fetchDefaults(tab);
        }
    };

    /* ── Auto-load defaults when modal opens on a category tab ── */
    useEffect(() => {
        if (isOpen && activeTab !== 'all' && !query.trim()) {
            fetchDefaults(activeTab);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, activeTab]);

    const isDhanBroker = activeBroker && (
        activeBroker.brokerName?.toLowerCase() === 'dhan' || 
        activeBroker.broker_name?.toLowerCase() === 'dhan' ||
        activeBroker.brokerName?.toLowerCase() === 'zerodha' ||
        activeBroker.broker_name?.toLowerCase() === 'zerodha' ||
        activeBroker.brokerName?.toLowerCase() === 'upstox' ||
        activeBroker.broker_name?.toLowerCase() === 'upstox' ||
        activeBroker.brokerName?.toLowerCase() === 'angelone' ||
        activeBroker.brokerName?.toLowerCase() === 'angel one' ||
        activeBroker.broker_name?.toLowerCase() === 'angelone' ||
        activeBroker.broker_name?.toLowerCase() === 'angel one' ||
        activeBroker.brokerName?.toLowerCase() === 'zebu' ||
        activeBroker.broker_name?.toLowerCase() === 'zebu' ||
        activeBroker.brokerName?.toLowerCase() === 'fyers' ||
        activeBroker.broker_name?.toLowerCase() === 'fyers' ||
        activeBroker.brokerName?.toLowerCase() === 'kotakneo' ||
        activeBroker.brokerName?.toLowerCase() === 'kotak neo' ||
        activeBroker.broker_name?.toLowerCase() === 'kotakneo' ||
        activeBroker.broker_name?.toLowerCase() === 'kotak neo'
    );

    /* ── Fetch expiries for selected index ── */
    useEffect(() => {
        if (!selectedIndexForChain) {
            setChainExpiries([]);
            setSelectedChainExpiry('');
            setChainData(null);
            return;
        }

        if (!isDhanBroker) {
            setChainExpiries([]);
            setSelectedChainExpiry('');
            setChainData(null);
            setChainError('Option chain is only supported for Dhan, Zerodha, Upstox, and AngelOne brokers.');
            return;
        }

        const loadExpiries = async () => {
            setIsChainLoading(true);
            setChainError(null);
            setChainData(null);
            try {
                const cleanSymbol = selectedIndexForChain.replace(' ', '');
                const targetBrokerId = brokerId || 'mock';
                const response = await api.get(`/api/v1/brokers/${targetBrokerId}/option-chain/${cleanSymbol}/expiries`);
                if (response.success && response.data && response.data.length > 0) {
                    setChainExpiries(response.data);
                    setSelectedChainExpiry(response.data[0]);
                } else {
                    setChainExpiries([]);
                    setSelectedChainExpiry('');
                    setChainError('No expiries found.');
                }
            } catch (err) {
                console.error('Failed to load expiries:', err);
                setChainError('Failed to load expiries.');
            } finally {
                setIsChainLoading(false);
            }
        };

        loadExpiries();
    }, [selectedIndexForChain, brokerId, isDhanBroker]);

    /* ── Fetch strikes for selected expiry ── */
    useEffect(() => {
        if (!selectedIndexForChain || !selectedChainExpiry) {
            return;
        }

        if (!isDhanBroker) {
            setChainError('Option chain is only supported for Dhan, Zerodha, Upstox, and AngelOne brokers.');
            return;
        }

        const loadChainData = async () => {
            setIsChainLoading(true);
            setChainError(null);
            try {
                const cleanSymbol = selectedIndexForChain.replace(' ', '');
                const targetBrokerId = brokerId || 'mock';
                const response = await api.get(`/api/v1/brokers/${targetBrokerId}/option-chain/${cleanSymbol}/${selectedChainExpiry}`);
                if (response.success && response.data) {
                    setChainData(response.data);
                } else {
                    setChainError('Failed to load option chain data.');
                }
            } catch (err) {
                console.error('Failed to load option chain data:', err);
                setChainError('Failed to load option chain data.');
            } finally {
                setIsChainLoading(false);
            }
        };

        loadChainData();
    }, [selectedIndexForChain, selectedChainExpiry, brokerId, isDhanBroker]);

    /* ── Select a symbol ── */
    const handleSelect = useCallback((item) => {
        const isIndex = item.isIndexSelector || item.instrument_type === 'INDEX' || ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'SENSEX', 'MIDCPNIFTY', 'BANKEX', 'CRUDEOIL', 'GOLD'].includes(item.trading_symbol || item.symbol_name);
        if (activeTab === 'options' && isIndex) {
            setSelectedIndexForChain(item.trading_symbol || item.symbol_name);
            return;
        }
        addRecentSearch(item);
        onSelect(item);
        onClose();
    }, [onSelect, onClose, activeTab]);

    /* ── Keyboard navigation ── */
    useEffect(() => {
        if (!isOpen) return;
        if (selectedIndexForChain) {
            const handleKey = (e) => {
                if (e.key === 'Escape') {
                    onClose();
                }
            };
            window.addEventListener('keydown', handleKey);
            return () => window.removeEventListener('keydown', handleKey);
        }

        const handleKey = (e) => {
            if (e.key === 'Escape') {
                onClose();
                return;
            }
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                const list = query.trim() ? results : defaultResults;
                setHighlightedIndex(prev => Math.min(prev + 1, list.length - 1));
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                setHighlightedIndex(prev => Math.max(prev - 1, 0));
                return;
            }
            if (e.key === 'Enter') {
                e.preventDefault();
                const list = query.trim() ? results : defaultResults;
                const item = list[highlightedIndex];
                if (item) handleSelect(item);
                return;
            }
        };

        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, results, highlightedIndex, selectedIndexForChain]);

    if (!isOpen) return null;

    /* ── Theme tokens ── */
    const modalBg = isLight ? '#ffffff' : isTeal ? '#0a2e32' : '#181818';
    const backdrop = 'rgba(0, 0, 0, 0.65)';
    const shadow = '0 24px 80px rgba(0,0,0,0.55), 0 8px 32px rgba(0,0,0,0.35)';
    const border = isLight ? '#e2e8f0' : isTeal ? '#0f6b70' : '#2a2a2a';
    const headerBg = isLight ? '#f8fafc' : isTeal ? '#0b3a3d' : '#1a1a1a';
    const titleColor = isLight ? '#0f172a' : '#e0e0e0';
    const kbHintClr = isLight ? '#94a3b8' : '#555';

    /* ── Nested View: Option Chain Screen ── */
    if (selectedIndexForChain) {
        const grouped = groupExpiries(chainExpiries);
        const underlyingVal = chainData?.underlying_value || 0;

        return createPortal(
            <div
                style={{
                    position: 'fixed',
                    inset: 0,
                    zIndex: 100000,
                    background: backdrop,
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'center',
                    paddingTop: '60px',
                    animation: 'fadeBackdropIn 0.15s ease-out',
                }}
                onClick={e => { if (e.target === e.currentTarget) onClose(); }}
            >
                <style>{`
          @keyframes fadeBackdropIn {
            from { opacity: 0; }
            to   { opacity: 1; }
          }
          @keyframes modalSlideIn {
            from { opacity: 0; transform: scale(0.96) translateY(-8px); }
            to   { opacity: 1; transform: scale(1)    translateY(0px); }
          }
          div::-webkit-scrollbar {
            display: none;
          }
        `}</style>

                <div
                    ref={modalRef}
                    style={{
                        width: '650px',
                        maxWidth: 'calc(100vw - 32px)',
                        maxHeight: '100vh',
                        background: modalBg,
                        border: `1px solid ${border}`,
                        borderRadius: '14px',
                        boxShadow: shadow,
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                        animation: 'modalSlideIn 0.15s ease-out',
                    }}
                >
                    {/* Header */}
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px 16px',
                        background: headerBg,
                        borderBottom: `1px solid ${border}`,
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <button
                                onClick={() => setSelectedIndexForChain(null)}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    color: titleColor,
                                    cursor: 'pointer',
                                    fontSize: '18px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    padding: '4px',
                                    borderRadius: '4px',
                                    transition: 'background-color 0.15s',
                                }}
                                onMouseEnter={e => e.currentTarget.style.backgroundColor = isLight ? '#f1f5f9' : '#222'}
                                onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                            >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="19" y1="12" x2="5" y2="12" />
                                    <polyline points="12 19 5 12 12 5" />
                                </svg>
                            </button>
                            <span style={{ fontSize: '14px', fontWeight: '700', color: titleColor, letterSpacing: '0.3px' }}>
                                {selectedIndexForChain} Options
                            </span>
                        </div>

                        <button
                            onClick={onClose}
                            style={{
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                color: kbHintClr,
                                fontSize: '20px',
                                lineHeight: 1,
                                padding: '4px',
                                borderRadius: '4px',
                            }}
                            onMouseEnter={e => e.currentTarget.style.color = '#ef5350'}
                            onMouseLeave={e => e.currentTarget.style.color = kbHintClr}
                        >
                            ×
                        </button>
                    </div>

                    {/* Expiries timeline */}
                    <div style={{
                        padding: '8px 16px',
                        height: '60px',
                        boxSizing: 'border-box',
                        borderBottom: `1px solid ${border}`,
                        background: isLight ? '#fafafa' : '#141414',
                        overflowX: 'auto',
                        whiteSpace: 'nowrap',
                        display: 'flex',
                        gap: '24px',
                        scrollbarWidth: 'none',
                        flexShrink: 0,
                    }}>
                        {grouped.map(group => (
                            <div key={group.monthLabel} style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                                <span style={{ fontSize: '10px', color: isLight ? '#64748b' : '#777', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                    {group.monthLabel}
                                </span>
                                <div style={{ display: 'flex', gap: '4px' }}>
                                    {group.dates.map(date => {
                                        const isActive = selectedChainExpiry === date.value;
                                        return (
                                            <button
                                                key={date.value}
                                                onClick={() => setSelectedChainExpiry(date.value)}
                                                style={{
                                                    minWidth: '30px',
                                                    height: '24px',
                                                    padding: '0 6px',
                                                    borderRadius: '6px',
                                                    border: 'none',
                                                    background: isActive
                                                        ? (isLight ? '#0f172a' : '#ffffff')
                                                        : (isLight ? '#f1f5f9' : '#252525'),
                                                    color: isActive
                                                        ? (isLight ? '#ffffff' : '#0f172a')
                                                        : (isLight ? '#334155' : '#aaaaaa'),
                                                    fontSize: '11px',
                                                    fontWeight: isActive ? '700' : '500',
                                                    cursor: 'pointer',
                                                    transition: 'all 0.15s ease',
                                                }}
                                            >
                                                {date.dateLabel}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Table Container */}
                    <div style={{ overflowY: 'auto', flex: 1, minHeight: 0, position: 'relative' }}>
                        {isChainLoading && !chainData && (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px', color: kbHintClr, gap: '8px' }}>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ animation: 'spin 1s linear infinite' }}>
                                    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                                </svg>
                                <span>Loading chain data…</span>
                            </div>
                        )}

                        {chainError && (
                            <div style={{ padding: '24px', textAlign: 'center', color: '#ef5350' }}>
                                {chainError}
                            </div>
                        )}

                        {chainData && !isChainLoading && (
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'center' }}>
                                <thead>
                                    <tr style={{
                                        position: 'sticky',
                                        top: 0,
                                        zIndex: 10,
                                        background: headerBg,
                                        borderBottom: `1px solid ${border}`,
                                        color: isLight ? '#475569' : '#888888',
                                        fontWeight: '700',
                                    }}>
                                        <th style={{ padding: '10px 16px', width: '40%' }}>Calls</th>
                                        <th style={{ padding: '10px 16px', width: '20%', background: isLight ? '#f1f5f9' : '#202020' }}>↑ Strike</th>
                                        <th style={{ padding: '10px 16px', width: '40%' }}>Puts</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {chainData.oc?.map((row, idx) => {
                                        const strike = row.strike_price;
                                        const ceItm = underlyingVal > 0 && strike < underlyingVal;
                                        const peItm = underlyingVal > 0 && strike > underlyingVal;

                                        return (
                                            <tr key={idx} style={{ borderBottom: `1px solid ${border}` }}>
                                                {/* Call Cell */}
                                                <td
                                                    onClick={() => {
                                                        const optionSymbol = `${selectedIndexForChain} ${strike} CE`;
                                                        const cleanSym = selectedIndexForChain.replace(" ", "").replace("-", "");
                                                        const ceId = row.ce?.security_id || `999${cleanSym}${strike}1`;

                                                        handleSelect({
                                                            security_id: ceId,
                                                            trading_symbol: optionSymbol,
                                                            symbol_name: `${selectedIndexForChain} ${strike} Call`,
                                                            exchange: ['CRUDEOIL', 'GOLD'].includes(selectedIndexForChain) ? 'MCX' : (selectedIndexForChain === 'SENSEX' || selectedIndexForChain === 'BANKEX' ? 'BSE' : 'NSE'),
                                                            segment: 'D',
                                                            instrument_type: 'OP',
                                                            expiry_date: selectedChainExpiry,
                                                            strike_price: strike,
                                                            option_type: 'CE',
                                                            category: 'options',
                                                        });
                                                    }}
                                                    style={{
                                                        padding: '12px 16px',
                                                        cursor: 'pointer',
                                                        background: ceItm ? (isLight ? '#fef08a' : 'rgba(255, 235, 59, 0.04)') : 'transparent',
                                                        color: isLight ? '#0f172a' : '#d0d0d0',
                                                        transition: 'background-color 0.1s',
                                                        textAlign: 'left',
                                                    }}
                                                    onMouseEnter={e => e.currentTarget.style.backgroundColor = isLight ? '#e2e8f0' : '#2c2c2c'}
                                                    onMouseLeave={e => e.currentTarget.style.backgroundColor = ceItm ? (isLight ? '#fef08a' : 'rgba(255, 235, 59, 0.04)') : 'transparent'}
                                                >
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <span style={{ fontWeight: '500' }}>Call {strike.toLocaleString()}</span>
                                                        {row.ce?.ltp !== undefined && (
                                                            <span style={{ color: 'var(--green)', fontWeight: '600' }}>
                                                                ₹{row.ce.ltp.toFixed(2)}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* Strike Cell */}
                                                <td style={{
                                                    padding: '12px 16px',
                                                    background: isLight ? '#f8fafc' : '#1d1d1d',
                                                    fontWeight: '700',
                                                    color: isLight ? '#0f172a' : '#ffffff',
                                                    borderLeft: `1px solid ${border}`,
                                                    borderRight: `1px solid ${border}`,
                                                }}>
                                                    {strike.toLocaleString()}
                                                </td>

                                                {/* Put Cell */}
                                                <td
                                                    onClick={() => {
                                                        const optionSymbol = `${selectedIndexForChain} ${strike} PE`;
                                                        const cleanSym = selectedIndexForChain.replace(" ", "").replace("-", "");
                                                        const peId = row.pe?.security_id || `999${cleanSym}${strike}2`;

                                                        handleSelect({
                                                            security_id: peId,
                                                            trading_symbol: optionSymbol,
                                                            symbol_name: `${selectedIndexForChain} ${strike} Put`,
                                                            exchange: ['CRUDEOIL', 'GOLD'].includes(selectedIndexForChain) ? 'MCX' : (selectedIndexForChain === 'SENSEX' || selectedIndexForChain === 'BANKEX' ? 'BSE' : 'NSE'),
                                                            segment: 'D',
                                                            instrument_type: 'OP',
                                                            expiry_date: selectedChainExpiry,
                                                            strike_price: strike,
                                                            option_type: 'PE',
                                                            category: 'options',
                                                        });
                                                    }}
                                                    style={{
                                                        padding: '12px 16px',
                                                        cursor: 'pointer',
                                                        background: peItm ? (isLight ? '#fef08a' : 'rgba(255, 235, 59, 0.04)') : 'transparent',
                                                        color: isLight ? '#0f172a' : '#d0d0d0',
                                                        transition: 'background-color 0.1s',
                                                        textAlign: 'right',
                                                    }}
                                                    onMouseEnter={e => e.currentTarget.style.backgroundColor = isLight ? '#e2e8f0' : '#2c2c2c'}
                                                    onMouseLeave={e => e.currentTarget.style.backgroundColor = peItm ? (isLight ? '#fef08a' : 'rgba(255, 235, 59, 0.04)') : 'transparent'}
                                                >
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexDirection: 'row-reverse' }}>
                                                        <span style={{ fontWeight: '500' }}>Put {strike.toLocaleString()}</span>
                                                        {row.pe?.ltp !== undefined && (
                                                            <span style={{ color: 'var(--red)', fontWeight: '600' }}>
                                                                ₹{row.pe.ltp.toFixed(2)}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>,
            document.body
        );
    }

    return createPortal(
        <div
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 100000,
                background: backdrop,
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'center',
                paddingTop: '60px',
                animation: 'fadeBackdropIn 0.15s ease-out',
            }}
            onClick={e => { if (e.target === e.currentTarget) onClose(); }}
        >
            <style>{`
        @keyframes fadeBackdropIn {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes modalSlideIn {
          from { opacity: 0; transform: scale(0.96) translateY(-8px); }
          to   { opacity: 1; transform: scale(1)    translateY(0px); }
        }
      `}</style>

            <div
                ref={modalRef}
                style={{
                    width: '650px',
                    maxWidth: 'calc(100vw - 32px)',
                    maxHeight: '76vh',
                    background: modalBg,
                    border: `1px solid ${border}`,
                    borderRadius: '14px',
                    boxShadow: shadow,
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    animation: 'modalSlideIn 0.15s ease-out',
                }}
            >
                {/* ── Modal Header ── */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 16px 0 16px',
                    background: headerBg,
                    borderBottom: 'none',
                }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: titleColor, letterSpacing: '0.5px' }}>
                        SYMBOL SEARCH
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {/* Keyboard hints */}
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                            {[['↑↓', 'navigate'], ['↵', 'select'], ['Esc', 'close']].map(([key, hint]) => (
                                <span key={key} style={{ fontSize: '10px', color: kbHintClr, display: 'flex', alignItems: 'center', gap: '3px' }}>
                                    <kbd style={{
                                        padding: '1px 5px',
                                        borderRadius: '4px',
                                        background: isLight ? '#e2e8f0' : '#252525',
                                        border: `1px solid ${isLight ? '#cbd5e1' : '#333'}`,
                                        fontSize: '10px',
                                        fontFamily: 'monospace',
                                        color: isLight ? '#475569' : '#aaa',
                                    }}>{key}</kbd>
                                    {hint}
                                </span>
                            ))}
                        </div>
                        <button
                            onClick={onClose}
                            style={{
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                color: kbHintClr,
                                fontSize: '18px',
                                lineHeight: 1,
                                padding: '2px',
                                borderRadius: '4px',
                            }}
                            onMouseEnter={e => e.currentTarget.style.color = '#ef5350'}
                            onMouseLeave={e => e.currentTarget.style.color = kbHintClr}
                        >
                            ×
                        </button>
                    </div>
                </div>

                {/* ── Search input ── */}
                <SymbolSearchInput value={query} onChange={setQuery} theme={theme} />

                {/* ── Category Tabs ── */}
                <SymbolSearchTabs activeTab={activeTab} onTabChange={handleTabChange} theme={theme} />

                {/* ── Results, Defaults, or Favorites ── */}
                {query.trim().length > 0
                    ? (
                        <SymbolSearchResults
                            results={results}
                            isLoading={isLoading}
                            highlightedIndex={highlightedIndex}
                            onSelect={handleSelect}
                            query={query}
                            theme={theme}
                        />
                    )
                    : (activeTab !== 'all' && defaultResults.length > 0)
                        ? (
                            <SymbolSearchResults
                                results={defaultResults}
                                isLoading={false}
                                highlightedIndex={highlightedIndex}
                                onSelect={handleSelect}
                                query=""
                                theme={theme}
                            />
                        )
                        : (
                            <SymbolSearchFavorites onSelect={handleSelect} theme={theme} />
                        )
                }
            </div>
        </div>,
        document.body
    );
}

const OPTION_INDICES = [
    { security_id: 'NIFTY', trading_symbol: 'NIFTY', symbol_name: 'NIFTY 50 Index', category: 'options', isIndexSelector: true },
    { security_id: 'BANKNIFTY', trading_symbol: 'BANKNIFTY', symbol_name: 'NIFTY BANK Index', category: 'options', isIndexSelector: true },
    { security_id: 'FINNIFTY', trading_symbol: 'FINNIFTY', symbol_name: 'NIFTY FINANCIAL SERVICES Index', category: 'options', isIndexSelector: true },
    { security_id: 'SENSEX', trading_symbol: 'SENSEX', symbol_name: 'BSE SENSEX Index', category: 'options', isIndexSelector: true },
    { security_id: 'MIDCPNIFTY', trading_symbol: 'MIDCPNIFTY', symbol_name: 'NIFTY MIDCAP SELECT Index', category: 'options', isIndexSelector: true },
    { security_id: 'BANKEX', trading_symbol: 'BANKEX', symbol_name: 'BSE BANKEX Index', category: 'options', isIndexSelector: true },
    { security_id: 'CRUDEOIL', trading_symbol: 'CRUDEOIL', symbol_name: 'MCX CRUDEOIL Future', category: 'options', isIndexSelector: true },
    { security_id: 'GOLD', trading_symbol: 'GOLD', symbol_name: 'MCX GOLD Future', category: 'options', isIndexSelector: true },
];

function groupExpiries(expiryList) {
    if (!expiryList) return [];
    const currentYear = new Date().getFullYear() % 100;
    const monthMap = {};
    const orderedMonths = [];

    expiryList.forEach(exp => {
        const parts = exp.split('-');
        if (parts.length !== 3) return;
        const [dayStr, monStr, yrStr] = parts;
        const yearNum = parseInt(yrStr, 10);

        let monthLabel = monStr.charAt(0).toUpperCase() + monStr.slice(1).toLowerCase();
        if (yearNum !== currentYear) {
            monthLabel = `${monthLabel} '${yrStr}`;
        }

        const key = `${monStr}-${yrStr}`;
        if (!monthMap[key]) {
            monthMap[key] = {
                monthLabel,
                dates: [],
                sortKey: yearNum * 12 + getMonthIndex(monStr)
            };
            orderedMonths.push(monthMap[key]);
        }
        monthMap[key].dates.push({
            dateLabel: parseInt(dayStr, 10).toString(),
            value: exp
        });
    });

    orderedMonths.sort((a, b) => a.sortKey - b.sortKey);
    orderedMonths.forEach(m => {
        m.dates.sort((a, b) => parseInt(a.dateLabel, 10) - parseInt(b.dateLabel, 10));
    });

    return orderedMonths;
}

function getMonthIndex(monStr) {
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    return months.indexOf(monStr.toUpperCase());
}

