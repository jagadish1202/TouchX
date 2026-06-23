/**
 * candleAggregator.js
 *
 * Clean, testable candle aggregation utilities for TradingView Lightweight Charts.
 * All time values are Unix epoch seconds. Lightweight Charts expects seconds, NOT milliseconds.
 */

/**
 * Normalizes a timestamp to Unix seconds.
 * Guards against millisecond timestamps by dividing by 1000 if the value
 * is beyond a reasonable range for seconds (year ~2100 = 4102444800).
 *
 * @param {number} ts - A Unix timestamp (seconds or milliseconds).
 * @returns {number} - The timestamp in seconds.
 */
export function normalizeUnixSeconds(ts) {
  if (typeof ts !== 'number' || !isFinite(ts) || ts <= 0) return 0;
  // If value is greater than ~year 2100 in seconds, assume milliseconds
  if (ts > 4102444800) {
    return Math.floor(ts / 1000);
  }
  return Math.floor(ts);
}

/**
 * Computes the bucket (candle open) time for a given Unix-seconds timestamp
 * and timeframe in minutes.
 *
 * Example: for a 5-minute candle, a tick at 09:17:42 IST maps to the
 * bucket starting at 09:15:00 IST.
 *
 * @param {number} unixSeconds - Unix epoch seconds (already IST-shifted if needed).
 * @param {number} timeframeMinutes - Candle timeframe in minutes (e.g. 3, 5, 10, 60).
 * @returns {number} - The bucket boundary time in Unix seconds.
 */
export function getBucketTime(unixSeconds, timeframeMinutes) {
  const intervalSeconds = timeframeMinutes * 60;
  return Math.floor(unixSeconds / intervalSeconds) * intervalSeconds;
}

/**
 * Aggregates a single tick into an OHLC candle.
 *
 * If no current candle exists or the tick falls into a new bucket,
 * a fresh candle is created. Otherwise the existing candle's high/low/close
 * are updated.
 *
 * Volume defaults to 0 because the primary broker WebSocket feeds
 * (Dhan, Zerodha, AngelOne, Fyers, Upstox) do not send volume in
 * their tick payloads.
 *
 * @param {Object|null} currentCandle - The in-progress candle, or null.
 * @param {{ price: number, timestamp: number, volume?: number }} tick
 *        - price: the last traded price
 *        - timestamp: Unix seconds (IST-shifted to match backend historical candles)
 *        - volume: optional incremental tick volume (default 0)
 * @param {number} timeframeMinutes - Candle timeframe in minutes.
 * @returns {Object} - The updated or new OHLC candle { time, open, high, low, close, volume }.
 */
export function aggregateTick(currentCandle, tick, timeframeMinutes) {
  const tickTime = normalizeUnixSeconds(tick.timestamp);
  const bucketTime = getBucketTime(tickTime, timeframeMinutes);

  // New candle: either no existing candle, or tick belongs to a different bucket
  if (!currentCandle || currentCandle.time !== bucketTime) {
    return {
      time: bucketTime,
      open: tick.price,
      high: tick.price,
      low: tick.price,
      close: tick.price,
      volume: tick.volume ?? 0,
    };
  }

  // Update existing candle within the same bucket
  return {
    ...currentCandle,
    high: Math.max(currentCandle.high, tick.price),
    low: Math.min(currentCandle.low, tick.price),
    close: tick.price,
    volume: currentCandle.volume + (tick.volume ?? 0),
  };
}
