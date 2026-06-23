/**
 * quantUtils.js
 * Optimized Day Change Calculations and Reusable Utilities for TouchX.
 * Formats day absolute change and percentage change matching professional trading screens.
 */

import React, { useMemo } from 'react';

/**
 * @typedef {Object} DayChangeMetrics
 * @property {number} change - Absolute change value
 * @property {number} changePercent - Percentage change value
 * @property {string} color - CSS variable or hex code for text color
 * @property {string} displayStr - Properly formatted string, e.g. "+82.30 (+0.34%)"
 * @property {string} formattedChange - Formatted change with sign, e.g. "+82.30"
 * @property {string} formattedPercent - Formatted percent with sign, e.g. "+0.34%"
 */

/**
 * Normalizes price to handle Dhan price scaling.
 * Divides by 100 if the value is abnormally high (indicates *100 scaling by broker).
 * 
 * @param {number|string|null|undefined} price - Raw price value
 * @param {string} symbol - Trading symbol to check exceptions
 * @returns {number} Normalized price
 */
export const normalizeDhanPrice = (price, symbol = '') => {
  if (price === null || price === undefined) return 0;
  const num = Number(price);
  if (isNaN(num)) return 0;

  // Dhan scaling: Nifty index is around 24,000. If sent as 2,400,000, it is scaled by 100.
  // We check if value is extremely high (> 500,000) and not a high-priced stock like MRF.
  const upperSymbol = String(symbol).toUpperCase();
  const isMRF = upperSymbol.includes('MRF');

  if (num > 500000 && !isMRF) {
    return num / 100;
  }
  return num;
};

/**
 * Manually calculates price change and percentage change from LTP and previous close.
 * Does not rely on any broker-provided change fields.
 * 
 * @param {number|string|null|undefined} rawLtp - Last Traded Price
 * @param {number|string|null|undefined} rawPrevClose - Previous Close Price
 * @param {string} symbol - Trading symbol for price scaling normalization
 * @returns {DayChangeMetrics} Calculated change metrics
 */
export const calculateDayChange = (rawLtp, rawPrevClose, symbol = '') => {
  const ltp = normalizeDhanPrice(rawLtp, symbol);
  let prevClose = normalizeDhanPrice(rawPrevClose, symbol);

  // Sanity check: If prevClose is corrupted/collided (e.g. >15% divergence for indices),
  // reject prevClose to prevent displaying absurd change figures like +218%.
  if (ltp > 0 && prevClose > 0) {
    const ratio = Math.abs(ltp - prevClose) / prevClose;
    const isIndex = ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'SENSEX', 'BANKEX'].some(idx => String(symbol).toUpperCase().includes(idx));
    const maxAllowedDivergence = isIndex ? 0.15 : 0.60;
    if (ratio > maxAllowedDivergence) {
      prevClose = 0;
    }
  }

  if (!prevClose || prevClose <= 0 || !ltp || ltp <= 0) {
    return {
      change: 0,
      changePercent: 0,
      color: 'var(--text-muted)',
      displayStr: '0.00 (0.00%)',
      formattedChange: '0.00',
      formattedPercent: '0.00%'
    };
  }

  const change = ltp - prevClose;
  const changePercent = (change / prevClose) * 100;

  let color = 'var(--text-muted)'; // Neutral
  let sign = '';
  
  if (change > 0) {
    color = 'var(--green)';
    sign = '+';
  } else if (change < 0) {
    color = 'var(--red)';
  }

  const formattedChange = `${sign}${change.toFixed(2)}`;
  const formattedPercent = `${sign}${changePercent.toFixed(2)}%`;
  const displayStr = `${formattedChange} (${formattedPercent})`;

  return {
    change: roundToTwo(change),
    changePercent: roundToTwo(changePercent),
    color,
    displayStr,
    formattedChange,
    formattedPercent
  };
};

/**
 * Rounds a number to exactly two decimal places.
 * @param {number} num 
 * @returns {number}
 */
const roundToTwo = (num) => {
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

/**
 * Custom hook to calculate change metrics with dependency-based memoization.
 * 
 * @param {number|null} ltp 
 * @param {number|null} prevClose 
 * @param {string} symbol 
 * @returns {DayChangeMetrics}
 */
export const useIndexDayChange = (ltp, prevClose, symbol = '') => {
  return useMemo(() => {
    return calculateDayChange(ltp, prevClose, symbol);
  }, [ltp, prevClose, symbol]);
};

/**
 * Reusable, memoized React Component to display price change.
 * Prevents re-renders if the calculated metrics remain identical.
 */
export const IndexChangeDisplay = React.memo(({ ltp, prevClose, symbol = '', style = {} }) => {
  const { color, displayStr } = useIndexDayChange(ltp, prevClose, symbol);

  return React.createElement(
    'span',
    {
      style: {
        color,
        fontSize: '13px',
        fontWeight: '600',
        transition: 'color 0.15s ease',
        ...style
      }
    },
    displayStr
  );
});

IndexChangeDisplay.displayName = 'IndexChangeDisplay';
