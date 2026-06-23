/**
 * Checks if the Indian Stock Market (NSE/BSE) is currently open.
 * Trading Hours: Monday to Friday, 9:15 AM to 3:30 PM IST (UTC +5:30).
 * 
 * @returns {boolean} True if market is currently open, false otherwise.
 */
export function isIndianMarketOpen(symbol = '') {
  const now = new Date();

  try {
    // Format current time in Asia/Kolkata (Indian Standard Time)
    const options = { timeZone: 'Asia/Kolkata', hour12: false };

    const formattedParts = new Intl.DateTimeFormat('en-US', {
      ...options,
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric'
    }).formatToParts(now);

    const partMap = {};
    formattedParts.forEach(p => { partMap[p.type] = p.value; });

    const weekday = partMap.weekday; // 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'
    const hour = parseInt(partMap.hour, 10);
    const minute = parseInt(partMap.minute, 10);

    // Indian markets are closed on weekends
    if (weekday === 'Sat' || weekday === 'Sun') {
      return false;
    }

    const minutesSinceMidnight = hour * 60 + minute;
    const symUpper = (symbol || '').toUpperCase();
    const isMcx = symUpper.includes('CRUDEOIL') || symUpper.includes('GOLD') || symUpper.includes('MCX');

    if (isMcx) {
      // MCX Trading hours: 9:00 AM to 11:55 PM (540 to 1435 minutes since midnight)
      return minutesSinceMidnight >= 540 && minutesSinceMidnight <= 1435;
    }

    // Trading hours: 9:15 AM to 3:30 PM (555 to 930 minutes since midnight)
    const startMinutes = 9 * 60 + 15; // 9:15 AM
    const endMinutes = 15 * 60 + 30;  // 3:30 PM

    return minutesSinceMidnight >= startMinutes && minutesSinceMidnight <= endMinutes;
  } catch (e) {
    // Robust local timezone fallback if Intl fails (assuming IST local timezone or fallback)
    const day = now.getDay();
    if (day === 0 || day === 6) return false; // Weekend

    const hour = now.getHours();
    const minute = now.getMinutes();
    const minutes = hour * 60 + minute;
    
    const symUpper = (symbol || '').toUpperCase();
    const isMcx = symUpper.includes('CRUDEOIL') || symUpper.includes('GOLD') || symUpper.includes('MCX');
    if (isMcx) {
      return minutes >= 540 && minutes <= 1435;
    }
    return minutes >= 555 && minutes <= 930;
  }
}

export const CLOSING_INDEX_VALUES = {
  SENSEX: { ltp: 82500.00, high: 82800.00, low: 82200.00 },
  NIFTY: { ltp: 25200.00, high: 25350.00, low: 25050.00 },
  BANKNIFTY: { ltp: 55500.00, high: 55800.00, low: 55200.00 },
  FINNIFTY: { ltp: 26500.00, high: 26700.00, low: 26300.00 },
  MIDCPNIFTY: { ltp: 14800.00, high: 14900.00, low: 14700.00 },
  BANKEX: { ltp: 63000.00, high: 63300.00, low: 62700.00 },
  CRUDEOIL: { ltp: 7600.00, high: 7650.00, low: 7550.00 },
  GOLD: { ltp: 140000.00, high: 140500.00, low: 139500.00 }
};

export function getClosingTimeValues(symbol) {
  const symUpper = symbol ? symbol.toUpperCase().replace(/\s/g, '') : '';
  // Sort keys by length descending to match specific names first (e.g. BANKNIFTY before NIFTY)
  const sortedKeys = Object.keys(CLOSING_INDEX_VALUES).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    if (symUpper.includes(key)) {
      return CLOSING_INDEX_VALUES[key];
    }
  }
  // Default fallback if not matched
  return { ltp: 25200.00, high: 25350.00, low: 25050.00 };
}

export function getClosingOptionLtp(symbol, strikeName) {
  const indexVals = getClosingTimeValues(symbol);
  const indexLtp = indexVals.ltp;

  const strikeMatch = strikeName.match(/(\d+)\s*(CE|PE)/i);
  if (!strikeMatch) {
    return 100.0;
  }

  const strikePrice = parseFloat(strikeMatch[1]);
  const isCall = strikeMatch[2].toUpperCase() === 'CE';

  let intrinsic = 0;
  if (isCall) {
    intrinsic = Math.max(0, indexLtp - strikePrice);
  } else {
    intrinsic = Math.max(0, strikePrice - indexLtp);
  }

  const seed = strikeName + (isCall ? 'CE' : 'PE') + symbol;
  const timeVal = getDeterministicValue(seed, 42, 35) + 10;

  return parseFloat((intrinsic + timeVal).toFixed(2));
}

export function getClosingOptionHighLow(symbol, strikeName, customHigh = null, customLow = null) {
  const indexVals = getClosingTimeValues(symbol);
  const indexHigh = (customHigh !== null && customHigh !== undefined && customHigh > 0) ? customHigh : indexVals.high;
  const indexLow = (customLow !== null && customLow !== undefined && customLow > 0) ? customLow : indexVals.low;

  const strikeMatch = strikeName.match(/(\d+)\s*(CE|PE)/i);
  if (!strikeMatch) {
    return { high: 120.0, low: 80.0 };
  }

  const strikePrice = parseFloat(strikeMatch[1]);
  const isCall = strikeMatch[2].toUpperCase() === 'CE';

  let highIntrinsic = 0;
  let lowIntrinsic = 0;

  if (isCall) {
    highIntrinsic = Math.max(0, indexHigh - strikePrice);
    lowIntrinsic = Math.max(0, indexLow - strikePrice);
  } else {
    highIntrinsic = Math.max(0, strikePrice - indexLow);
    lowIntrinsic = Math.max(0, strikePrice - indexHigh);
  }

  const seed = strikeName + (isCall ? 'CE' : 'PE') + symbol;
  const timeVal = getDeterministicValue(seed, 42, 35) + 10;

  const highBase = highIntrinsic + timeVal;
  const lowBase = lowIntrinsic + timeVal;

  const highOffset = 5 + (getDeterministicValue(seed, 101, 15)); // 5% to 20%
  const lowOffset = 5 + (getDeterministicValue(seed, 202, 15)); // 5% to 20%

  return {
    high: parseFloat((highBase * (1 + highOffset / 100)).toFixed(2)),
    low: parseFloat((lowBase * (1 - lowOffset / 100)).toFixed(2))
  };
}

/**
 * Returns a stable, deterministic pseudo-random integer based on a seed string.
 * This is used to display realistic but static quantities/prices when the market is closed.
 * 
 * @param {string} seedString - The seed to base calculations on (e.g. Strike name)
 * @param {number} offset - Offset for different indices/levels
 * @param {number} max - Maximum value bound
 * @returns {number} Deterministic integer between 0 and max-1
 */
export function getDeterministicValue(seedString, offset, max) {
  let hash = 0;
  const str = seedString + String(offset);
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash % max);
}

/**
 * Dynamically generates 3 realistic upcoming weekly expiry dates formatted as DD-MMM-YY
 * (e.g. "28-MAY-26", "04-JUN-26", "11-JUN-26") based on the current local system date.
 * Expiry occurs on Thursdays.
 * 
 * @returns {string[]} Array of 3 formatted expiry date strings
 */
export function getFallbackExpiriesList() {
  const expiries = [];
  const now = new Date();

  let current = new Date(now);
  current.setHours(12, 0, 0, 0); // avoid tz shift problems

  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  while (expiries.length < 3) {
    if (current.getDay() === 4) { // Thursday
      const day = String(current.getDate()).padStart(2, '0');
      const month = months[current.getMonth()];
      const year = String(current.getFullYear()).slice(-2);
      expiries.push(`${day}-${month}-${year}`);
    }
    current.setDate(current.getDate() + 1);
  }

  return expiries;
}

/**
 * Returns a stable, realistic strikes list of 5 elements centered around the index closing price.
 * For NIFTY, step is 50; for MIDCPNIFTY, step is 25; for SENSEX/BANKNIFTY/BANKEX, step is 100.
 * 
 * @param {string} symbol - Index symbol
 * @param {boolean} isCall - True for CE strikes, false for PE strikes
 * @returns {{strikes: string[], defaultStrike: string}} Generated strikes and the ATM default strike
 */
export function getClosingStrikesList(symbol, isCall, customLtp = null) {
  const indexVals = getClosingTimeValues(symbol);
  const ltp = customLtp || indexVals.ltp;

  let step = 100;
  const symUpper = symbol ? symbol.toUpperCase() : '';
  if (symUpper.includes('CRUDEOIL')) {
    step = 100;
  } else if (symUpper.includes('GOLD')) {
    step = 500;
  } else if (symUpper.includes('NIFTY') && !symUpper.includes('BANK')) {
    step = 50;
  } else if (symUpper.includes('MIDCPNIFTY')) {
    step = 25;
  } else if (symUpper.includes('BANK')) {
    step = 100;
  } else {
    step = 100;
  }

  const centerStrike = Math.round(ltp / step) * step;
  const suffix = isCall ? 'CE' : 'PE';
  const strikes = [];

  for (let i = -2; i <= 2; i++) {
    strikes.push(`${centerStrike + i * step} ${suffix}`);
  }

  return {
    strikes,
    defaultStrike: `${centerStrike} ${suffix}`
  };
}


