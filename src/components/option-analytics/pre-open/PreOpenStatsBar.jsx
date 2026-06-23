import React from 'react';

export default function PreOpenStatsBar({
  niftyLtp = 0.0,
  niftyChange = 0.0,
  niftyChangePct = 0.0,
  bankNiftyLtp = 0.0,
  bankNiftyChange = 0.0,
  bankNiftyChangePct = 0.0,
  lastUpdated = '-',
  advances = 0,
  declines = 0,
  unchanged = 0
}) {
  // Compute ratios for the visual market breadth bar
  const total = advances + declines + unchanged || 1;
  const advPct = (advances / total) * 100;
  const decPct = (declines / total) * 100;
  const uncPct = 100 - advPct - decPct;

  return (
    <div className="po-stats-bar">
      <style>{`
        .po-stats-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-family: 'Outfit', 'DM Sans', sans-serif;
          font-size: 0.82rem;
          font-weight: 700;
          color: #37474f;
          flex-wrap: wrap;
          gap: 1.5rem;
          margin-bottom: 0.5rem;
        }

        .stats-bar__left {
          display: flex;
          align-items: center;
          gap: 1rem;
          flex-wrap: wrap;
        }

        .index-capsule {
          background: rgba(255, 255, 255, 0.65);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(178, 223, 219, 0.5);
          border-radius: 20px;
          padding: 6px 14px;
          display: flex;
          align-items: center;
          gap: 8px;
          box-shadow: 0 4px 10px rgba(0, 128, 128, 0.03);
          transition: all 0.25s ease;
        }

        .index-capsule:hover {
          transform: translateY(-1px);
          box-shadow: 0 6px 15px rgba(0, 128, 128, 0.06);
          border-color: rgba(0, 128, 128, 0.2);
        }

        .index-name {
          color: #78909c;
          font-size: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .index-ltp {
          color: #0b4a4b;
          font-weight: 800;
        }

        .index-change-glow {
          color: #0ca975;
          display: inline-flex;
          align-items: center;
          gap: 3px;
          background: rgba(12, 169, 117, 0.1);
          padding: 2px 8px;
          border-radius: 12px;
          font-size: 0.75rem;
        }

        .stats-bar__right {
          display: flex;
          align-items: center;
          gap: 2rem;
          flex-wrap: wrap;
        }

        .update-info {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 4px;
        }

        .update-time {
          color: #78909c;
          font-size: 0.75rem;
          font-weight: 600;
        }

        .breadth-stats {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 0.78rem;
        }

        .text-adv { color: #0ca975; font-weight: 800; }
        .text-dec { color: #d66c6c; font-weight: 800; }
        .text-unc { color: #78909c; font-weight: 800; }

        /* Market Breadth Progress Bar */
        .breadth-progress-track {
          width: 140px;
          height: 6px;
          border-radius: 10px;
          overflow: hidden;
          background: #e0e0e0;
          display: flex;
          box-shadow: inset 0 1px 2px rgba(0,0,0,0.05);
        }

        .breadth-progress-adv { background: #0ca975; }
        .breadth-progress-dec { background: #d66c6c; }
        .breadth-progress-unc { background: #90a4ae; }
      `}</style>

      {/* Index Ticker Capsules */}
      <div className="stats-bar__left">
        <div className="index-capsule">
          <span className="index-name">Nifty 50</span>
          <span className="index-ltp">₹{niftyLtp.toFixed(2)}</span>
          <span className="index-change-glow">
            <i className="fa-solid fa-arrow-up-right"></i>
            +{niftyChange.toFixed(2)} (+{niftyChangePct.toFixed(2)}%)
          </span>
        </div>
        <div className="index-capsule">
          <span className="index-name">Nifty Bank</span>
          <span className="index-ltp">₹{bankNiftyLtp.toFixed(2)}</span>
          <span className="index-change-glow">
            <i className="fa-solid fa-arrow-up-right"></i>
            +{bankNiftyChange.toFixed(2)} (+{bankNiftyChangePct.toFixed(2)}%)
          </span>
        </div>
      </div>

      {/* Right side stats & Breadth Ratio Bar */}
      <div className="stats-bar__right">
        <div className="update-info">
          <div className="update-time">
            Last Synced: <span style={{ color: '#0b4a4b', fontWeight: 800 }}>{lastUpdated}</span>
          </div>
          <div className="breadth-stats">
            <span className="text-adv">ADV {advances}</span>
            <span style={{ color: '#b2dfdb' }}>/</span>
            <span className="text-dec">DEC {declines}</span>
            <span style={{ color: '#b2dfdb' }}>/</span>
            <span className="text-unc">UNC {unchanged}</span>
          </div>
        </div>

        {/* Visual Ratio Bar */}
        <div className="breadth-progress-track" title={`Advances: ${advances}, Declines: ${declines}, Unchanged: ${unchanged}`}>
          <div className="breadth-progress-adv" style={{ width: `${advPct}%` }}></div>
          <div className="breadth-progress-dec" style={{ width: `${decPct}%` }}></div>
          <div className="breadth-progress-unc" style={{ width: `${uncPct}%` }}></div>
        </div>
      </div>
    </div>
  );
}
