import React from 'react';
import { calculateDayChange, normalizeDhanPrice } from '../../../utils/quantUtils';

const formatNumber = (num) => {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
};

function IndexLtpBar({ symbol, ltp: rawLtp, low: rawLow, high: rawHigh, isPageMode, closePrice }) {
  // Normalize values to handle Dhan price scaling
  const ltp = normalizeDhanPrice(rawLtp, symbol);
  const low = normalizeDhanPrice(rawLow, symbol);
  const high = normalizeDhanPrice(rawHigh, symbol);
  const close = normalizeDhanPrice(closePrice, symbol);
  const rangeVal = high - low;
  const positionPercent = rangeVal > 0 ? Math.min(100, Math.max(0, ((ltp - low) / rangeVal) * 100)) : 0;

  const finalClosePrice = close > 0 ? close : ltp;
  const metrics = calculateDayChange(ltp, finalClosePrice, symbol);
  const hasChange = finalClosePrice > 0 && ltp > 0;

  console.log(`[IndexLtpBar] symbol: ${symbol}, ltp: ${ltp}, closePrice: ${closePrice}, finalClosePrice: ${finalClosePrice}, change: ${metrics.change}, changePercent: ${metrics.changePercent}`);

  if (isPageMode) {
    return (
      <div
        className="index-ltp-section"
        style={{
          padding: '6px 12px 0 12px',
          height: '32px',
          boxSizing: 'border-box'
        }}
      >
        <div className="index-box-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <span className="chip" style={{ backgroundColor: 'var(--bg-soft)', color: 'var(--text)', margin: 0 }}>
              {symbol}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span className="index-value" style={{ color: 'var(--green, #0ca975)', margin: 0, fontWeight: '700', fontSize: ltp >= 100000 ? '12.5px' : '15px' }}>
                {ltp > 0 ? `₹${formatNumber(ltp)}` : '—'}
              </span>
              {hasChange && (
                <span style={{ color: metrics.color, fontSize: '13px', fontWeight: '600' }}>
                  {metrics.displayStr}
                </span>
              )}
            </div>
          </div>

          <div className="ltp-row" style={{ display: 'flex', alignItems: 'center', minWidth: '240px', flex: '1 1 auto', gap: '0px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0, whiteSpace: 'nowrap', paddingRight: '6px' }}>
              <span style={{ fontSize: low >= 100000 ? '10px' : '12px', color: '#ef5350', fontWeight: 600 }}>{low > 0 ? low.toFixed(2) : '—'}</span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted, #8e9aa8)', fontWeight: 400 }}>L</span>
            </div>
            <div className="ltp-bar" style={{ flexGrow: 1, margin: '0', position: 'relative' }}>
              {high > 0 && (
                <div
                  className="ltp-bubble"
                  style={{ left: `${positionPercent}%`, transition: 'left 0.2s linear' }}
                />
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0, whiteSpace: 'nowrap', paddingLeft: '6px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted, #8e9aa8)', fontWeight: 400 }}>H</span>
              <span style={{ fontSize: high >= 100000 ? '10px' : '12px', color: '#26a69a', fontWeight: 600 }}>{high > 0 ? high.toFixed(2) : '—'}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="panel index-ltp-section" style={{ padding: '6px 12px 2px 12px', marginBottom: '3px', display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
      <div className="index-box-row" style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        {/* Symbol + LTP */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <span className="chip" style={{ backgroundColor: 'var(--bg-soft)', color: 'var(--text)', margin: 0 }}>
            {symbol}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span className="index-value" style={{ color: 'var(--green, #0ca975)', margin: 0, fontWeight: '700', fontSize: ltp >= 100000 ? '12.5px' : '15px' }}>
              {ltp > 0 ? `₹${formatNumber(ltp)}` : '—'}
            </span>
            {hasChange && (
              <span style={{ color: metrics.color, fontSize: '13px', fontWeight: '600' }}>
                {metrics.displayStr}
              </span>
            )}
          </div>
        </div>

        {/* Low — Bar — High */}
        <div className="flex-grow-1" style={{ display: 'flex', alignItems: 'center', gap: '0px', minWidth: '240px', flex: '1 1 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0, whiteSpace: 'nowrap', paddingRight: '6px' }}>
            <span style={{ fontSize: low >= 100000 ? '10px' : '12px', color: '#ef5350', fontWeight: 600 }}>{low > 0 ? low.toFixed(2) : '—'}</span>
            <span style={{ fontSize: '11px', color: 'var(--text-muted, #8e9aa8)', fontWeight: 400 }}>L</span>
          </div>
          <div className="ltp-bar flex-grow-1" style={{ margin: '0', position: 'relative' }}>
            {high > 0 && (
              <div
                className="ltp-bubble"
                style={{ left: `${positionPercent}%`, transition: 'left 0.2s linear' }}
              />
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0, whiteSpace: 'nowrap', paddingLeft: '6px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted, #8e9aa8)', fontWeight: 400 }}>H</span>
            <span style={{ fontSize: high >= 100000 ? '10px' : '12px', color: '#26a69a', fontWeight: 600 }}>{high > 0 ? high.toFixed(2) : '—'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(IndexLtpBar);
