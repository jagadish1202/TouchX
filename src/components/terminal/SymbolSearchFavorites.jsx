import React, { useState, useCallback } from 'react';

const RECENTS_KEY = 'touchx_symbol_recents';
const FAVORITES_KEY = 'touchx_symbol_favorites';
const MAX_RECENTS = 10;

/* ── localStorage helpers ── */
export function getRecentSearches() {
    try { return JSON.parse(localStorage.getItem(RECENTS_KEY) || '[]'); }
    catch { return []; }
}

export function addRecentSearch(item) {
    try {
        let recents = getRecentSearches();
        recents = recents.filter(r => r.security_id !== item.security_id);
        recents.unshift(item);
        recents = recents.slice(0, MAX_RECENTS);
        localStorage.setItem(RECENTS_KEY, JSON.stringify(recents));
    } catch { /* ignore */ }
}

export function getFavorites() {
    try { return JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]'); }
    catch { return []; }
}

export function toggleFavorite(item) {
    try {
        let favs = getFavorites();
        const exists = favs.some(f => f.security_id === item.security_id);
        if (exists) {
            favs = favs.filter(f => f.security_id !== item.security_id);
        } else {
            favs.unshift(item);
        }
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs));
        return !exists;
    } catch { return false; }
}

export function isFavorite(securityId) {
    return getFavorites().some(f => f.security_id === securityId);
}

/* ── Small pill chip for a quick-select symbol ── */
function SymbolChip({ item, onSelect, onStar, starred, theme }) {
    const isLight = theme === 'light';
    const isTeal = theme === 'teal';
    const chipBg = isLight ? '#f1f5f9' : isTeal ? '#0b3a3d' : '#222';
    const chipText = isLight ? '#0f172a' : '#ddd';
    const border = isLight ? '#cbd5e1' : '#333';

    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 10px',
                borderRadius: '6px',
                background: chipBg,
                border: `1px solid ${border}`,
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '600',
                color: chipText,
                transition: 'all 0.12s ease',
            }}
            onMouseEnter={e => e.currentTarget.style.borderColor = '#00b4d8'}
            onMouseLeave={e => e.currentTarget.style.borderColor = border}
        >
            <span onClick={() => onSelect(item)} style={{ flex: 1, whiteSpace: 'nowrap' }}>
                {item.trading_symbol || item.symbol_name}
            </span>
            {/* Star toggle */}
            <span
                onClick={e => { e.stopPropagation(); onStar(item); }}
                title={starred ? 'Remove from favorites' : 'Add to favorites'}
                style={{ color: starred ? '#f59e0b' : '#555', fontSize: '11px', lineHeight: 1, cursor: 'pointer' }}
            >
                {starred ? '★' : '☆'}
            </span>
        </div>
    );
}

/**
 * SymbolSearchFavorites — shown when the search query is empty.
 * Displays recent searches and starred favorites, both stored in localStorage.
 */
export default function SymbolSearchFavorites({ onSelect, theme = 'dark' }) {
    const isLight = theme === 'light';
    const textMuted = isLight ? '#94a3b8' : '#555';
    const textLabel = isLight ? '#475569' : '#888';
    const divider = isLight ? '#e2e8f0' : '#1e1e1e';

    // Force re-render when user toggles a star
    const [, forceUpdate] = useState(0);
    const refresh = useCallback(() => forceUpdate(n => n + 1), []);

    const recents = getRecentSearches();
    const favorites = getFavorites();

    const handleStar = (item) => {
        toggleFavorite(item);
        refresh();
    };

    const Section = ({ title, icon, items }) => {
        if (!items || items.length === 0) return null;
        return (
            <div style={{ padding: '12px 16px', borderBottom: `1px solid ${divider}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
                    <span style={{ fontSize: '11px' }}>{icon}</span>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: textLabel, textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                        {title}
                    </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {items.map((item, idx) => (
                        <SymbolChip
                            key={`${item.security_id}-${idx}`}
                            item={item}
                            onSelect={onSelect}
                            onStar={handleStar}
                            starred={isFavorite(item.security_id)}
                            theme={theme}
                        />
                    ))}
                </div>
            </div>
        );
    };

    if (recents.length === 0 && favorites.length === 0) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 24px', color: textMuted, textAlign: 'center' }}>
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke={textMuted} strokeWidth="1.5" style={{ marginBottom: '12px', opacity: 0.4 }}>
                    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <div style={{ fontSize: '13px', fontWeight: '600', marginBottom: '4px' }}>Search for a symbol</div>
                <div style={{ fontSize: '12px' }}>Type NIFTY, RELIANCE, SENSEX...</div>
            </div>
        );
    }

    return (
        <div style={{ overflowY: 'auto', flex: 1 }}>
            <Section title="Favorites" icon="★" items={favorites} />
            <Section title="Recent" icon="🕐" items={recents} />
        </div>
    );
}
