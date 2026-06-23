import React from 'react';
import CustomDropdown from '../../common/CustomDropdown';

const indexOptions = [
  { value: 'FNO', label: 'All F&O Data' },
  { value: 'NIFTY', label: 'Nifty 50' },
  { value: 'BANKNIFTY', label: 'Nifty Bank' },
  { value: 'FINNIFTY', label: 'Nifty Fin Service' },
  { value: 'MIDCPNIFTY', label: 'Nifty Mid Select' },
  { value: 'NIFTYIT', label: 'Nifty It' },
  { value: 'NIFTYREALTY', label: 'Nifty Realty' },
  { value: 'NIFTYINFRA', label: 'Nifty Infra' },
  { value: 'NIFTYENERGY', label: 'Nifty Energy' },
  { value: 'NIFTYFMCG', label: 'Nifty Fmcg' },
  { value: 'NIFTYMNC', label: 'Nifty Mnc' },
  { value: 'NIFTYPHARMA', label: 'Nifty Pharma' },
  { value: 'NIFTYPSE', label: 'Nifty Pse' },
  { value: 'NIFTYPSUBANK', label: 'Nifty Psu Bank' },
  { value: 'NIFTYSERVSECTOR', label: 'Nifty Serv Sector' },
  { value: 'NIFTYAUTO', label: 'Nifty Auto' },
  { value: 'NIFTYMEDIA', label: 'Nifty Media' },
  { value: 'NIFTYMETAL', label: 'Nifty Metal' },
  { value: 'NIFTYCOMMODITIES', label: 'Nifty Commodities' },
  { value: 'NIFTYCONSUMPTION', label: 'Nifty Consumption' },
  { value: 'NIFTYPVTBANK', label: 'Nifty Pvt Bank' },
  { value: 'NIFTYCONSRDURBL', label: 'Nifty Consr Durbl' },
  { value: 'NIFTYHEALTHCARE', label: 'Nifty Healthcare' },
  { value: 'NIFTYOILANDGAS', label: 'Nifty Oil And Gas' },
  { value: 'NIFTYINDDEFENCE', label: 'Nifty Ind Defence' },
  { value: 'NIFTYINDTOURISM', label: 'Nifty Ind Tourism' }
];

export default function PreOpenFilterPanel({
  mode,
  setMode,
  date,
  setDate,
  indexSelection,
  setIndexSelection,
  searchQuery,
  setSearchQuery,
  onGo
}) {
  return (
    <div className="po-filter-panel">
      <style>{`
        .po-filter-panel {
          position: relative;
          z-index: 100;
          background: rgba(255, 255, 255, 0.7);
          backdrop-filter: blur(16px);
          border: 1px solid rgba(255, 255, 255, 0.5);
          border-radius: 16px;
          padding: 1.25rem;
          display: flex;
          align-items: center;
          gap: 1.75rem;
          flex-wrap: wrap;
          box-shadow: 0 8px 32px rgba(0, 128, 128, 0.05);
          transition: all 0.3s ease;
        }

        .po-filter-panel:hover {
          box-shadow: 0 12px 40px rgba(0, 128, 128, 0.08);
          border-color: rgba(178, 223, 219, 0.5);
        }

        .filter-group {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .filter-label {
          font-size: 0.72rem;
          font-weight: 800;
          color: #0b4a4b;
          text-transform: uppercase;
          letter-spacing: 1px;
          opacity: 0.85;
        }

        /* Segmented Toggle Control for Mode */
        .mode-segmented-control {
          display: flex;
          background: rgba(178, 223, 219, 0.3);
          border-radius: 10px;
          padding: 4px;
          position: relative;
          width: 200px;
          height: 38px;
          border: 1px solid rgba(178, 223, 219, 0.5);
        }

        .mode-btn {
          flex: 1;
          border: none;
          background: transparent;
          font-size: 0.82rem;
          font-weight: 700;
          color: #546e7a;
          cursor: pointer;
          z-index: 2;
          transition: color 0.25s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
        }

        .mode-slider {
          position: absolute;
          top: 4px;
          left: 4px;
          width: calc(50% - 4px);
          height: calc(100% - 8px);
          background: #ffffff;
          border-radius: 8px;
          box-shadow: 0 4px 10px rgba(0, 128, 128, 0.1);
          transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
          z-index: 1;
        }

        .mode-btn--active {
          color: #008080;
        }

        /* Premium Input Controls */
        .filter-input-glass {
          height: 38px;
          border: 1px solid rgba(178, 223, 219, 0.8);
          border-radius: 10px;
          padding: 0 12px;
          font-size: 0.85rem;
          font-weight: 700;
          color: #0b4a4b;
          outline: none;
          background-color: rgba(255, 255, 255, 0.6);
          min-width: 150px;
          transition: all 0.25s ease;
        }

        .filter-input-glass:focus {
          border-color: var(--primary, #008080);
          background-color: #ffffff;
          box-shadow: 0 0 0 3px rgba(0, 128, 128, 0.15);
        }

        /* Search Glow Wrapper */
        .search-glow-wrapper {
          position: relative;
          flex: 1;
          min-width: 240px;
        }

        .search-glow-input {
          width: 100%;
          padding-left: 36px !important;
        }

        .search-icon-glow {
          position: absolute;
          left: 12px;
          top: 50%;
          transform: translateY(-50%);
          color: #008080;
          font-size: 0.9rem;
          opacity: 0.7;
        }

        /* Go Button Gradient */
        .btn-go-gradient {
          background: linear-gradient(135deg, #008080, #00bfa5);
          color: #ffffff;
          border: none;
          border-radius: 10px;
          height: 38px;
          padding: 0 28px;
          font-size: 0.85rem;
          font-weight: 800;
          letter-spacing: 0.5px;
          cursor: pointer;
          transition: all 0.25s ease;
          box-shadow: 0 4px 15px rgba(0, 128, 128, 0.2);
          align-self: flex-end;
        }

        .btn-go-gradient:hover {
          background: linear-gradient(135deg, #006666, #00a892);
          box-shadow: 0 6px 20px rgba(0, 128, 128, 0.35);
          transform: translateY(-1px);
        }

        .btn-go-gradient:active {
          transform: translateY(1px);
        }

        /* Custom Dropdown Overrides to Match User's Screenshot */
        .po-filter-panel .custom-dropdown-container {
          width: 190px !important;
        }

        .po-filter-panel .custom-dropdown-trigger {
          height: 38px !important;
          border: 1px solid rgba(178, 223, 219, 0.8) !important;
          border-radius: 10px !important;
          padding: 0 12px !important;
          font-size: 0.85rem !important;
          font-weight: 700 !important;
          color: #bf5f2b !important;
          background-color: rgba(255, 255, 255, 0.6) !important;
          outline: none !important;
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
        }

        .po-filter-panel .custom-dropdown-menu {
          background-color: #ffffff !important;
          border: 1px solid rgba(178, 223, 219, 0.8) !important;
          border-radius: 10px !important;
          box-shadow: 0 8px 32px rgba(0, 128, 128, 0.1) !important;
          min-width: 220px !important;
          max-height: 280px !important;
          padding: 4px 0 !important;
        }

        /* Webkit scrollbar styling to match the screenshot */
        .po-filter-panel .custom-dropdown-menu::-webkit-scrollbar {
          width: 8px !important;
        }
        
        .po-filter-panel .custom-dropdown-menu::-webkit-scrollbar-track {
          background: #f7f7f7 !important;
          border-radius: 0 10px 10px 0 !important;
        }
        
        .po-filter-panel .custom-dropdown-menu::-webkit-scrollbar-thumb {
          background: #888888 !important;
          border-radius: 4px !important;
        }
        
        .po-filter-panel .custom-dropdown-menu::-webkit-scrollbar-thumb:hover {
          background: #666666 !important;
        }

        .po-filter-panel .custom-dropdown-item {
          font-family: 'Outfit', sans-serif !important;
          color: #c25e2e !important;
          font-weight: 700 !important;
          font-size: 0.85rem !important;
          padding: 8px 12px !important;
          background-color: transparent !important;
          outline: none !important;
          border-radius: 4px !important;
          margin: 2px 4px !important;
          transition: all 0.12s ease !important;
        }

        /* Hover and selection state matching screenshot */
        .po-filter-panel .custom-dropdown-item:hover,
        .po-filter-panel .custom-dropdown-item.selected {
          background-color: #1976d2 !important;
          color: #ffffff !important;
          outline: none !important;
        }

        .po-filter-panel .custom-dropdown-menu > div:first-child {
          background-color: #ffffff !important;
          border-bottom: 1px solid rgba(178, 223, 219, 0.4) !important;
        }

        .po-filter-panel .custom-dropdown-menu input {
          background-color: #f7f7f7 !important;
          border: 1px solid rgba(178, 223, 219, 0.6) !important;
          color: #0b4a4b !important;
          font-family: 'Outfit', sans-serif !important;
        }
      `}</style>

      {/* Segmented Mode Control */}
      <div className="filter-group">
        <span className="filter-label">Data Mode</span>
        <div className="mode-segmented-control">
          <div
            className="mode-slider"
            style={{ transform: mode === 'historical' ? 'translateX(100%)' : 'translateX(0)' }}
          />
          <button
            type="button"
            className={`mode-btn ${mode === 'live' ? 'mode-btn--active' : ''}`}
            onClick={() => setMode('live')}
          >
            <i className="fa-solid fa-circle" style={{ fontSize: '0.45rem', color: mode === 'live' ? '#00bfa5' : '#b0bec5' }}></i>
            Live
          </button>
          <button
            type="button"
            className={`mode-btn ${mode === 'historical' ? 'mode-btn--active' : ''}`}
            onClick={() => setMode('historical')}
          >
            <i className="fa-solid fa-history" style={{ fontSize: '0.7rem' }}></i>
            Historical
          </button>
        </div>
      </div>

      {/* Date Input */}
      <div className="filter-group">
        <span className="filter-label">Session Date</span>
        <input
          type="text"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="filter-input-glass"
          style={{ width: '160px' }}
        />
      </div>

      {/* Indices Dropdown */}
      <div className="filter-group">
        <span className="filter-label">Market Index</span>
        <CustomDropdown
          value={indexSelection}
          options={indexOptions}
          onChange={setIndexSelection}
          placeholder="Select Index..."
        />
      </div>

      {/* Symbol Search */}
      <div className="filter-group search-glow-wrapper">
        <span className="filter-label">Symbol Finder</span>
        <div style={{ position: 'relative' }}>
          <i className="fa-solid fa-magnifying-glass search-icon-glow"></i>
          <input
            type="text"
            placeholder="Search for particular symbol..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="filter-input-glass search-glow-input"
          />
        </div>
      </div>

      {/* Go Action */}
      <button className="btn-go-gradient" onClick={onGo}>
        Analyze Market
      </button>
    </div>
  );
}
