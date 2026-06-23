import React from 'react';
import CustomDropdown from '../../common/CustomDropdown';

export default function StrikeSelector({
  label,
  strike,
  options,
  onChangeStrike,
  onShiftStrike,
  ltp,
  isCE = true,
  onChartClick = null,
  segment = 'OPTIONS',
  futureSymbol = ''
}) {
  return (
    <div className="strike-box" style={{ padding: '6px 0 0px 0', flexGrow: 1, minWidth: 0, margin: 0, boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%', alignItems: isCE ? 'flex-start' : 'flex-end' }}>
        <div className="strike-label strike-small" style={{ margin: 0, padding: '0 2px', justifyContent: isCE ? 'flex-start' : 'flex-end', fontSize: '13.5px', height: '18px', display: 'flex', alignItems: 'center' }}>
          {label}
        </div>
        <div className="strike-select-container" style={{ minHeight: '26px', height: '26px', borderRadius: '6px', width: '100%', display: 'flex', alignItems: 'center', position: 'relative' }}>
          {segment === 'FUTURES' ? (
            <div className="futures-contract-display" style={{
              width: '100%',
              minHeight: '24px',
              lineHeight: '24px',
              background: 'transparent',
              color: 'inherit',
              padding: isCE ? '0 4px' : '0 20px 0 4px',
              borderRadius: '4px',
              fontSize: '13px',
              fontWeight: '600',
              fontFamily: 'monospace',
              border: 'none',
              textAlign: isCE ? 'left' : 'right',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              boxSizing: 'border-box'
            }}>
              {futureSymbol || 'No Future'}
            </div>
          ) : (
            <>
              <CustomDropdown
                value={strike}
                options={options}
                onChange={onChangeStrike}
                placeholder="No Strike"
                showArrow={false}
                triggerStyle={{
                  height: '24px',
                  padding: '0 25px 0 8px',
                  border: 'none',
                  backgroundColor: 'transparent',
                  fontSize: '14px'
                }}
                menuStyle={{
                  maxHeight: '200px',
                  overflowY: 'auto',
                  width: 'max-content',
                  minWidth: '100%',
                  maxWidth: '220px',
                  left: isCE ? '0' : 'auto',
                  right: isCE ? 'auto' : '0'
                }}
                itemStyle={{
                  fontSize: '12px',
                  padding: '4px 8px'
                }}
              />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onShiftStrike('up');
                }}
                className="strike-select-arrow-up"
                title="Shift Strike Up (Higher)"
                style={{ top: '2px' }}
              >
                ▲
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onShiftStrike('down');
                }}
                className="strike-select-arrow-down"
                title="Shift Strike Down (Lower)"
                style={{ bottom: '2px' }}
              >
                ▼
              </button>
            </>
          )}
        </div>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: isCE ? 'flex-start' : 'flex-end',
          gap: '6px',
          width: '100%',
          marginTop: '13px',
          paddingLeft: isCE ? '2px' : '0px',
          paddingRight: isCE ? '0px' : '2px',
        }}>
          {!isCE && onChartClick && (segment === 'FUTURES' || strike) && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onChartClick();
              }}
              title="View Option Chart"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--gold)',
                cursor: 'pointer',
                padding: '0 2px',
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.15s ease',
                lineHeight: 1
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--blue)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--gold)'; }}
            >
              <i className="fa-solid fa-chart-line"></i>
            </button>
          )}
          <span style={{
            fontSize: ltp >= 100000 ? '11px' : '14px',
            fontWeight: '700',
            color: 'var(--green)',
            lineHeight: 1.2
          }}>
            LTP : {ltp > 0 ? `₹${ltp.toFixed(2)}` : '-'}
          </span>
          {isCE && onChartClick && (segment === 'FUTURES' || strike) && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onChartClick();
              }}
              title="View Option Chart"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--gold)',
                cursor: 'pointer',
                padding: '0 2px',
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.15s ease',
                lineHeight: 1
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--blue)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--gold)'; }}
            >
              <i className="fa-solid fa-chart-line"></i>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
