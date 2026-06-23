import React from 'react';
import { FileText, Download, RefreshCw, CheckCircle, ShieldAlert, BarChart2 } from 'lucide-react';
import { generatePerformanceData, idxAndSeed } from './strategiesData';

export default function PerformanceModal({
  reportStrategy,
  onClose,
  reportTab,
  setReportTab,
  exportLoading,
  exportSuccessMsg,
  triggerExport,
  strategies
}) {
  if (!reportStrategy) return null;

  const perf = generatePerformanceData(reportStrategy);
  const seed = reportStrategy.id || 1;
  const isPython = reportStrategy.category?.includes('Python');

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.4)',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 100,
      padding: '24px'
    }}>
      <div className="glass-panel pulse-primary" style={{
        width: '100%',
        maxWidth: '850px',
        maxHeight: '90vh',
        overflowY: 'auto',
        backgroundColor: 'rgba(10, 15, 30, 0.98)',
        color: 'var(--text-primary)',
        border: '1px solid var(--primary)',
        borderRadius: '20px',
        padding: '32px',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        position: 'relative'
      }}>
        {/* Close Button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '24px',
            right: '24px',
            background: 'none',
            border: 'none',
            fontSize: '1.5rem',
            color: 'var(--text-muted)',
            cursor: 'pointer'
          }}
        >
          ✕
        </button>

        {/* Modal Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
              <h2 style={{ fontSize: '1.6rem', fontWeight: 800 }}>{reportStrategy.name}</h2>
              <span className={`badge ${reportStrategy.active ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: '0.65rem' }}>
                {reportStrategy.active ? 'Active Running' : 'Paused'}
              </span>
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Type: <strong>{reportStrategy.category}</strong> • Instrument: <strong>{reportStrategy.asset}</strong>
            </span>
          </div>

          {/* Export / Download Actions */}
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => triggerExport('pdf', reportStrategy.name)}
              disabled={exportLoading !== null}
              className="btn btn-secondary btn-sm"
              style={{ gap: '6px', fontSize: '0.78rem' }}
            >
              <FileText size={14} /> PDF Report
            </button>
            <button
              onClick={() => triggerExport('excel', reportStrategy.name)}
              disabled={exportLoading !== null}
              className="btn btn-secondary btn-sm"
              style={{ gap: '6px', fontSize: '0.78rem' }}
            >
              <Download size={14} /> Export Excel
            </button>
          </div>
        </div>

        {/* Export feedback message */}
        {exportLoading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: 'var(--primary-bg)', color: 'var(--primary)', padding: '10px 14px', borderRadius: '8px', fontSize: '0.82rem' }}>
            <RefreshCw size={14} style={{ animation: 'ticker 2s linear infinite' }} />
            Generating secure {exportLoading.toUpperCase()} sheet. Please wait...
          </div>
        )}
        {exportSuccessMsg && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: 'var(--success-bg)', color: 'var(--success)', padding: '10px 14px', borderRadius: '8px', fontSize: '0.82rem', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
            <CheckCircle size={14} />
            {exportSuccessMsg}
          </div>
        )}

        {/* TAB SELECTORS */}
        <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--border-color)', paddingBottom: '2px' }}>
          {[
            { id: 'summary', name: 'Summary View' },
            { id: 'detailed', name: 'Detailed Analytics' },
            { id: 'comparison', name: 'Comparison View' }
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setReportTab(t.id)}
              style={{
                padding: '8px 16px',
                border: 'none',
                background: 'none',
                fontSize: '0.9rem',
                fontWeight: 700,
                cursor: 'pointer',
                color: reportTab === t.id ? 'var(--primary)' : 'var(--text-secondary)',
                borderBottom: reportTab === t.id ? '2.5px solid var(--primary)' : '2.5px solid transparent',
                transition: 'all 0.2s'
              }}
            >
              {t.name}
            </button>
          ))}
        </div>

        {/* TAB CONTENT 1: SUMMARY VIEW */}
        {reportTab === 'summary' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Top Level Metric Badges */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '16px' }}>
              {[
                { label: 'CAGR', val: perf.cagr, color: 'var(--primary)' },
                { label: 'WIN RATE', val: perf.winRate, color: 'var(--success)' },
                { label: 'MAX DRAWDOWN', val: perf.drawdown, color: 'var(--danger)' },
                { label: 'SHARPE RATIO', val: perf.sharpe, color: '#f59e0b' },
                { label: 'PROFIT FACTOR', val: perf.profitFactor, color: '#0ea5e9' }
              ].map((m, i) => (
                <div key={i} className="glass-panel" style={{ padding: '16px', textAlign: 'center', backgroundColor: 'rgba(255,255,255,0.05)' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, display: 'block', marginBottom: '6px' }}>{m.label}</span>
                  <span style={{ fontSize: '1.3rem', fontWeight: 800, color: m.color, fontFamily: 'var(--font-mono)' }}>{m.val}</span>
                </div>
              ))}
            </div>

            {/* Sub Stats Tables Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px' }} className="form-grid">
              {/* Trading Stats */}
              <div className="glass-panel" style={{ padding: '18px', backgroundColor: 'rgba(255, 255, 255, 0.02)' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 800, marginBottom: '12px', color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px' }}>
                  Trading Statistics
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.85rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Total Trades</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{perf.totalTrades}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Winning / Losing</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>
                      <span style={{ color: 'var(--success)' }}>{perf.winningTrades}</span> / <span style={{ color: 'var(--danger)' }}>{perf.losingTrades}</span>
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Avg Profit / Loss</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>
                      <span style={{ color: 'var(--success)' }}>{perf.avgProfit}</span> / <span style={{ color: 'var(--danger)' }}>{perf.avgLoss}</span>
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Largest Win / Loss</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>
                      <span style={{ color: 'var(--success)' }}>{perf.largestWin}</span> / <span style={{ color: 'var(--danger)' }}>{perf.largestLoss}</span>
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Average Holding Time</span>
                    <strong>{perf.avgHoldingTime}</strong>
                  </div>
                </div>
              </div>

              {/* Risk & Capital Stats */}
              <div className="glass-panel" style={{ padding: '18px', backgroundColor: 'rgba(255, 255, 255, 0.02)' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 800, marginBottom: '12px', color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px' }}>
                  Risk & Capital Parameters
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.85rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk Reward Ratio</span>
                    <strong>{perf.riskReward}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Max Consecutive Wins / Losses</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{perf.maxConsecutiveWins} / {perf.maxConsecutiveLosses}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Initial Capital / Current Equity</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{perf.initialCapital} / {perf.currentEquity}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Net profit</span>
                    <strong style={{ color: 'var(--success)', fontFamily: 'var(--font-mono)' }}>{perf.netProfit} ({perf.netReturn})</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Recovery Factor</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{perf.recoveryFactor}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB CONTENT 2: DETAILED VIEW */}
        {reportTab === 'detailed' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
            {/* Equity Growth & Drawdown Curves */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px' }} className="form-grid">
              {/* SVG Equity growth chart */}
              <div className="glass-panel" style={{ padding: '18px' }}>
                <h4 style={{ fontSize: '0.88rem', fontWeight: 800, marginBottom: '12px', color: 'var(--text-secondary)' }}>Capital Growth Curve (INR)</h4>
                <div style={{ height: '140px', width: '100%', backgroundColor: 'rgba(15,23,42,0.01)', position: 'relative' }}>
                  <svg viewBox="0 0 500 130" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
                    <defs>
                      <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.25" />
                        <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <line x1="0" y1="20" x2="500" y2="20" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                    <line x1="0" y1="70" x2="500" y2="70" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                    <line x1="0" y1="120" x2="500" y2="120" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                    <path
                      d={`M 0,120 L ${perf.svgPoints} L 500,120 Z`}
                      fill="url(#equityGrad)"
                    />
                    <path
                      d={`M ${perf.svgPoints}`}
                      fill="none"
                      stroke="var(--primary)"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>

              {/* SVG Drawdown chart */}
              <div className="glass-panel" style={{ padding: '18px' }}>
                <h4 style={{ fontSize: '0.88rem', fontWeight: 800, marginBottom: '12px', color: 'var(--text-secondary)' }}>Maximum Drawdown Curve (%)</h4>
                <div style={{ height: '140px', width: '100%', backgroundColor: 'rgba(15,23,42,0.01)', position: 'relative' }}>
                  <svg viewBox="0 0 500 110" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
                    <defs>
                      <linearGradient id="ddGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--danger)" stopOpacity="0.25" />
                        <stop offset="100%" stopColor="var(--danger)" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <line x1="0" y1="20" x2="500" y2="20" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                    <line x1="0" y1="60" x2="500" y2="60" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                    <line x1="0" y1="100" x2="500" y2="100" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                    <path
                      d={`M 0,20 L ${perf.svgDDPoints} L 500,20 Z`}
                      fill="url(#ddGrad)"
                    />
                    <path
                      d={`M ${perf.svgDDPoints}`}
                      fill="none"
                      stroke="var(--danger)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>
            </div>

            {/* Monthly returns matrix */}
            <div className="glass-panel" style={{ padding: '18px' }}>
              <h4 style={{ fontSize: '0.88rem', fontWeight: 800, marginBottom: '12px', color: 'var(--text-secondary)' }}>Monthly Returns Matrix (INR)</h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '8px', fontSize: '0.78rem', textAlign: 'center' }}>
                {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map((month, idx) => {
                  const positive = idxAndSeed(seed, idx) % 2 === 0;
                  const returnVal = positive ? `+${3 + (idxAndSeed(seed, idx) % 5)}%` : `-${1 + (idxAndSeed(seed, idx) % 3)}%`;
                  return (
                    <div
                      key={month}
                      style={{
                        padding: '10px 4px',
                        borderRadius: '6px',
                        backgroundColor: positive ? 'var(--success-bg)' : 'var(--danger-bg)',
                        color: positive ? 'var(--success)' : 'var(--danger)',
                        border: '1px solid',
                        borderColor: positive ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)'
                      }}
                    >
                      <span style={{ display: 'block', fontWeight: 700, marginBottom: '2px', color: 'var(--text-secondary)' }}>{month}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800 }}>{returnVal}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent execution log */}
            <div className="glass-panel" style={{ padding: '18px' }}>
              <h4 style={{ fontSize: '0.88rem', fontWeight: 800, marginBottom: '12px', color: 'var(--text-secondary)' }}>Recent Execution Trades Log</h4>
              <div style={{ overflowX: 'auto' }}>
                <table className="custom-table" style={{ fontSize: '0.82rem' }}>
                  <thead>
                    <tr>
                      <th>Trade ID</th>
                      <th>Execution Time</th>
                      <th>Type</th>
                      <th>Instrument</th>
                      <th>Holding Window</th>
                      <th>PnL (INR)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perf.tradeHistory.map(t => (
                      <tr key={t.id}>
                        <td style={{ fontFamily: 'var(--font-mono)' }}>{t.id}</td>
                        <td>{t.time}</td>
                        <td>
                          <span className={`badge ${t.type === 'BUY' ? 'badge-success' : 'badge-danger'}`} style={{ padding: '2px 6px', fontSize: '0.62rem' }}>
                            {t.type}
                          </span>
                        </td>
                        <td>{t.asset}</td>
                        <td>{t.holdingTime}</td>
                        <td style={{
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 700,
                          color: t.pnl >= 0 ? 'var(--success)' : 'var(--danger)'
                        }}>
                          {t.pnl >= 0 ? '+' : ''}₹{t.pnl.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB CONTENT 3: COMPARISON VIEW */}
        {reportTab === 'comparison' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: 'rgba(79, 70, 229, 0.04)', padding: '12px 16px', borderRadius: '10px', fontSize: '0.85rem' }}>
              <ShieldAlert size={16} style={{ color: 'var(--primary)' }} />
              Compare current running co-located loop strategies side-by-side:
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="custom-table" style={{ fontSize: '0.85rem' }}>
                <thead>
                  <tr>
                    <th>Strategy Name</th>
                    <th>Category</th>
                    <th>Asset</th>
                    <th>CAGR</th>
                    <th>Win Rate</th>
                    <th>Drawdown</th>
                    <th>Sharpe</th>
                    <th>Profit Factor</th>
                  </tr>
                </thead>
                <tbody>
                  {strategies.map(s => {
                    const comparisonPerf = generatePerformanceData(s);
                    return (
                      <tr key={s.id} style={{ backgroundColor: s.id === reportStrategy.id ? 'rgba(79, 70, 229, 0.04)' : 'transparent' }}>
                        <td style={{ fontWeight: 800 }}>
                          {s.name} {s.id === reportStrategy.id && <span style={{ fontSize: '0.68rem', color: 'var(--primary)', marginLeft: '4px' }}>(Active)</span>}
                        </td>
                        <td>
                          <span className="badge badge-secondary" style={{ fontSize: '0.65rem' }}>{s.category.split(' ')[0]}</span>
                        </td>
                        <td>{s.asset}</td>
                        <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--primary)', fontWeight: 700 }}>{comparisonPerf.cagr}</td>
                        <td style={{ fontFamily: 'var(--font-mono)' }}>{comparisonPerf.winRate}</td>
                        <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--danger)' }}>{comparisonPerf.drawdown}</td>
                        <td style={{ fontFamily: 'var(--font-mono)', color: '#f59e0b', fontWeight: 700 }}>{comparisonPerf.sharpe}</td>
                        <td style={{ fontFamily: 'var(--font-mono)', color: '#0ea5e9' }}>{comparisonPerf.profitFactor}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
