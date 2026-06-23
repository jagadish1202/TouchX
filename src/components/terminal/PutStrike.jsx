import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../utils/api';
import { isIndianMarketOpen, getDeterministicValue, getClosingOptionHighLow } from '../../utils/market';


import StrikeSelector from './strike/StrikeSelector';
import InvestmentInfo from './strike/InvestmentInfo';
import StrikeActions from './strike/StrikeActions';
import StrikeDepth from './strike/StrikeDepth';
import StrikeVerticalBar from './strike/StrikeVerticalBar';

function PutStrike({
  symbol = 'SENSEX',
  expiry = '',
  onPlaceOrder,
  onExit,
  activeBroker = null,
  optionChain = null,
  isOptionChainLoading = false,
  underlyingLtp = null,
  underlyingHigh = null,
  underlyingLow = null,
  strike = '',
  onChangeStrike = () => { },
  liveLtp = 0,
  liveHigh = 0,
  liveLow = 0,
  funds = {},
  qty = 0,
  lotSize = 1,
  onPlaceCustomOrder = null,
  triggerToast = () => { },
  ratSettings = null,
  setRatSettings = () => { },
  onOptionChain = null,
  onSelectChart = null,
  segment = 'OPTIONS',
  futureSymbol = '',
  securityId = null,
  product = 'MARGIN'
}) {
  const [strikesList, setStrikesList] = useState([]);
  const [ltp, setLtp] = useState(0);
  const [high, setHigh] = useState(0);
  const [low, setLow] = useState(0);
  const [realDepth, setRealDepth] = useState(null);
  const [depth, setDepth] = useState([
    { bidQty: '-', bidPrice: '-', askPrice: '-', askQty: '-' },
    { bidQty: '-', bidPrice: '-', askPrice: '-', askQty: '-' },
    { bidQty: '-', bidPrice: '-', askPrice: '-', askQty: '-' }
  ]);

  const handleShiftStrike = (direction) => {
    if (strikesList.length === 0 || !strike) return;
    const currentIndex = strikesList.indexOf(strike);
    if (currentIndex === -1) return;

    if (direction === 'up' && currentIndex < strikesList.length - 1) {
      onChangeStrike(strikesList[currentIndex + 1]);
    } else if (direction === 'down' && currentIndex > 0) {
      onChangeStrike(strikesList[currentIndex - 1]);
    }
  };

  const prevSymbolRef = useRef(symbol);
  const prevExpiryRef = useRef(expiry);
  const prevStrikeRef = useRef(strike);
  const prevUnderlyingHighRef = useRef(underlyingHigh);
  const prevUnderlyingLowRef = useRef(underlyingLow);
  const lastFetchedStrikeRef = useRef('');
  const prevUnderlyingLtpRef = useRef(underlyingLtp);

  const isDhanActive = activeBroker &&
    (activeBroker.brokerName?.toLowerCase() === 'dhan' ||
      activeBroker.brokerName?.toLowerCase() === 'zerodha' ||
      activeBroker.brokerName?.toLowerCase() === 'upstox' ||
      activeBroker.brokerName?.toLowerCase() === 'angelone' ||
      activeBroker.brokerName?.toLowerCase() === 'angel one' ||
      activeBroker.brokerName?.toLowerCase() === 'zebu' ||
      activeBroker.brokerName?.toLowerCase() === 'fyers' ||
      activeBroker.brokerName?.toLowerCase() === 'kotakneo' ||
      activeBroker.brokerName?.toLowerCase() === 'kotak neo' ||
      activeBroker.broker_name?.toLowerCase() === 'dhan' ||
      activeBroker.broker_name?.toLowerCase() === 'zerodha' ||
      activeBroker.broker_name?.toLowerCase() === 'upstox' ||
      activeBroker.broker_name?.toLowerCase() === 'angelone' ||
      activeBroker.broker_name?.toLowerCase() === 'angel one' ||
      activeBroker.broker_name?.toLowerCase() === 'zebu' ||
      activeBroker.broker_name?.toLowerCase() === 'fyers' ||
      activeBroker.broker_name?.toLowerCase() === 'kotakneo' ||
      activeBroker.broker_name?.toLowerCase() === 'kotak neo') &&
    activeBroker.status === 'active';

  const optionChainRef = useRef(optionChain);
  useEffect(() => {
    optionChainRef.current = optionChain;
  }, [optionChain]);

  // 1. Setup strikes list
  useEffect(() => {
    if (segment === 'FUTURES') return;
    const hasOptionChain = isDhanActive && optionChain && optionChain.oc && optionChain.oc.length > 0;

    if (!hasOptionChain) {
      setStrikesList([]);
      if (activeBroker && !isDhanActive) {
        onChangeStrike('');
      }
      setLtp(0);
      setHigh(0);
      setLow(0);
      setDepth([
        { bidQty: '-', bidPrice: '-', askPrice: '-', askQty: '-' },
        { bidQty: '-', bidPrice: '-', askPrice: '-', askQty: '-' },
        { bidQty: '-', bidPrice: '-', askPrice: '-', askQty: '-' }
      ]);
      return;
    }

    const symbolChanged = prevSymbolRef.current && prevSymbolRef.current !== symbol;
    const expiryChanged = prevExpiryRef.current && prevExpiryRef.current !== expiry;
    const ltpInit = !prevUnderlyingLtpRef.current && underlyingLtp > 0;
    prevSymbolRef.current = symbol;
    prevExpiryRef.current = expiry;
    prevUnderlyingLtpRef.current = underlyingLtp;

    if (optionChain) {
      const ocData = optionChain.oc || [];
      if (ocData.length > 0) {
        const dynamicStrikes = ocData.map(item => `${item.strike_price} PE`);
        setStrikesList(prev => {
          if (prev && prev.length === dynamicStrikes.length && prev[0] === dynamicStrikes[0]) {
            return prev;
          }
          return dynamicStrikes;
        });

        let currentStrike = strike;
        if (symbolChanged || expiryChanged || ltpInit || !dynamicStrikes.includes(strike) || !strike) {
          const underlyingValue = underlyingLtp || optionChain.underlying_value || 0;
          const atmItem = underlyingValue > 0
            ? ocData.reduce((prev, curr) => {
              return Math.abs(curr.strike_price - underlyingValue) < Math.abs(prev.strike_price - underlyingValue) ? curr : prev;
            }, ocData[0])
            : ocData[Math.floor(ocData.length / 2)];

          currentStrike = `${atmItem.strike_price} PE`;
          onChangeStrike(currentStrike);
        }
      }
    }
  }, [symbol, expiry, isDhanActive, optionChain, underlyingLtp]);

  // 2. Fetch Quote
  useEffect(() => {
    if (segment === 'FUTURES') return;
    if (!isDhanActive || !strike || !activeBroker) {
      setHigh(0);
      setLow(0);
      setLtp(0);
      lastFetchedStrikeRef.current = '';
      return;
    }

    if (lastFetchedStrikeRef.current !== strike) {
      setHigh(0);
      setLow(0);
      setLtp(0);
      lastFetchedStrikeRef.current = strike;
    }

    const currentOptionChain = optionChainRef.current;
    if (!currentOptionChain) return;

    const ocData = currentOptionChain.oc || [];
    if (ocData.length === 0) return;

    const currentStrikePrice = parseFloat(strike.split(' ')[0]);
    const selectedContract = ocData.find(item => item.strike_price === currentStrikePrice);
    const secId = selectedContract?.pe?.security_id;
    if (!secId) return;

    let active = true;
    const fetchQuote = async () => {
      try {
        const mcxSymbols = ['CRUDEOIL', 'GOLD'];
        const exchangeSegment = mcxSymbols.includes(symbol) ? 'MCX' : (symbol === 'SENSEX' || symbol === 'BANKEX') ? 'BSE' : 'NSE';
        const response = await api.get(`/api/v1/brokers/${activeBroker.id}/market-quote/${exchangeSegment}/${strike}?security_id=${secId}`);
        if (active && response.success) {
          if (response.ohlc) {
            if (response.ohlc.high) setHigh(response.ohlc.high);
            if (response.ohlc.low) setLow(response.ohlc.low);
          }
          if (response.last_price) setLtp(response.last_price);
        }
      } catch (err) {
        console.error('Error fetching put strike quote:', err);
      }
    };

    fetchQuote();
    return () => { active = false; };
  }, [strike, activeBroker, isDhanActive, symbol, segment]);

  // 3. Fetch depth once on strike change (no polling to avoid Dhan 429 rate limits)
  useEffect(() => {
    if (segment === 'FUTURES') return;
    if (!isDhanActive || !strike || !activeBroker) {
      setRealDepth(null);
      return;
    }

    const currentOptionChain = optionChainRef.current;
    if (!currentOptionChain) return;

    const ocData = currentOptionChain.oc || [];
    if (ocData.length === 0) return;

    const currentStrikePrice = parseFloat(strike.split(' ')[0]);
    const selectedContract = ocData.find(item => item.strike_price === currentStrikePrice);
    const secId = selectedContract?.pe?.security_id;
    if (!secId) return;

    let active = true;

    const fetchDepth = async () => {
      if (!isIndianMarketOpen(symbol)) return;

      try {
        const mcxSymbols = ['CRUDEOIL', 'GOLD'];
        const exchangeSegment = mcxSymbols.includes(symbol) ? 'MCX' : (symbol === 'SENSEX' || symbol === 'BANKEX') ? 'BSE' : 'NSE';
        const response = await api.get(`/api/v1/brokers/${activeBroker.id}/market-depth/${exchangeSegment}/${strike}?security_id=${secId}`);
        if (active && response.success && response.data) {
          setRealDepth(response.data);
        }
      } catch (err) {
        if (err.status === 429 || err.message?.includes('429') || err.message?.includes('rate limited')) {
          console.warn('PutStrike market depth fetch deferred: Dhan API is rate limited.');
        } else {
          console.error('Error fetching real-time market depth:', err);
        }
      }
    };

    fetchDepth();

    return () => {
      active = false;
    };
  }, [strike, activeBroker, isDhanActive, symbol, segment]);

  // 4. Calculate prices and depth
  useEffect(() => {
    if (!isDhanActive) return;
    if (segment !== 'FUTURES' && !strike) return;

    if (segment === 'FUTURES') {
      const contractLtp = liveLtp || underlyingLtp || 0;
      if (contractLtp > 0) {
        setLtp(contractLtp);
      }
      if (liveHigh > 0 && liveLow > 0) {
        setHigh(liveHigh);
        setLow(liveLow);
      } else if (contractLtp > 0) {
        setHigh(prev => (prev <= 0 || contractLtp > prev) ? contractLtp : prev);
        setLow(prev => (prev <= 0 || contractLtp < prev) ? contractLtp : prev);
      }

      const tick = 0.05;
      const newDepth = [];
      const activePrice = contractLtp || underlyingLtp || 0;
      for (let i = 0; i < 3; i++) {
        const seedVal = symbol + 'FUT' + i + expiry;
        const bidQtyVal = 50 + (getDeterministicValue(seedVal, 404, 15) * 50);
        const askQtyVal = 50 + (getDeterministicValue(seedVal, 505, 15) * 50);
        const bidPriceVal = activePrice > 0 ? parseFloat((activePrice - (i + 1) * tick).toFixed(2)) : '-';
        const askPriceVal = activePrice > 0 ? parseFloat((activePrice + (i + 1) * tick).toFixed(2)) : '-';

        newDepth.push({
          bidQty: bidQtyVal,
          bidPrice: bidPriceVal,
          askPrice: askPriceVal,
          askQty: askQtyVal
        });
      }
      setDepth(newDepth);
      return;
    }

    const currentOptionChain = optionChain;
    const marketOpen = isIndianMarketOpen(symbol);
    let contractLtp = liveLtp;

    if (currentOptionChain) {
      const ocData = currentOptionChain.oc || [];
      const currentStrikePrice = parseFloat(strike.split(' ')[0]);
      const selectedContract = ocData.find(item => item.strike_price === currentStrikePrice);
      const optionChainLtp = selectedContract?.pe?.ltp || 0;
      if (!contractLtp) {
        contractLtp = optionChainLtp;
      }
    }

    if (contractLtp > 0) {
      setLtp(contractLtp);
    }

    prevStrikeRef.current = strike;
    prevUnderlyingHighRef.current = underlyingHigh;
    prevUnderlyingLowRef.current = underlyingLow;

    if (liveHigh > 0 && liveLow > 0) {
      setHigh(liveHigh);
      setLow(liveLow);
    } else if (!marketOpen) {
      setHigh(prev => {
        if (prev > 0) {
          return contractLtp > prev ? contractLtp : prev;
        }
        const optHL = getClosingOptionHighLow(symbol, strike, underlyingHigh, underlyingLow);
        if (optHL && optHL.high > 0) {
          return contractLtp > optHL.high ? contractLtp : optHL.high;
        }
        return contractLtp > 0 ? contractLtp : prev;
      });
      setLow(prev => {
        if (prev > 0) {
          return (contractLtp > 0 && contractLtp < prev) ? contractLtp : prev;
        }
        const optHL = getClosingOptionHighLow(symbol, strike, underlyingHigh, underlyingLow);
        if (optHL && optHL.low > 0) {
          return (contractLtp > 0 && contractLtp < optHL.low) ? contractLtp : optHL.low;
        }
        return contractLtp > 0 ? contractLtp : prev;
      });
    } else {
      if (contractLtp > 0) {
        setHigh(prev => (prev <= 0 || contractLtp > prev) ? contractLtp : prev);
        setLow(prev => (prev <= 0 || contractLtp < prev) ? contractLtp : prev);
      }
    }

    if (marketOpen && !contractLtp) {
      setDepth([
        { bidQty: '-', bidPrice: '-', askPrice: '-', askQty: '-' },
        { bidQty: '-', bidPrice: '-', askPrice: '-', askQty: '-' },
        { bidQty: '-', bidPrice: '-', askPrice: '-', askQty: '-' }
      ]);
      return;
    }

    const tick = 0.05;
    const newDepth = [];

    if (realDepth && realDepth.bids && realDepth.bids.length > 0 && realDepth.asks && realDepth.asks.length > 0) {
      const rBids = realDepth.bids;
      const rAsks = realDepth.asks;

      for (let i = 0; i < 3; i++) {
        const bidObj = rBids[i] || { price: '-', quantity: '-' };
        const askObj = rAsks[i] || { price: '-', quantity: '-' };
        newDepth.push({
          bidQty: bidObj.quantity,
          bidPrice: bidObj.price,
          askPrice: askObj.price,
          askQty: askObj.quantity
        });
      }
    } else {
      for (let i = 0; i < 3; i++) {
        const seedVal = symbol + strike + i + expiry;
        const bidQtyVal = 50 + (getDeterministicValue(seedVal, 404, 15) * 50);
        const askQtyVal = 50 + (getDeterministicValue(seedVal, 505, 15) * 50);
        const bidPriceVal = contractLtp > 0 ? parseFloat((contractLtp - (i + 1) * tick).toFixed(2)) : '-';
        const askPriceVal = contractLtp > 0 ? parseFloat((contractLtp + (i + 1) * tick).toFixed(2)) : '-';

        newDepth.push({
          bidQty: bidQtyVal,
          bidPrice: bidPriceVal,
          askPrice: askPriceVal,
          askQty: askQtyVal
        });
      }
    }
    setDepth(newDepth);
  }, [symbol, expiry, strike, underlyingHigh, underlyingLow, liveLtp, liveHigh, liveLow, realDepth, optionChain, isDhanActive, segment, underlyingLtp]);

  const range = high - low;
  const positionPercent = range > 0 ? Math.min(100, Math.max(0, ((ltp - low) / range) * 100)) : 0;
  const numericQty = parseFloat(qty) || 0;
  const investmentAmount = numericQty * ltp;

  return (
    <>
      <aside className="panel">
        {segment !== 'FUTURES' && (
          <div className="strike-top-row" style={{ display: 'flex', gap: '6px', width: '100%', marginBottom: '0px' }}>
            <InvestmentInfo investmentAmount={investmentAmount} />
            <StrikeSelector
              label={segment === 'FUTURES' ? 'FUTURE' : 'PUT STRIKE'}
              strike={strike}
              options={strikesList}
              onChangeStrike={onChangeStrike}
              onShiftStrike={handleShiftStrike}
              ltp={ltp}
              isCE={false}
              segment={segment}
              futureSymbol={futureSymbol}
              onChartClick={onSelectChart ? () => {
                if (segment === 'FUTURES') {
                  if (securityId && futureSymbol) {
                    onSelectChart(futureSymbol, 0, 'FUT', expiry, securityId);
                  }
                  return;
                }
                if (!strike || !optionChain) return;
                const strikePrice = parseFloat(strike.split(' ')[0]);
                const matched = optionChain.oc?.find(item => item.strike_price === strikePrice);
                const secId = matched?.pe?.security_id;
                if (secId) {
                  onSelectChart(symbol, strikePrice, 'PE', expiry, secId);
                }
              } : null}
            />
          </div>
        )}

        {/* Buttons & Depth table */}
        <div 
          className="strike-box put-action-area" 
          style={{ 
            marginTop: segment === 'FUTURES' ? '0px' : '13px', 
            paddingLeft: '10px' 
          }}
        >
          {segment !== 'FUTURES' && (
            <StrikeVerticalBar
              type="PE"
              high={high}
              low={low}
              ltp={ltp}
              positionPercent={positionPercent}
              segment={segment}
            />
          )}
          <div className="put-buttons">
            <StrikeActions
              type="PE"
              strike={segment === 'FUTURES' ? futureSymbol : strike}
              ltp={ltp}
              qty={qty}
              lotSize={lotSize}
              funds={funds}
              onPlaceOrder={onPlaceOrder}
              onExit={onExit}
              ratSettings={ratSettings}
              setRatSettings={setRatSettings}
              triggerToast={triggerToast}
              segment={segment}
            />
            {segment !== 'FUTURES' && (
              <StrikeDepth depth={depth} onOptionChain={onOptionChain} optionChain={optionChain} expiry={expiry} showMaxPain={false} />
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

export default React.memo(PutStrike, (prevProps, nextProps) => {
  const prevStrikePrice = parseFloat(prevProps.strike.split(' ')[0]);
  const prevContract = prevProps.optionChain?.oc?.find(item => item.strike_price === prevStrikePrice);
  const prevStaticLtp = prevContract?.pe?.ltp || 0;

  const nextStrikePrice = parseFloat(nextProps.strike.split(' ')[0]);
  const nextContract = nextProps.optionChain?.oc?.find(item => item.strike_price === nextStrikePrice);
  const nextStaticLtp = nextContract?.pe?.ltp || 0;

  return (
    prevProps.symbol === nextProps.symbol &&
    prevProps.expiry === nextProps.expiry &&
    prevProps.strike === nextProps.strike &&
    prevProps.liveLtp === nextProps.liveLtp &&
    prevProps.liveHigh === nextProps.liveHigh &&
    prevProps.liveLow === nextProps.liveLow &&
    prevStaticLtp === nextStaticLtp &&
    prevProps.underlyingLtp === nextProps.underlyingLtp &&
    prevProps.underlyingHigh === nextProps.underlyingHigh &&
    prevProps.underlyingLow === nextProps.underlyingLow &&
    prevProps.isOptionChainLoading === nextProps.isOptionChainLoading &&
    prevProps.qty === nextProps.qty &&
    prevProps.lotSize === nextProps.lotSize &&
    JSON.stringify(prevProps.funds) === JSON.stringify(nextProps.funds) &&
    prevProps.optionChain === nextProps.optionChain &&
    prevProps.onPlaceOrder === nextProps.onPlaceOrder &&
    prevProps.onExit === nextProps.onExit &&
    prevProps.onPlaceCustomOrder === nextProps.onPlaceCustomOrder &&
    prevProps.activeBroker?.id === nextProps.activeBroker?.id &&
    prevProps.onOptionChain === nextProps.onOptionChain &&
    prevProps.onSelectChart === nextProps.onSelectChart
  );
});
