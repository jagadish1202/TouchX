import React from 'react';
import { Play, BarChart2 } from 'lucide-react';

export default function BacktestPlayground({
  selectedStrategy,
  setSelectedStrategy,
  selectedAsset,
  setSelectedAsset,
  isSimulating,
  simulationProgress,
  simulationDone,
  currentResult,
  onStartSim
}) {
  return (
    <section id="simulator" style={{
      padding: '80px 24px',
      backgroundColor: 'rgba(15, 23, 42, 0.01)',
      borderTop: '1px solid var(--border-color)',
      borderBottom: '1px solid var(--border-color)',
      position: 'relative',
      zIndex: 5
    }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <span className="badge badge-primary" style={{ marginBottom: '12px' }}>STRATEGY SANDBOX</span>
          <h2 style={{ fontSize: '2.5rem', fontWeight: 800 }}>Simulate live backtests</h2>
          <p style={{ maxWidth: '600px', margin: '12px auto 0 auto' }}>
            Select a logic script, choose your asset, and run a live backtest to watch our simulator calculate statistics in real-time.
          </p>
        </div>

        <div className="glass-panel playground-grid" style={{
          padding: '32px',
          backgroundColor: 'var(--bg-card)',
          display: 'grid',
          gridTemplateColumns: '1fr',
          gap: '32px'
        }}>
          {/* Input Options Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', textAlign: 'left' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '8px', color: 'var(--text-primary)' }}>Simulation Parameters</h3>

            {/* Strategy Select */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Trading Strategy</label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[
                  { id: 'macd', label: 'MACD Crossover' },
                  { id: 'rsi', label: 'RSI Mean Reversion' },
                  { id: 'breakout', label: 'Channel Breakout' }
                ].map(strat => (
                  <button
                    key={strat.id}
                    onClick={() => setSelectedStrategy(strat.id)}
                    style={{
                      padding: '10px 16px',
                      borderRadius: '6px',
                      border: '1px solid',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      transition: 'all 0.2s',
                      backgroundColor: selectedStrategy === strat.id ? 'var(--primary-bg)' : 'rgba(15, 23, 42, 0.02)',
                      borderColor: selectedStrategy === strat.id ? 'var(--primary)' : 'var(--border-color)',
                      color: selectedStrategy === strat.id ? 'var(--primary)' : 'var(--text-secondary)'
                    }}
                  >
                    {strat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Asset Select */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Underlying Asset</label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[
                  { id: 'nifty', label: 'NIFTY 50 Index' },
                  { id: 'btc', label: 'Bitcoin (BTC)' },
                  { id: 'aapl', label: 'Apple Inc. (AAPL)' }
                ].map(asset => (
                  <button
                    key={asset.id}
                    onClick={() => setSelectedAsset(asset.id)}
                    style={{
                      padding: '10px 16px',
                      borderRadius: '6px',
                      border: '1px solid',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      transition: 'all 0.2s',
                      backgroundColor: selectedAsset === asset.id ? 'var(--secondary-bg)' : 'rgba(15, 23, 42, 0.02)',
                      borderColor: selectedAsset === asset.id ? 'var(--secondary)' : 'var(--border-color)',
                      color: selectedAsset === asset.id ? 'var(--secondary)' : 'var(--text-secondary)'
                    }}
                  >
                    {asset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Action Button */}
            <button
              onClick={onStartSim}
              className="btn btn-primary"
              style={{ width: '100%', padding: '14px', marginTop: '12px' }}
              disabled={isSimulating}
            >
              {isSimulating ? 'Running Backtest...' : 'Run Backtest'} <Play size={16} />
            </button>
          </div>

          {/* Results Display Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minHeight: '300px', justifyContent: 'center' }}>
            {!isSimulating && !simulationDone && (
              <div style={{ textAlign: 'center', padding: '40px 0' }}>
                <BarChart2 size={48} style={{ color: 'var(--text-muted)', marginBottom: '16px' }} />
                <h4 style={{ fontSize: '1.1rem', marginBottom: '6px' }}>Ready for Simulation</h4>
                <p style={{ fontSize: '0.85rem', margin: 0 }}>Configure variables on the left and start backtesting</p>
              </div>
            )}

            {isSimulating && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center', width: '100%', padding: '40px 0' }}>
                <div style={{ width: '80px', height: '80px', borderRadius: '50%', border: '4px solid var(--border-color)', borderTopColor: 'var(--primary)', animation: 'spin 1.5s infinite linear' }}></div>
                <h4 style={{ fontSize: '1.1rem' }}>Parsing 10 Years Historical Data...</h4>
                <div style={{ width: '100%', maxWidth: '320px', height: '8px', backgroundColor: 'var(--border-color)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ width: `${simulationProgress}%`, height: '100%', backgroundColor: 'var(--primary)', transition: 'width 0.1s ease' }}></div>
                </div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{simulationProgress}% Complete</span>
              </div>
            )}

            {simulationDone && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', textAlign: 'left' }} className="animate-fade-in">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px' }}>
                  <h4 style={{ fontSize: '1.2rem', color: 'var(--text-primary)' }}>Simulation Results</h4>
                  <span className="badge badge-success">Completed Successfully</span>
                </div>

                {/* Metrics Row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }} className="sim-metrics-grid">
                  <div style={{ backgroundColor: 'rgba(15, 23, 42, 0.02)', padding: '12px 16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Total Profit</span>
                    <h4 style={{ fontSize: '1.6rem', color: 'var(--success)', fontWeight: 800 }}>{currentResult.profit}</h4>
                  </div>
                  <div style={{ backgroundColor: 'rgba(15, 23, 42, 0.02)', padding: '12px 16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Win Rate</span>
                    <h4 style={{ fontSize: '1.6rem', color: 'var(--text-primary)', fontWeight: 800 }}>{currentResult.winRate}</h4>
                  </div>
                  <div style={{ backgroundColor: 'rgba(15, 23, 42, 0.02)', padding: '12px 16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Max Drawdown</span>
                    <h4 style={{ fontSize: '1.6rem', color: 'var(--danger)', fontWeight: 800 }}>{currentResult.drawDown}</h4>
                  </div>
                  <div style={{ backgroundColor: 'rgba(15, 23, 42, 0.02)', padding: '12px 16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Sharpe Ratio</span>
                    <h4 style={{ fontSize: '1.6rem', color: 'var(--secondary)', fontWeight: 800 }}>{currentResult.sharpe}</h4>
                  </div>
                </div>

                {/* Return Curve SVG */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Equity Growth Curve</span>
                  <div style={{ height: '100px', width: '100%', backgroundColor: 'rgba(15, 23, 42, 0.03)', borderRadius: '8px', border: '1px solid var(--border-color)', position: 'relative' }}>
                    <svg width="100%" height="100%" viewBox="0 0 400 100" preserveAspectRatio="none" style={{ position: 'absolute' }}>
                      <polyline
                        fill="none"
                        stroke="var(--success)"
                        strokeWidth="2.5"
                        points={currentResult.chartPoints}
                      />
                    </svg>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <style>{`
        @keyframes spin {
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </section>
  );
}
