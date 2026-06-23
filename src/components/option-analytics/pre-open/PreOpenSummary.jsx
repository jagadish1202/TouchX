import React from 'react';

export default function PreOpenSummary({ advances, declines, unchanged, totalVolume }) {
  return (
    <div className="pre-open-summary">
      <style>{`
        .po-summary-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1.25rem;
          margin-bottom: 1.5rem;
        }

        .po-summary-card {
          background: rgba(255, 255, 255, 0.85);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(178, 223, 219, 0.5);
          border-radius: 10px;
          padding: 1rem;
          display: flex;
          align-items: center;
          gap: 12px;
          box-shadow: 0 4px 15px rgba(0, 128, 128, 0.03);
          transition: transform 0.2s ease;
        }

        .po-summary-card:hover {
          transform: translateY(-2px);
        }

        .po-icon-box {
          width: 42px;
          height: 42px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
          flex-shrink: 0;
        }

        .po-card-content {
          display: flex;
          flex-direction: column;
        }

        .po-card-label {
          font-size: 0.75rem;
          color: #78909c;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .po-card-value {
          font-size: 1.3rem;
          font-weight: 800;
          color: #0b4a4b;
        }
      `}</style>

      <div className="po-summary-grid">
        {/* Advances */}
        <div className="po-summary-card" style={{ borderLeft: '4px solid #0ca975' }}>
          <div className="po-icon-box" style={{ background: 'rgba(12, 169, 117, 0.1)', color: '#0ca975' }}>
            <i className="fa-solid fa-arrow-trend-up"></i>
          </div>
          <div className="po-card-content">
            <span className="po-card-label">Advances</span>
            <span className="po-card-value">{advances}</span>
          </div>
        </div>

        {/* Declines */}
        <div className="po-summary-card" style={{ borderLeft: '4px solid #d66c6c' }}>
          <div className="po-icon-box" style={{ background: 'rgba(214, 108, 108, 0.1)', color: '#d66c6c' }}>
            <i className="fa-solid fa-arrow-trend-down"></i>
          </div>
          <div className="po-card-content">
            <span className="po-card-label">Declines</span>
            <span className="po-card-value">{declines}</span>
          </div>
        </div>

        {/* Unchanged */}
        <div className="po-summary-card" style={{ borderLeft: '4px solid #78909c' }}>
          <div className="po-icon-box" style={{ background: 'rgba(120, 144, 156, 0.1)', color: '#78909c' }}>
            <i className="fa-solid fa-arrows-left-right"></i>
          </div>
          <div className="po-card-content">
            <span className="po-card-label">Unchanged</span>
            <span className="po-card-value">{unchanged}</span>
          </div>
        </div>

        {/* Total volume */}
        <div className="po-summary-card" style={{ borderLeft: '4px solid #008080' }}>
          <div className="po-icon-box" style={{ background: 'rgba(0, 128, 128, 0.1)', color: '#008080' }}>
            <i className="fa-solid fa-chart-simple"></i>
          </div>
          <div className="po-card-content">
            <span className="po-card-label">Pre-Open Volume</span>
            <span className="po-card-value">{totalVolume.toLocaleString()} shares</span>
          </div>
        </div>
      </div>
    </div>
  );
}
