import React, { useState, useMemo } from 'react';
import AnalyticsSidebar from '../../components/option-analytics/AnalyticsSidebar';
import PreOpenFilterPanel from '../../components/option-analytics/pre-open/PreOpenFilterPanel';
import PreOpenStatsBar from '../../components/option-analytics/pre-open/PreOpenStatsBar';
import PreOpenMiniTable from '../../components/option-analytics/pre-open/PreOpenMiniTable';

export default function PreOpenMarketPage() {
  const [mode, setMode] = useState('live');
  const [date, setDate] = useState('Thu, Jul 16, 2026');
  const [indexSelection, setIndexSelection] = useState('FNO');
  const [searchQuery, setSearchQuery] = useState('');

  // 1. Pre-open Market Advances data
  const marketAdvances = useMemo(() => {
    const list = [];
    return list.filter(item => item.symbol.toUpperCase().includes(searchQuery.toUpperCase()));
  }, [searchQuery]);

  // 2. Pre-open Market Declines data
  const marketDeclines = useMemo(() => {
    const list = [];
    return list.filter(item => item.symbol.toUpperCase().includes(searchQuery.toUpperCase()));
  }, [searchQuery]);

  // 3. Pre-open Indice Advances data
  const indiceAdvances = useMemo(() => {
    const list = [];
    return list.filter(item => item.symbol.toUpperCase().includes(searchQuery.toUpperCase()));
  }, [searchQuery]);

  // 4. Pre-open Indice Declines data (Empty by default)
  const indiceDeclines = useMemo(() => {
    return [];
  }, []);

  const handleGo = () => {
    console.log("Pre-open filter applied:", { mode, date, indexSelection });
  };

  return (
    <div className="analytics-shell">
      <style>{`
        .po-main-layout {
          flex: 1;
          background: linear-gradient(135deg, #eef7f6 0%, #f6fbfb 50%, #e0f2f1 100%);
          padding: 1.5rem 2rem;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 0.6rem;
          position: relative;
          z-index: 1;
        }

        .po-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid rgba(178, 223, 219, 0.4);
          padding-bottom: 12px;
        }

        .po-header__title {
          display: flex;
          align-items: center;
          font-family: 'Outfit', sans-serif;
        }

        .po-header__title-text {
          font-size: 1.5rem;
          font-weight: 900;
          color: #0b4a4b;
          letter-spacing: -0.02em;
        }

        .po-header__separator {
          margin: 0 12px;
          color: rgba(178, 223, 219, 0.8);
          font-weight: 300;
          font-size: 1.3rem;
        }

        .po-header__subtitle {
          font-size: 1.05rem;
          color: #546e7a;
          font-weight: 700;
          letter-spacing: 0.5px;
        }

        /* Red Badge Button - Modernized */
        .btn-cliq-gradient {
          background: linear-gradient(135deg, #b71c1c, #d32f2f);
          color: #ffffff;
          border: none;
          padding: 6px 14px;
          border-radius: 8px;
          font-size: 0.82rem;
          font-weight: 800;
          display: flex;
          align-items: center;
          gap: 6px;
          cursor: pointer;
          transition: all 0.25s ease;
          box-shadow: 0 4px 10px rgba(183, 28, 28, 0.25);
        }

        .btn-cliq-gradient:hover {
          box-shadow: 0 6px 15px rgba(183, 28, 28, 0.4);
          transform: translateY(-1px);
        }

        .badge-1c-round {
          background: #ffffff;
          color: #b71c1c;
          padding: 2px 5px;
          border-radius: 4px;
          font-size: 0.7rem;
          font-weight: 900;
        }

        .user-avatar-circle {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          background: linear-gradient(135deg, #008080, #00bfa5);
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #ffffff;
          font-weight: 800;
          font-size: 0.9rem;
          box-shadow: 0 4px 10px rgba(0, 128, 128, 0.2);
          border: 2px solid #ffffff;
        }

        /* 2x2 Tables Grid Layout */
        .po-tables-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.5rem;
          margin-top: 0.5rem;
        }

        @media (max-width: 1024px) {
          .po-tables-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Sidebar Navigation */}
      <AnalyticsSidebar />

      <div className="po-main-layout">
        {/* Top Header Row */}
        <div className="po-header">
          <div className="po-header__title">
            <span className="po-header__title-text">Pre-Open Market</span>
            <span className="po-header__separator">|</span>
            <span className="po-header__subtitle">Equity</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="user-avatar-circle" title="N Jagadish">
              J
            </div>
          </div>
        </div>

        {/* Filter Controls Row */}
        <PreOpenFilterPanel 
          mode={mode}
          setMode={setMode}
          date={date}
          setDate={setDate}
          indexSelection={indexSelection}
          setIndexSelection={setIndexSelection}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onGo={handleGo}
        />

        {/* Live Index Statistics Ticker & Advances Summary */}
        <PreOpenStatsBar 
          niftyLtp={0.0}
          niftyChange={0.0}
          niftyChangePct={0.0}
          bankNiftyLtp={0.0}
          bankNiftyChange={0.0}
          bankNiftyChangePct={0.0}
          lastUpdated="-"
          advances={0}
          declines={0}
          unchanged={0}
        />

        {/* 2x2 Paginated Tables Grid */}
        <div className="po-tables-grid">
          {/* Top-Left: Market Advances */}
          <PreOpenMiniTable 
            title="Pre-open Market Advances"
            stocks={marketAdvances}
            isAdvancesTable={true}
          />

          {/* Top-Right: Market Declines */}
          <PreOpenMiniTable 
            title="Pre-open Market Declines"
            stocks={marketDeclines}
            isAdvancesTable={false}
          />

          {/* Bottom-Left: Indice Advances */}
          <PreOpenMiniTable 
            title="Pre-open Indice Advances"
            stocks={indiceAdvances}
            isAdvancesTable={true}
          />

          {/* Bottom-Right: Indice Declines (Empty) */}
          <PreOpenMiniTable 
            title="Pre-open Indice Declines"
            stocks={indiceDeclines}
            isAdvancesTable={false}
            emptyMessage="No data for table"
          />
        </div>
      </div>
    </div>
  );
}
