/**
 * analyticsDataGenerator.js
 * 
 * Generates realistic simulated options analytics data for visualization.
 * Uses deterministic pseudo-random values based on symbol/expiry seeds
 * for consistent display across renders. Ready for real data integration.
 */

import { getDeterministicValue, getClosingTimeValues, CLOSING_INDEX_VALUES } from './market';

/**
 * Generates a full analytics dataset for a given symbol and expiry.
 * @param {string} symbol - Index symbol (NIFTY, BANKNIFTY, etc.)
 * @param {string} expiry - Expiry date string
 * @returns {Object} Complete analytics data object
 */
export function generateAnalyticsData(symbol, expiry) {
  const indexVals = getClosingTimeValues(symbol);
  const spotPrice = indexVals.ltp;
  const symUpper = (symbol || '').toUpperCase();

  // Determine strike step
  let step = 100;
  if (symUpper.includes('MIDCPNIFTY')) step = 25;
  else if (symUpper.includes('NIFTY') && !symUpper.includes('BANK') && !symUpper.includes('FIN')) step = 50;
  else if (symUpper.includes('SENSEX') || symUpper.includes('BANKEX')) step = 100;
  else if (symUpper.includes('CRUDEOIL')) step = 100;
  else if (symUpper.includes('GOLD')) step = 500;

  const atmStrike = Math.round(spotPrice / step) * step;
  const strikeCount = 11; // 5 ITM + ATM + 5 OTM
  const strikes = [];

  for (let i = -5; i <= 5; i++) {
    strikes.push(atmStrike + i * step);
  }

  const seed = `${symbol}-${expiry}`;

  // Generate OI data per strike
  const oiData = strikes.map((strike, idx) => {
    const dist = Math.abs(idx - 5); // distance from ATM
    const baseSeed = `${seed}-${strike}`;

    // OI tends to be highest near ATM and decreases further out
    const atmFactor = Math.max(0.3, 1 - dist * 0.12);

    const callOI = Math.round((200000 + getDeterministicValue(baseSeed + 'COI', 1, 300000)) * atmFactor);
    const putOI = Math.round((180000 + getDeterministicValue(baseSeed + 'POI', 2, 320000)) * atmFactor);
    
    // OI Change — positive = buildup, negative = unwinding
    const callOIChgRaw = getDeterministicValue(baseSeed + 'COIC', 3, 100) - 40;
    const putOIChgRaw = getDeterministicValue(baseSeed + 'POIC', 4, 100) - 35;
    const callOIChange = Math.round(callOIChgRaw * 1500);
    const putOIChange = Math.round(putOIChgRaw * 1200);

    // IV per strike
    const baseIV = 14 + getDeterministicValue(baseSeed + 'BIV', 5, 8);
    const skewFactor = dist * (1.2 + getDeterministicValue(baseSeed + 'SK', 6, 10) * 0.1);
    const callIV = parseFloat((baseIV + skewFactor * 0.4 + (strike < atmStrike ? skewFactor * 0.6 : 0)).toFixed(2));
    const putIV = parseFloat((baseIV + skewFactor * 0.5 + (strike > atmStrike ? skewFactor * 0.5 : 0)).toFixed(2));

    // Greeks
    const moneyness = (spotPrice - strike) / spotPrice;
    const callDelta = parseFloat(Math.max(0.01, Math.min(0.99, 0.5 + moneyness * 4)).toFixed(4));
    const putDelta = parseFloat((callDelta - 1).toFixed(4));
    
    const gamma = parseFloat((0.002 * Math.exp(-moneyness * moneyness * 50)).toFixed(5));
    const theta = parseFloat((-1 * (2 + getDeterministicValue(baseSeed + 'TH', 7, 80) * 0.1) * (1 - dist * 0.08)).toFixed(2));
    const vega = parseFloat((10 + getDeterministicValue(baseSeed + 'VG', 8, 30) - dist * 1.5).toFixed(2));

    // LTP
    const intrinsicCall = Math.max(0, spotPrice - strike);
    const intrinsicPut = Math.max(0, strike - spotPrice);
    const timeVal = Math.max(5, 50 - dist * 8 + getDeterministicValue(baseSeed + 'TV', 9, 30));
    const callLTP = parseFloat((intrinsicCall + timeVal).toFixed(2));
    const putLTP = parseFloat((intrinsicPut + timeVal).toFixed(2));

    return {
      strike,
      isATM: strike === atmStrike,
      call: { oi: callOI, oiChange: callOIChange, iv: callIV, ltp: callLTP, delta: callDelta, gamma, theta, vega },
      put: { oi: putOI, oiChange: putOIChange, iv: putIV, ltp: putLTP, delta: putDelta, gamma, theta, vega }
    };
  });

  // Summary calculations
  const totalCallOI = oiData.reduce((sum, d) => sum + d.call.oi, 0);
  const totalPutOI = oiData.reduce((sum, d) => sum + d.put.oi, 0);
  const pcr = totalPutOI / Math.max(totalCallOI, 1);

  // Max Pain = strike where total option sellers' liability is minimum
  let minPain = Infinity;
  let maxPainStrike = atmStrike;
  for (const d of oiData) {
    let totalPain = 0;
    for (const o of oiData) {
      if (o.strike < d.strike) totalPain += o.call.oi * (d.strike - o.strike);
      if (o.strike > d.strike) totalPain += o.put.oi * (o.strike - d.strike);
    }
    if (totalPain < minPain) {
      minPain = totalPain;
      maxPainStrike = d.strike;
    }
  }

  // IV Percentile (simulated)
  const ivPercentile = 25 + getDeterministicValue(seed + 'IVP', 10, 55);

  // PCR Trend — simulated intraday data points (9:15 to 15:30)
  const pcrTrend = [];
  for (let mins = 0; mins <= 375; mins += 15) {
    const hour = Math.floor((555 + mins) / 60);
    const minute = (555 + mins) % 60;
    const timeLabel = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    const pcrVal = parseFloat((0.7 + getDeterministicValue(seed + 'PCT' + mins, 11, 80) * 0.01).toFixed(3));
    pcrTrend.push({ time: timeLabel, pcr: pcrVal });
  }

  return {
    spotPrice,
    atmStrike,
    step,
    strikes,
    oiData,
    totalCallOI,
    totalPutOI,
    pcr: parseFloat(pcr.toFixed(3)),
    maxPainStrike,
    ivPercentile,
    pcrTrend
  };
}

/**
 * Computes payoff profile for a given strategy.
 * @param {string} strategy - 'long_call' | 'long_put' | 'straddle' | 'strangle'
 * @param {number} spotPrice - Current spot price
 * @param {number} atmStrike - ATM strike
 * @param {number} step - Strike step size
 * @param {Object[]} oiData - OI data array
 * @returns {Object} { points: [{price, payoff}], breakevens: number[] }
 */
export function computePayoff(strategy, spotPrice, atmStrike, step, oiData) {
  const atmData = oiData.find(d => d.isATM) || oiData[Math.floor(oiData.length / 2)];
  const otmCallStrike = atmStrike + step;
  const otmPutStrike = atmStrike - step;
  const otmCallData = oiData.find(d => d.strike === otmCallStrike) || atmData;
  const otmPutData = oiData.find(d => d.strike === otmPutStrike) || atmData;

  const range = step * 8;
  const points = [];
  const breakevens = [];

  for (let price = atmStrike - range; price <= atmStrike + range; price += step * 0.5) {
    let payoff = 0;

    switch (strategy) {
      case 'long_call':
        payoff = Math.max(0, price - atmStrike) - atmData.call.ltp;
        break;
      case 'long_put':
        payoff = Math.max(0, atmStrike - price) - atmData.put.ltp;
        break;
      case 'straddle':
        payoff = Math.max(0, price - atmStrike) + Math.max(0, atmStrike - price) - atmData.call.ltp - atmData.put.ltp;
        break;
      case 'strangle':
        payoff = Math.max(0, price - otmCallStrike) + Math.max(0, otmPutStrike - price) - otmCallData.call.ltp - otmPutData.put.ltp;
        break;
      default:
        payoff = Math.max(0, price - atmStrike) - atmData.call.ltp;
    }

    points.push({ price, payoff: parseFloat(payoff.toFixed(2)) });
  }

  // Find breakeven points (where payoff crosses zero)
  for (let i = 1; i < points.length; i++) {
    if ((points[i - 1].payoff <= 0 && points[i].payoff > 0) || (points[i - 1].payoff >= 0 && points[i].payoff < 0)) {
      // Linear interpolation
      const ratio = Math.abs(points[i - 1].payoff) / (Math.abs(points[i - 1].payoff) + Math.abs(points[i].payoff));
      const be = points[i - 1].price + ratio * (points[i].price - points[i - 1].price);
      breakevens.push(parseFloat(be.toFixed(2)));
    }
  }

  return { points, breakevens };
}
