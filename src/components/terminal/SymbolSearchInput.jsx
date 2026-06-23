import React, { useRef, useEffect } from 'react';

/**
 * SymbolSearchInput — The auto-focused search input bar inside SymbolSearchModal.
 * Emits onChange immediately on every keystroke (debouncing is handled in SymbolSearchModal).
 */
export default function SymbolSearchInput({ value, onChange, theme = 'dark' }) {
    const inputRef = useRef(null);
    const isLight = theme === 'light';
    const isTeal = theme === 'teal';

    useEffect(() => {
        // Auto-focus when mounted
        if (inputRef.current) {
            inputRef.current.focus();
        }
    }, []);

    const bg = isLight ? '#f1f5f9' : isTeal ? '#0b3a3d' : '#1e1e1e';
    const border = isLight ? '#cbd5e1' : isTeal ? '#0f858b' : '#333';
    const text = isLight ? '#0f172a' : '#e0e0e0';
    const icon = isLight ? '#64748b' : '#666';

    return (
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', padding: '12px 16px', borderBottom: `1px solid ${isLight ? '#e2e8f0' : '#222'}` }}>
            {/* Search icon */}
            <svg
                width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke={icon} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                style={{ position: 'absolute', left: '28px', pointerEvents: 'none', flexShrink: 0 }}
            >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>

            <input
                ref={inputRef}
                type="text"
                value={value}
                onChange={e => onChange(e.target.value)}
                placeholder="Search symbol, e.g. NIFTY, RELIANCE, SENSEX..."
                autoComplete="off"
                spellCheck={false}
                style={{
                    width: '100%',
                    background: bg,
                    border: `1.5px solid ${border}`,
                    borderRadius: '8px',
                    padding: '10px 36px 10px 40px',
                    fontSize: '14px',
                    color: text,
                    outline: 'none',
                    letterSpacing: '0.3px',
                    transition: 'border-color 0.15s ease',
                    boxSizing: 'border-box',
                }}
                onFocus={e => { e.target.style.borderColor = isTeal ? '#00e5ff' : isLight ? '#3b82f6' : '#00b4d8'; }}
                onBlur={e => { e.target.style.borderColor = border; }}
            />

            {/* Clear button */}
            {value.length > 0 && (
                <button
                    onClick={() => onChange('')}
                    title="Clear search"
                    style={{
                        position: 'absolute',
                        right: '24px',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: icon,
                        fontSize: '16px',
                        lineHeight: 1,
                        padding: '4px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                    onMouseEnter={e => e.currentTarget.style.color = '#ef5350'}
                    onMouseLeave={e => e.currentTarget.style.color = icon}
                >
                    ×
                </button>
            )}
        </div>
    );
}
