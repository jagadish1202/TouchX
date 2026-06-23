import React from 'react';

const TABS = [
    { id: 'all', label: 'All' },
    { id: 'options', label: 'Options' },
    { id: 'stocks', label: 'Stocks' },
    { id: 'futures', label: 'Futures' },
    { id: 'indices', label: 'Indices' },
];

/**
 * SymbolSearchTabs — horizontal pill tab bar to filter search results by instrument category.
 */
export default function SymbolSearchTabs({ activeTab, onTabChange, theme = 'dark' }) {
    const isLight = theme === 'light';
    const isTeal = theme === 'teal';

    const bgActive = isTeal ? '#00b4d8' : isLight ? '#3b82f6' : '#00b4d8';
    const bgInactive = isLight ? 'transparent' : 'transparent';
    const txtActive = '#ffffff';
    const txtInactive = isLight ? '#475569' : '#888';
    const borderColor = isLight ? '#e2e8f0' : '#222';

    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '8px 16px',
                borderBottom: `1px solid ${borderColor}`,
                overflowX: 'auto',
                scrollbarWidth: 'none',
            }}
        >
            {TABS.map(tab => {
                const isActive = activeTab === tab.id;
                return (
                    <button
                        key={tab.id}
                        onClick={() => onTabChange(tab.id)}
                        style={{
                            padding: '4px 12px',
                            borderRadius: '20px',
                            border: isActive
                                ? `1.5px solid ${bgActive}`
                                : `1.5px solid ${isLight ? '#cbd5e1' : '#333'}`,
                            background: isActive ? bgActive : bgInactive,
                            color: isActive ? txtActive : txtInactive,
                            fontSize: '11px',
                            fontWeight: isActive ? '700' : '500',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            transition: 'all 0.15s ease',
                            letterSpacing: '0.3px',
                            flexShrink: 0,
                        }}
                        onMouseEnter={e => {
                            if (!isActive) {
                                e.currentTarget.style.borderColor = bgActive;
                                e.currentTarget.style.color = bgActive;
                            }
                        }}
                        onMouseLeave={e => {
                            if (!isActive) {
                                e.currentTarget.style.borderColor = isLight ? '#cbd5e1' : '#333';
                                e.currentTarget.style.color = txtInactive;
                            }
                        }}
                    >
                        {tab.label}
                    </button>
                );
            })}
        </div>
    );
}
