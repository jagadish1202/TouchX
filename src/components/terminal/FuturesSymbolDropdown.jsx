import React, { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../../utils/api';

/**
 * FuturesSymbolDropdown
 * ─────────────────────
 * Searchable base underlying symbol picker (Indices & Stocks) for Futures mode.
 * Shows index names first, then a divider, then stock names.
 * Fetches F&O base symbols from /api/v1/search/base-symbols when opened.
 */

// Helper to escape regex special characters
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Highlight letters/substring that match the search query (case-insensitive)
function highlightText(text, query) {
  if (!query || !text) return text;
  const cleanQuery = query.trim();
  if (!cleanQuery) return text;

  try {
    const escaped = escapeRegExp(cleanQuery);
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = String(text).split(regex);
    const highlightColor = '#2962ff';

    return (
      <>
        {parts.map((part, i) =>
          part.toLowerCase() === cleanQuery.toLowerCase() ? (
            <span key={i} style={{ color: highlightColor, fontWeight: '700' }}>
              {part}
            </span>
          ) : (
            part
          )
        )}
      </>
    );
  } catch (err) {
    return text;
  }
}

// Fallback stock symbols if API fetch fails
const fallbackStocks = [
  'ABB', 'ABCAPITAL', 'ADANIENSOL', 'ADANIENT', 'ADANIGREEN',
  'ADANIPORTS', 'ADANIPOWER', 'ALKEM', 'AMBER', 'AMBUJACEM', 'ANGELONE',
  'APLAPOLLO', 'APOLLOHOSP', 'ASHOKLEY', 'ASIANPAINT', 'ASTRAL', 'AUBANK',
  'AUROPHARMA', 'AXISBANK', 'BAJAJ-AUTO', 'BAJAJFINSV', 'BAJAJHLDNG',
  'BAJFINANCE', 'BANDHANBNK', 'BANKBARODA', 'BANKINDIA', 'BDL', 'BEL',
  'BHARATFORG', 'BHARTIARTL', 'BHEL', 'BIOCON', 'WIPRO', 'RELIANCE', 'TCS',
  'INFY', 'HDFCBANK', 'ICICIBANK', 'SBIN', 'TATAMOTORS', 'ITC', 'LTIM'
];

export default function FuturesSymbolDropdown({ value, onChange, exchange = '', disabled = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [indicesList, setIndicesList] = useState([
    'NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'SENSEX', 'BANKEX', 'CRUDEOIL', 'GOLD'
  ]);
  const [stocksList, setStocksList] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Fetch F&O base symbols from backend
  const fetchBaseSymbols = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/api/v1/search/base-symbols');
      if (res && res.success) {
        if (Array.isArray(res.indices)) {
          // Merge indices and ensure CRUDEOIL and GOLD are included
          const mergedIndices = Array.from(new Set([...res.indices, 'CRUDEOIL', 'GOLD']));
          setIndicesList(mergedIndices);
        }
        if (Array.isArray(res.stocks)) {
          setStocksList(res.stocks);
        }
      }
    } catch (err) {
      console.warn('[FuturesSymbolDropdown] Failed to fetch base-symbols:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Fetch symbols when dropdown opens and auto-focus search input
  useEffect(() => {
    if (isOpen) {
      fetchBaseSymbols();
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [isOpen, fetchBaseSymbols]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isOpen]);

  // Handle symbol selection — resolve exchange and pass to parent
  const handleSelect = (symName) => {
    let symExchange = 'NSE';
    if (['SENSEX', 'BANKEX'].includes(symName)) {
      symExchange = 'BSE';
    } else if (['CRUDEOIL', 'GOLD'].includes(symName)) {
      symExchange = 'MCX';
    }
    onChange(symName, symExchange);
    setIsOpen(false);
    setQuery('');
  };

  // Filter results by search query
  const filteredIndices = indicesList.filter(s =>
    s.toLowerCase().includes(query.toLowerCase())
  );

  const activeStocks = stocksList.length > 0 ? stocksList : fallbackStocks;
  const filteredStocks = activeStocks.filter(s =>
    s.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div
      ref={containerRef}
      style={{ position: 'relative', width: '100%', userSelect: 'none' }}
    >
      {/* ── Trigger ─────────────────────────────────────────────────────────── */}
      <div
        onClick={() => { if (!disabled) setIsOpen(prev => !prev); }}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: disabled ? 'not-allowed' : 'pointer',
          width: '100%',
          height: '24px',
          color: disabled ? 'var(--text-muted, #666)' : 'var(--text)',
          fontSize: '14px',
          fontWeight: 'normal',
          opacity: disabled ? 0.45 : 1,
          boxSizing: 'border-box',
        }}
      >
        <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
          {value || 'Select…'}
        </span>
        <span style={{ fontSize: '9px', marginLeft: '6px', opacity: 0.6 }}>▼</span>
      </div>

      {/* ── Dropdown Panel ──────────────────────────────────────────────────── */}
      {isOpen && !disabled && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            backgroundColor: 'var(--bg-panel)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            boxShadow: '0 8px 28px rgba(0,0,0,0.35)',
            zIndex: 9999,
            width: '240px',
            boxSizing: 'border-box',
            overflow: 'hidden',
          }}
        >
          {/* Search box */}
          <div style={{
            padding: '8px 10px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted, #888)" strokeWidth="2.5">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search symbols…"
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                fontSize: '12px',
                color: 'var(--text)',
                caretColor: 'var(--green)',
              }}
            />
            {isLoading && (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted,#888)" strokeWidth="2"
                style={{ animation: 'spin 1s linear infinite', flexShrink: 0 }}>
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
              </svg>
            )}
          </div>

          {/* Symbol List */}
          <div style={{ maxHeight: '260px', overflowY: 'auto' }}>
            {filteredIndices.length === 0 && filteredStocks.length === 0 && !isLoading && (
              <div style={{ padding: '16px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted, #888)' }}>
                No symbols found
              </div>
            )}
            {(() => {
              // Section header renderer
              const renderSectionHeader = (title) => (
                <div
                  key={`section-${title}`}
                  style={{
                    padding: '8px 12px 6px 12px',
                    fontSize: '11px',
                    color: 'var(--text-muted, #777)',
                    backgroundColor: 'rgba(255, 255, 255, 0.03)',
                    borderBottom: '1px solid var(--border)',
                    userSelect: 'none',
                  }}
                >
                  <div style={{ textAlign: 'center', fontSize: '11px', fontWeight: 'bold', color: 'var(--green)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    {title}
                  </div>
                </div>
              );

              // Individual symbol item renderer
              const renderItem = (symName) => {
                const isSelected = symName === value;
                const isCore = indicesList.includes(symName);
                let symExchange = 'NSE';
                if (['SENSEX', 'BANKEX'].includes(symName)) {
                  symExchange = 'BSE';
                } else if (['CRUDEOIL', 'GOLD'].includes(symName)) {
                  symExchange = 'MCX';
                }

                return (
                  <div
                    key={symName}
                    onClick={() => handleSelect(symName)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '7px 12px',
                      cursor: 'pointer',
                      backgroundColor: isSelected ? 'var(--bg-soft)' : 'transparent',
                      borderBottom: '1px solid var(--border)',
                      transition: 'background-color 0.1s ease',
                    }}
                    onMouseEnter={e => { if (!isSelected) e.currentTarget.style.backgroundColor = 'var(--bg-soft)'; }}
                    onMouseLeave={e => { if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent'; }}
                  >
                    {/* Symbol name */}
                    <span style={{
                      fontSize: '13px',
                      fontWeight: isCore ? '700' : '500',
                      color: isSelected ? 'var(--green)' : isCore ? 'var(--text)' : 'var(--text-muted, #aaa)',
                    }}>
                      {highlightText(symName, query)}
                    </span>

                    {/* Right: exchange badge */}
                    <span style={{
                      fontSize: '9px',
                      fontWeight: '700',
                      padding: '1px 6px',
                      borderRadius: '12px',
                      background: symExchange === 'BSE' ? 'rgba(249,115,22,0.12)' : symExchange === 'MCX' ? 'rgba(156,39,176,0.12)' : 'rgba(33,150,243,0.12)',
                      color: symExchange === 'BSE' ? '#f97316' : symExchange === 'MCX' ? '#ab47bc' : '#64b5f6',
                      border: `1px solid ${symExchange === 'BSE' ? '#f97316' : symExchange === 'MCX' ? '#ab47bc' : '#1976d2'}`,
                      letterSpacing: '0.4px',
                    }}>
                      {symExchange}
                    </span>
                  </div>
                );
              };

              // Build rendered items list
              const renderedItems = [];
              if (filteredIndices.length > 0) {
                filteredIndices.forEach(sym => renderedItems.push(renderItem(sym)));
              }

              if (filteredStocks.length > 0) {
                renderedItems.push(renderSectionHeader("stocks"));
                filteredStocks.forEach(sym => renderedItems.push(renderItem(sym)));
              }

              return renderedItems;
            })()}
          </div>
        </div>
      )}

      {/* Spin animation for loading indicator */}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
