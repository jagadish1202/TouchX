import React from 'react';

/**
 * Format the expiry date from YYYY-MM-DD to DD-MMM-YY (e.g. 19-JUN-26)
 */
function formatExpiry(dateStr) {
    if (!dateStr) return '';
    try {
        const d = new Date(dateStr + 'T00:00:00Z');
        const day = String(d.getUTCDate()).padStart(2, '0');
        const mon = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase();
        const yr = String(d.getUTCFullYear()).slice(-2);
        return `${day}-${mon}-${yr}`;
    } catch {
        return dateStr;
    }
}

/**
 * Category badge colours
 */
const BADGE_COLORS = {
    options: { bg: 'rgba(156, 39, 176, 0.15)', color: '#ce93d8', border: '#9c27b0' },
    futures: { bg: 'rgba(255, 152, 0, 0.12)', color: '#ffb74d', border: '#f57c00' },
    stocks: { bg: 'rgba(33, 150, 243, 0.12)', color: '#64b5f6', border: '#1976d2' },
    indices: { bg: 'rgba(76, 175, 80, 0.12)', color: '#81c784', border: '#388e3c' },
    other: { bg: 'rgba(120,120,120,0.1)', color: '#aaa', border: '#555' },
};

function CategoryBadge({ category }) {
    const c = BADGE_COLORS[category] || BADGE_COLORS.other;
    return (
        <span style={{
            fontSize: '9px',
            fontWeight: '700',
            padding: '2px 7px',
            borderRadius: '20px',
            background: c.bg,
            color: c.color,
            border: `1px solid ${c.border}`,
            letterSpacing: '0.5px',
            textTransform: 'uppercase',
            flexShrink: 0,
        }}>
            {category}
        </span>
    );
}

/**
 * Render a single result row with category-specific formatting.
 *
 * Options:  NIFTY 24000 CE | 19-JUN-26 | NSE | [options]
 * Futures:  NIFTY JUN FUT  | 19-JUN-26 | NSE | [futures]
 * Stocks:   RELIANCE        | Reliance Industries | NSE | [stock]
 * Indices:  NIFTY           | Nifty 50 Index | NSE | [index]
 */
function ResultRow({ item, isHighlighted, onClick, theme }) {
    const isLight = theme === 'light';

    const bgHover = isLight ? '#f1f5f9' : '#252525';
    const bgActive = isLight ? '#dbeafe' : '#172a3a';
    const textMain = isLight ? '#0f172a' : '#e0e0e0';
    const textSub = isLight ? '#475569' : '#777';
    const divider = isLight ? '#e2e8f0' : '#1e1e1e';

    /* Build primary label */
    let primary = item.trading_symbol || item.symbol_name || '';
    let secondary = '';

    if (item.category === 'options') {
        const parts = (item.trading_symbol || '').split('-');
        if (parts.length >= 4) {
            primary = `${parts[0]} ${parts[2]} ${parts[3]}`;
        }
        secondary = [
            item.expiry_date ? formatExpiry(item.expiry_date) : '',
            item.exchange,
        ].filter(Boolean).join(' · ');
    } else if (item.category === 'futures') {
        secondary = [
            item.expiry_date ? formatExpiry(item.expiry_date) : '',
            item.exchange,
        ].filter(Boolean).join(' · ');
    } else if (item.category === 'stocks') {
        secondary = [item.symbol_name, item.exchange].filter(Boolean).join(' · ');
        primary = item.trading_symbol || item.symbol_name || '';
    } else {
        // indices / other
        secondary = item.exchange || '';
    }

    return (
        <div
            onClick={onClick}
            style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 16px',
                cursor: 'pointer',
                backgroundColor: isHighlighted ? bgActive : 'transparent',
                borderBottom: `1px solid ${divider}`,
                borderLeft: isHighlighted ? '3px solid #00b4d8' : '3px solid transparent',
                transition: 'background-color 0.1s ease',
                minHeight: '42px',
                gap: '8px',
            }}
            onMouseEnter={e => { if (!isHighlighted) e.currentTarget.style.backgroundColor = bgHover; }}
            onMouseLeave={e => { if (!isHighlighted) e.currentTarget.style.backgroundColor = 'transparent'; }}
        >
            {/* Left: symbol info */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                <span style={{
                    fontSize: '13px',
                    fontWeight: '600',
                    color: textMain,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                }}>
                    {primary}
                </span>
                {secondary && (
                    <span style={{ fontSize: '11px', color: textSub, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {secondary}
                    </span>
                )}
            </div>

            {/* Right: category badge + lot size */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                {item.lot_size && item.lot_size > 1 && (
                    <span style={{ fontSize: '10px', color: textSub }}>
                        Lot {item.lot_size}
                    </span>
                )}
                <CategoryBadge category={item.category} />
            </div>
        </div>
    );
}

/**
 * SymbolSearchResults — scrollable list of search results with keyboard navigation support.
 */
export default function SymbolSearchResults({ results, isLoading, highlightedIndex, onSelect, query, theme = 'dark' }) {
    const isLight = theme === 'light';
    const textMuted = isLight ? '#94a3b8' : '#555';

    if (isLoading) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px 0', color: textMuted, fontSize: '13px', gap: '8px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: 'spin 1s linear infinite' }}>
                    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                </svg>
                Searching…
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    if (results.length === 0 && query.length > 0) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 24px', color: textMuted, textAlign: 'center' }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={textMuted} strokeWidth="1.5" style={{ marginBottom: '12px', opacity: 0.5 }}>
                    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <div style={{ fontSize: '13px', fontWeight: '600', marginBottom: '4px' }}>No results for "{query}"</div>
                <div style={{ fontSize: '12px' }}>Try a different symbol or category</div>
            </div>
        );
    }

    return (
        <div style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
            {results.map((item, idx) => (
                <ResultRow
                    key={`${item.security_id}-${idx}`}
                    item={item}
                    isHighlighted={idx === highlightedIndex}
                    onClick={() => onSelect(item)}
                    theme={theme}
                />
            ))}
        </div>
    );
}
