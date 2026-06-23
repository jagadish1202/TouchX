import React from 'react';
import AnalyticsDropdown from './AnalyticsDropdown';
import MaxPain from './MaxPain';

const formatCompactValue = (num) => {
  if (num >= 10000000) return (num / 10000000).toFixed(1) + 'Cr';
  if (num >= 100000) return (num / 100000).toFixed(1) + 'L';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toString();
};

export default function StrikeDepth({ depth, onOptionChain, showAnalyticsDropdown = false, optionChain = null, expiry = '', showMaxPain = true }) {

  const totalBids = depth.reduce((sum, row) => {
    const val = parseInt(row.bidQty ?? row.bid, 10);
    return isNaN(val) ? sum : sum + val;
  }, 0);
  const totalAsks = depth.reduce((sum, row) => {
    const val = parseInt(row.askQty ?? row.ask, 10);
    return isNaN(val) ? sum : sum + val;
  }, 0);
  const totalBidsAndAsks = totalBids + totalAsks;
  const bidsPercent = totalBidsAndAsks > 0 ? (totalBids / totalBidsAndAsks) * 100 : 0;
  const asksPercent = totalBidsAndAsks > 0 ? (totalAsks / totalBidsAndAsks) * 100 : 0;

  return (
    <>
      <div className="depth-table" style={{ width: 'calc(100% - 20px)' }}>
        <div className="depth-level depth-level-header" style={{ padding: '2px 6px', gap: '12px' }}>
          <div className="depth-label">Bid(Q)</div>
          <div className="depth-label">Bid(P)</div>
          <div className="depth-label">Ask(P)</div>
          <div className="depth-label">Ask(Q)</div>
        </div>
        {depth.map((row, idx) => {
          const bidQtyStr = String(row.bidQty ?? row.bid);
          const askQtyStr = String(row.askQty ?? row.ask);
          const bidPriceVal = typeof row.bidPrice === 'number' ? row.bidPrice.toFixed(2) : (row.bidPrice ?? row.price);
          const askPriceVal = typeof row.askPrice === 'number' ? row.askPrice.toFixed(2) : (row.askPrice ?? row.price);
          
          const bidQtyFontSize = bidQtyStr.length >= 6 ? '10.5px' : '12px';
          const askQtyFontSize = askQtyStr.length >= 6 ? '10.5px' : '12px';
          
          const bidPriceNum = parseFloat(bidPriceVal);
          const askPriceNum = parseFloat(askPriceVal);
          const bidPriceFontSize = (!isNaN(bidPriceNum) && bidPriceNum >= 100000) ? '10.5px' : '12px';
          const askPriceFontSize = (!isNaN(askPriceNum) && askPriceNum >= 100000) ? '10.5px' : '12px';

          return (
            <div className="depth-level" data-level={3 - idx} key={idx} style={{ padding: '2px 6px', gap: '12px' }}>
              <div className="depth-qty" style={{ color: 'var(--green)', fontSize: bidQtyFontSize }}>
                {bidQtyStr}
              </div>
              <div className="depth-price-val" style={{ color: 'var(--green)', fontSize: bidPriceFontSize }}>
                {bidPriceVal}
              </div>
              <div className="depth-price-val" style={{ color: 'var(--red)', fontSize: askPriceFontSize }}>
                {askPriceVal}
              </div>
              <div className="depth-qty" style={{ color: 'var(--red)', fontSize: askQtyFontSize }}>
                {askQtyStr}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bids/Offers Compact Bar */}
      <div style={{ width: 'calc(100% - 20px)', padding: '0 6px', whiteSpace: 'nowrap', marginTop: '2px', fontSize: '9px', color: 'var(--text-muted)' }}>
        <div className="d-flex justify-content-between text-uppercase" style={{ fontWeight: '600', fontSize: '9px', letterSpacing: '0.3px' }}>
          <span style={{ color: 'var(--green)' }}>B: {totalBidsAndAsks > 0 ? bidsPercent.toFixed(1) : '0.0'}% ({formatCompactValue(totalBids)})</span>
          <span style={{ color: 'var(--red)' }}>A: {totalBidsAndAsks > 0 ? asksPercent.toFixed(1) : '0.0'}% ({formatCompactValue(totalAsks)})</span>
        </div>
        <div style={{ display: 'flex', height: '1px', gap: '0px', marginTop: '1px', backgroundColor: 'rgba(255, 255, 255, 0.05)', borderRadius: '1px', overflow: 'hidden' }}>
          {totalBidsAndAsks > 0 ? (
            <>
              <div style={{ width: `${bidsPercent}%`, backgroundColor: 'var(--green)', transition: 'width 0.3s ease' }} />
              <div style={{ width: `${asksPercent}%`, backgroundColor: 'var(--red)', transition: 'width 0.3s ease' }} />
            </>
          ) : (
            <div style={{ width: '100%', backgroundColor: 'var(--border)' }} />
          )}
        </div>
      </div>

      {/* Max Pain Display */}
      {showMaxPain && <MaxPain optionChain={optionChain} expiry={expiry} />}

      {/* Analytics & Option Chain Dropdown */}
      {showAnalyticsDropdown && <AnalyticsDropdown onOptionChain={onOptionChain} />}
    </>
  );
}

