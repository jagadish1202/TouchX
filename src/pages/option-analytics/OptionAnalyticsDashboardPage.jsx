import React, { useMemo } from 'react';
import { getFallbackExpiriesList } from '../../utils/market';
import { generateAnalyticsData } from '../../utils/analyticsDataGenerator';

// Layout Components
import AnalyticsSidebar from '../../components/option-analytics/AnalyticsSidebar';
import IndexCard from '../../components/option-analytics/IndexCard';

export default function OptionAnalyticsDashboardPage() {
  const fallbackExpiries = getFallbackExpiriesList();
  const defaultExpiry = fallbackExpiries[0] || '';

  // Standard index configs for the options market
  const INDICES = useMemo(() => [
    {
      symbol: 'NIFTY',
      label: 'NIFTY 50',
      description: 'NSE Benchmark Index',
      change: 46.20,
      changePct: 0.18,
    },
    {
      symbol: 'BANKNIFTY',
      label: 'BANK NIFTY',
      description: 'Banking Sector Index',
      change: -120.50,
      changePct: -0.22,
    },
    {
      symbol: 'FINNIFTY',
      label: 'FIN NIFTY',
      description: 'Financial Services Index',
      change: 15.30,
      changePct: 0.06,
    },
    {
      symbol: 'SENSEX',
      label: 'SENSEX',
      description: 'BSE Benchmark Index',
      change: 190.40,
      changePct: 0.23,
    },
    {
      symbol: 'MIDCPNIFTY',
      label: 'MIDCAP NIFTY',
      description: 'Midcap Segment Index',
      change: -35.80,
      changePct: -0.24,
    }
  ], []);

  // Generate analytics summary for each index
  const indexSummaries = useMemo(() => {
    return INDICES.map(idx => {
      const data = generateAnalyticsData(idx.symbol, defaultExpiry);
      
      // Determine sentiment based on Put-Call Ratio (PCR)
      let sentiment = 'Neutral';
      let sentimentColor = '#ffb300'; // Yellow
      if (data.pcr > 1.05) {
        sentiment = 'Bullish';
        sentimentColor = '#0ca975'; // Green
      } else if (data.pcr < 0.9) {
        sentiment = 'Bearish';
        sentimentColor = '#d66c6c'; // Red
      }

      return {
        ...idx,
        ltp: data.spotPrice,
        atmStrike: data.atmStrike,
        maxPain: data.maxPainStrike || data.atmStrike,
        pcr: data.pcr.toFixed(2),
        totalCallOI: data.totalCallOI,
        totalPutOI: data.totalPutOI,
        sentiment,
        sentimentColor,
      };
    });
  }, [INDICES, defaultExpiry]);

  return (
    <div className="analytics-shell">
      <style>{`
        .analytics-dashboard {
          flex: 1;
          background: linear-gradient(135deg, #e0f2f1 0%, #f0faf9 50%, #e8f5e9 100%);
          padding: 1.5rem 2rem;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        .db-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid rgba(178, 223, 219, 0.4);
          padding-bottom: 12px;
        }

        .db-header__title h1 {
          font-size: 1.6rem;
          font-weight: 800;
          color: #0b4a4b;
          margin: 0;
          letter-spacing: -0.02em;
        }

        .db-header__title p {
          font-size: 0.85rem;
          color: #546e7a;
          margin: 4px 0 0 0;
        }

        .db-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          gap: 1.5rem;
        }

        .index-card {
          background: rgba(255, 255, 255, 0.85);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(178, 223, 219, 0.6);
          border-radius: 12px;
          padding: 1.25rem;
          box-shadow: 0 4px 15px rgba(0, 128, 128, 0.04);
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
          display: flex;
          flex-direction: column;
          gap: 12px;
          position: relative;
          overflow: hidden;
        }

        .index-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 4px;
          height: 100%;
          background: var(--primary, #008080);
          opacity: 0.8;
        }

        .index-card:hover {
          transform: translateY(-4px) scale(1.01);
          box-shadow: 0 12px 25px rgba(0, 128, 128, 0.09);
          border-color: rgba(0, 128, 128, 0.3);
        }

        .card-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          border-bottom: 1px dashed rgba(178, 223, 219, 0.5);
          padding-bottom: 8px;
        }

        .card-header__info h3 {
          font-size: 1.2rem;
          font-weight: 800;
          color: #0b4a4b;
          margin: 0;
        }

        .card-header__info span {
          font-size: 0.75rem;
          color: #78909c;
          display: block;
          margin-top: 1px;
        }

        .sentiment-badge {
          font-size: 0.7rem;
          font-weight: 700;
          text-transform: uppercase;
          padding: 3px 8px;
          border-radius: 20px;
          color: #ffffff;
          letter-spacing: 0.5px;
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }

        .ltp-row {
          display: flex;
          align-items: baseline;
          gap: 8px;
          margin: 4px 0;
        }

        .ltp-val {
          font-size: 1.8rem;
          font-weight: 800;
          color: #0b4a4b;
          font-family: 'DM Sans', sans-serif;
        }

        .chg-val {
          font-size: 0.85rem;
          font-weight: 700;
        }

        .metrics-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
        }

        .metric-cell {
          background: rgba(224, 242, 241, 0.4);
          border-radius: 6px;
          padding: 8px;
          text-align: center;
          border: 1px solid rgba(178, 223, 219, 0.3);
        }

        .metric-cell__label {
          font-size: 0.75rem;
          color: #78909c;
          margin-bottom: 2px;
        }

        .metric-cell__value {
          font-size: 0.95rem;
          font-weight: 700;
          color: #0b4a4b;
        }

        .oi-bar-container {
          margin-top: 4px;
        }

        .oi-bar-label {
          display: flex;
          justify-content: space-between;
          font-size: 0.75rem;
          color: #546e7a;
          margin-bottom: 4px;
          font-weight: 600;
        }

        .oi-progress-track {
          height: 6px;
          background: #eef6f6;
          border-radius: 10px;
          overflow: hidden;
          display: flex;
        }

        .oi-progress-call {
          background: #d66c6c;
          height: 100%;
        }

        .oi-progress-put {
          background: #0ca975;
          height: 100%;
        }

        .card-actions {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 6px;
          margin-top: 6px;
        }

        .card-actions button {
          border: 1px solid rgba(178, 223, 219, 0.7);
          background: transparent;
          color: #0b4a4b;
          font-size: 0.75rem;
          font-weight: 600;
          padding: 5px 0;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
        }

        .card-actions button:hover {
          background: #e0f2f1;
          border-color: var(--primary, #008080);
          color: var(--primary, #008080);
        }

        .card-drilldown-btn {
          margin-top: 4px;
          width: 100%;
          background: linear-gradient(135deg, #008080, #00bfa5);
          color: #ffffff;
          border: none;
          font-size: 0.85rem;
          font-weight: 700;
          padding: 8px 0;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s ease;
          box-shadow: 0 4px 10px rgba(0, 128, 128, 0.15);
          text-align: center;
        }

        .card-drilldown-btn:hover {
          background: linear-gradient(135deg, #006666, #00a892);
          box-shadow: 0 6px 15px rgba(0, 128, 128, 0.25);
          transform: translateY(-1px);
        }
      `}</style>

      {/* Options Analytics Sidebar - Active Dashboard */}
      <AnalyticsSidebar isDashboardActive={true} />

      <div className="analytics-dashboard">
        {/* Header Title Block */}
        <div className="db-header">
          <div className="db-header__title">
            <h1>Option Analytics Dashboard</h1>
            <p>Select any index below for detailed Open Interest, Payoff, and Greeks Analysis.</p>
          </div>
        </div>

        {/* Dashboard Grid of Index Cards */}
        <div className="db-grid">
          {indexSummaries.map((idx) => (
            <IndexCard key={idx.symbol} indexData={idx} />
          ))}
        </div>
      </div>
    </div>
  );
}
