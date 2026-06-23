/**
 * Pure helper functions for charting indicator calculations
 */

// General EMA Calculation
export const calculateEMA = (data, period = 9) => {
  if (!data || data.length < period) return [];
  const ema = [];
  const k = 2 / (period + 1);

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += data[i].close;
  }
  let prevEma = sum / period;
  ema.push({ time: data[period - 1].time, value: prevEma });

  for (let i = period; i < data.length; i++) {
    const curEma = data[i].close * k + prevEma * (1 - k);
    ema.push({ time: data[i].time, value: curEma });
    prevEma = curEma;
  }
  return ema;
};

// General RSI Calculation
export const calculateRSI = (data, period = 14) => {
  if (!data || data.length < period + 1) return [];
  const rsi = [];
  let gains = [];
  let losses = [];

  for (let i = 1; i < data.length; i++) {
    const diff = data[i].close - data[i - 1].close;
    gains.push(diff > 0 ? diff : 0);
    losses.push(diff < 0 ? -diff : 0);
  }

  let avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
  let avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;

  let firstRSI = avgLoss === 0 ? 100 : 100 - (100 / (1 + avgGain / avgLoss));
  rsi.push({ time: data[period].time, value: firstRSI });

  for (let i = period + 1; i < data.length; i++) {
    avgGain = (avgGain * (period - 1) + gains[i - 1]) / period;
    avgLoss = (avgLoss * (period - 1) + losses[i - 1]) / period;
    const rs = avgLoss === 0 ? 999999 : avgGain / avgLoss;
    const val = 100 - (100 / (1 + rs));
    rsi.push({ time: data[i].time, value: val });
  }
  return rsi;
};

// Bollinger Bands Calculation
export const calculateBollingerBands = (data, period = 20, stdDevMultiplier = 2) => {
  if (!data || data.length < period) return [];
  const bb = [];

  for (let i = period - 1; i < data.length; i++) {
    const slice = data.slice(i - period + 1, i + 1);
    const mean = slice.reduce((sum, item) => sum + item.close, 0) / period;
    const variance = slice.reduce((sum, item) => sum + Math.pow(item.close - mean, 2), 0) / period;
    const stdDev = Math.sqrt(variance);

    bb.push({
      time: data[i].time,
      middle: mean,
      upper: mean + stdDevMultiplier * stdDev,
      lower: mean - stdDevMultiplier * stdDev
    });
  }
  return bb;
};

// CPR Calculation
export const calculateCPR = (data) => {
  if (!data || !Array.isArray(data) || data.length === 0) {
    return { p: [], tc: [], bc: [] };
  }

  const p = [];
  const tc = [];
  const bc = [];

  const firstCandle = data[0];
  if (!firstCandle || firstCandle.time === undefined) {
    return { p: [], tc: [], bc: [] };
  }

  const isIntraday = typeof firstCandle.time === 'number';

  if (!isIntraday) {
    for (let i = 1; i < data.length; i++) {
      const prev = data[i - 1];
      const current = data[i];
      if (!prev || !current || prev.high === undefined || prev.low === undefined || prev.close === undefined) {
        continue;
      }

      const prevHigh = Number(prev.high);
      const prevLow = Number(prev.low);
      const prevClose = Number(prev.close);

      if (isNaN(prevHigh) || isNaN(prevLow) || isNaN(prevClose)) {
        continue;
      }

      const pivotVal = (prevHigh + prevLow + prevClose) / 3;
      const bcVal = (prevHigh + prevLow) / 2;
      const tcVal = pivotVal * 2 - bcVal;

      const tcMin = Math.min(tcVal, bcVal);
      const tcMax = Math.max(tcVal, bcVal);

      p.push({ time: current.time, value: pivotVal });
      tc.push({ time: current.time, value: tcMax });
      bc.push({ time: current.time, value: tcMin });
    }
  } else {
    const days = [];
    let currentDayGroup = [];
    let currentDayStr = '';

    for (let i = 0; i < data.length; i++) {
      const candle = data[i];
      if (!candle || candle.time === undefined) continue;

      const dateObj = new Date(Number(candle.time) * 1000);
      if (isNaN(dateObj.getTime())) continue;

      const year = dateObj.getUTCFullYear();
      const month = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
      const date = String(dateObj.getUTCDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${date}`;

      if (dateStr !== currentDayStr) {
        if (currentDayGroup.length > 0) {
          days.push({
            dateStr: currentDayStr,
            candles: currentDayGroup,
          });
        }
        currentDayGroup = [];
        currentDayStr = dateStr;
      }
      currentDayGroup.push(candle);
    }
    if (currentDayGroup.length > 0) {
      days.push({
        dateStr: currentDayStr,
        candles: currentDayGroup,
      });
    }

    for (let j = 1; j < days.length; j++) {
      const prevDay = days[j - 1];
      const currentDay = days[j];

      if (!prevDay || !prevDay.candles || prevDay.candles.length === 0 || !currentDay || !currentDay.candles) {
        continue;
      }

      let prevHigh = -Infinity;
      let prevLow = Infinity;
      const lastCandle = prevDay.candles[prevDay.candles.length - 1];
      if (!lastCandle || lastCandle.close === undefined) continue;
      const prevClose = Number(lastCandle.close);

      let hasValidCandles = false;
      for (let i = 0; i < prevDay.candles.length; i++) {
        const c = prevDay.candles[i];
        if (!c || c.high === undefined || c.low === undefined) continue;

        const h = Number(c.high);
        const l = Number(c.low);

        if (!isNaN(h) && !isNaN(l)) {
          if (h > prevHigh) prevHigh = h;
          if (l < prevLow) prevLow = l;
          hasValidCandles = true;
        }
      }

      if (!hasValidCandles || prevHigh === -Infinity || prevLow === Infinity || isNaN(prevClose)) {
        continue;
      }

      const pivotVal = (prevHigh + prevLow + prevClose) / 3;
      const bcVal = (prevHigh + prevLow) / 2;
      const tcVal = pivotVal * 2 - bcVal;

      const tcMin = Math.min(tcVal, bcVal);
      const tcMax = Math.max(tcVal, bcVal);

      for (let i = 0; i < currentDay.candles.length; i++) {
        const c = currentDay.candles[i];
        if (!c || c.time === undefined) continue;
        p.push({ time: c.time, value: pivotVal });
        tc.push({ time: c.time, value: tcMax });
        bc.push({ time: c.time, value: tcMin });
      }
    }
  }

  return { p, tc, bc };
};
