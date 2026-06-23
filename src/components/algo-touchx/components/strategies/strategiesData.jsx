import React from 'react';
import { Terminal, Activity, Calendar } from 'lucide-react';

export const HIERARCHICAL_STRATEGIES = [
  {
    id: 'python_strategies',
    name: 'Python Strategies',
    icon: <Terminal size={16} style={{ color: '#f59e0b' }} />,
    children: [
      {
        id: 'algocpr_time_trader',
        name: 'AlgoCPR Time Trader',
        fileName: 'AlgoCPR_Time_Trader.py',
        description: 'Advanced Central Pivot Range (CPR) strategy incorporating opening range breakouts and timed order scaling.',
        indicator: 'CPR + Opening Range',
        trigger: 'CPR Level Breach with Time Trigger',
        defaultAsset: 'NIFTY 50',
        defaultParams: {
          timeframe: '5m',
          startHour: '09:30',
          targetPoints: '50',
          stopLossPoints: '25'
        }
      },
      {
        id: 'algotouch_triggerx',
        name: 'AlgoTouch TriggerX',
        fileName: 'AlgoTouch_TriggerX.py',
        description: 'Proprietary breakout engine validating micro-trend volume spikes on multiple timeframes.',
        indicator: 'TriggerX Momentum',
        trigger: 'Volume Spike Breakout',
        defaultAsset: 'BTC-USD',
        defaultParams: {
          sensitivity: 'High',
          cooldownWindow: '5m',
          minVolumeMultiplier: '2.5x',
          maxSpreadPercent: '0.05%'
        }
      },
      {
        id: 'quarter_breakout',
        name: 'Quarter Breakout',
        fileName: 'Quarter_Breakout.py',
        description: 'Time-bounded logic trading price breaches of the initial 15-minute trading range.',
        indicator: '15m Opening Range',
        trigger: 'Quarter-Hour High/Low Breach',
        defaultAsset: 'BANKNIFTY',
        defaultParams: {
          breakoutLevel: 'High/Low Boundary',
          executionStart: '10:00',
          fixedStopLoss: '40 points',
          fixedTarget: '80 points'
        }
      },
      {
        id: 'rise_of_a_trader',
        name: 'Rise of a Trader',
        fileName: 'Rise_Of_A_Trader.py',
        description: 'Scalping script trading support/resistance bounces off high-liquidity orderblocks.',
        indicator: 'Orderblock Liquidity',
        trigger: 'Daily Pivot Support Bounce',
        defaultAsset: 'NIFTY 50',
        defaultParams: {
          pivotTimeframe: 'Daily',
          bounceBufferPercent: '0.1%',
          maxPositions: '3',
          trailingStopPercent: '1.0%'
        }
      }
    ]
  },
  {
    id: 'indicator_strategies',
    name: 'Indicator Strategies',
    icon: <Activity size={16} style={{ color: '#10b981' }} />,
    children: [
      {
        id: 'macd_golden_crossover',
        name: 'MACD Golden Crossover',
        fileName: 'MACD_Crossover.ind',
        description: 'Signals generated when the fast MACD line crosses above the Signal line in trend direction.',
        indicator: 'MACD Indicator',
        trigger: 'MACD Cross Above Signal',
        defaultAsset: 'NIFTY 50',
        defaultParams: {
          fastPeriod: '12',
          slowPeriod: '26',
          signalPeriod: '9'
        }
      },
      {
        id: 'ichimoku_bb_quantum',
        name: 'Ichimoku + Bollinger Band (Quantum Entry)',
        fileName: 'Ichimoku_BB_Quantum.ind',
        description: 'Quantum entry signal looking for Bollinger Band squeezes coupled with Ichimoku Cloud crossovers.',
        indicator: 'Ichimoku Cloud + BB',
        trigger: 'Cloud Breach + BB Band Squeeze',
        defaultAsset: 'AAPL',
        defaultParams: {
          bbPeriod: '20',
          bbStdDev: '2.0',
          tenkanSen: '9',
          kijunSen: '26'
        }
      },
      {
        id: 'ema_crossover_triple',
        name: 'EMA Crossover (10, 21, 200)',
        fileName: 'EMA_Triple_Cross.ind',
        description: 'Moving average cross script trading when the 10 EMA is above the 21 EMA while both trade above the 200 EMA.',
        indicator: 'EMA (10, 21, 200)',
        trigger: 'Triple EMA Golden Cross',
        defaultAsset: 'TSLA',
        defaultParams: {
          emaFast: '10',
          emaMedium: '21',
          emaSlow: '200'
        }
      }
    ]
  },
  {
    id: 'event_strategies',
    name: 'Event Strategies',
    icon: <Calendar size={16} style={{ color: '#0ea5e9' }} />,
    children: [
      {
        id: 'algotouchx_alpha',
        name: 'AlgoTouchX Alpha',
        fileName: 'AlgoTouchX_Alpha.evt',
        description: 'High-speed event execution triggered by key volatility events or pre-scheduled global news releases.',
        indicator: 'Event News Volatility',
        trigger: 'RBI/Fed Policy Volatility Spike',
        defaultAsset: 'NIFTY 50',
        defaultParams: {
          volatilityThreshold: '1.5%',
          maxSlippage: '0.3%',
          stopLossLimit: '0.8%',
          maxLeverage: '2x'
        }
      },
      {
        id: 'smart_timed_execution',
        name: 'Smart Timed Execution Strategy',
        fileName: 'Smart_Timed_Execution.evt',
        description: 'Executes options straddles or index futures at precise millisecond intervals on contract expiry days.',
        indicator: 'Precise Expiry Time',
        trigger: 'Expiry Time Trigger',
        defaultAsset: 'BANKNIFTY',
        defaultParams: {
          triggerTime: '14:30',
          optionsType: 'OTM Strangle',
          strikeOffset: '100 points',
          maxSlippage: '0.2%'
        }
      }
    ]
  }
];

export const idxAndSeed = (seed, idx) => seed * 7 + idx * 3;

export const generatePerformanceData = (strat) => {
  const seed = strat.id || 1;
  const isPython = strat.category?.includes('Python');
  const isEvent = strat.category?.includes('Event');

  // Standard metrics
  let cagr = 22 + (seed % 9);
  let winRate = 54 + (seed % 13);
  let maxDrawdown = 6 + (seed % 7);
  let sharpe = (1.5 + (seed % 6) * 0.15).toFixed(2);
  let profitFactor = (1.9 + (seed % 7) * 0.12).toFixed(2);

  if (isPython) {
    cagr += 4;
    winRate += 3;
    maxDrawdown += 1;
  } else if (isEvent) {
    cagr += 7;
    winRate -= 2;
    maxDrawdown += 3;
  }

  // Handle current return dynamic offset
  const driftRatio = strat.pnl !== undefined ? (strat.pnl / 1000) : 0;
  cagr = Number((cagr + (driftRatio * 10)).toFixed(2));
  winRate = Number((winRate + (driftRatio * 2)).toFixed(1));

  const initialCapital = 100000;
  const netProfit = Math.round(initialCapital * (cagr / 100));
  const currentEquity = initialCapital + netProfit;
  const netReturn = ((netProfit / initialCapital) * 100).toFixed(2);

  const totalTrades = 35 + (seed % 20);
  const winningTrades = Math.round(totalTrades * (winRate / 100));
  const losingTrades = totalTrades - winningTrades;

  // Visual SVG paths values generator
  const capData = [100000];
  let tempCap = 100000;
  for (let i = 0; i < 9; i++) {
    tempCap += Math.round((netProfit / 10) * (0.7 + Math.sin(i) * 0.4 + (Math.random() * 0.2)));
    capData.push(tempCap);
  }
  capData.push(currentEquity);

  const maxCap = Math.max(...capData);
  const minCap = Math.min(...capData);
  const svgPoints = capData.map((val, idx) => {
    const x = idx * 50; // 0 to 500 range
    const y = 120 - ((val - minCap) / (maxCap - minCap || 1)) * 100; // 20 to 120 range
    return `${x},${y}`;
  }).join(' ');

  // Drawdown curve generator
  const ddData = [0];
  let tempDD = 0;
  for (let i = 0; i < 9; i++) {
    tempDD = Math.max(0, tempDD + (Math.random() - 0.5) * 3);
    ddData.push(-Math.min(maxDrawdown, tempDD));
  }
  ddData.push(-maxDrawdown * 0.8);
  const svgDDPoints = ddData.map((val, idx) => {
    const x = idx * 50;
    const y = 20 - (val / maxDrawdown) * 80; // normalized range 20 to 100
    return `${x},${y}`;
  }).join(' ');

  // Trade history log mock
  const tradeHistory = Array.from({ length: 6 }).map((_, i) => {
    const isWin = Math.random() < (winRate / 100);
    const profitVal = isWin ? Math.round(1800 + Math.random() * 2500) : -Math.round(800 + Math.random() * 1200);
    const timeOffset = new Date();
    timeOffset.setHours(timeOffset.getHours() - i * 4);
    return {
      id: `TR-${1000 + idxAndSeed(seed, i)}`,
      time: timeOffset.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      asset: strat.asset || 'NIFTY 50',
      type: isWin ? 'BUY' : 'SELL',
      pnl: profitVal,
      holdingTime: isPython ? '12m 40s' : '2h 15m'
    };
  });

  return {
    cagr: cagr + '%',
    winRate: winRate + '%',
    drawdown: maxDrawdown + '%',
    sharpe,
    profitFactor,
    totalTrades,
    winningTrades,
    losingTrades,
    avgProfit: '₹' + Math.round(2200 + (seed % 10) * 150),
    avgLoss: '₹' + Math.round(1100 + (seed % 8) * 80),
    largestWin: '₹' + Math.round(6500 + (seed % 12) * 450),
    largestLoss: '₹' + Math.round(2800 + (seed % 6) * 250),
    avgHoldingTime: isPython ? '15 mins' : isEvent ? '35 mins' : '3 hours',
    riskReward: '1:' + (1.6 + (seed % 5) * 0.1).toFixed(1),
    maxConsecutiveLosses: 2 + (seed % 3),
    maxConsecutiveWins: 4 + (seed % 4),
    recoveryFactor: (2.2 + (seed % 6) * 0.25).toFixed(2),
    initialCapital: '₹' + initialCapital.toLocaleString(),
    currentEquity: '₹' + currentEquity.toLocaleString(),
    netProfit: '₹' + netProfit.toLocaleString(),
    netReturn: netReturn + '%',
    svgPoints,
    svgDDPoints,
    tradeHistory
  };
};
