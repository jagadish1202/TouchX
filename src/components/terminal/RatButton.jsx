import React, { useState } from 'react';
import RatCalculator from './RatCalculator';

function RatButton({
  symbol = '',
  callStrike = '',
  putStrike = '',
  funds = {},
  storageKey = '',
  ratSettings = null,
  onSettingsChange = () => { },
  triggerToast = () => { }
}) {
  const [isRatModalOpen, setIsRatModalOpen] = useState(false);

  const handleToggle = () => {
    if (!ratSettings) {
      setIsRatModalOpen(true);
    } else {
      onSettingsChange(null);
      localStorage.removeItem(storageKey);
      triggerToast('RAT deactivated successfully!', 'info');
    }
  };

  const handleSaveSettings = (lossPct, rrRatio) => {
    if (lossPct !== undefined && rrRatio !== undefined) {
      const newSettings = { lossPercentage: lossPct, riskReward: rrRatio };
      onSettingsChange(newSettings);
      localStorage.setItem(storageKey, JSON.stringify(newSettings));
      triggerToast(`RAT activated successfully: Loss ${lossPct}%, R:R 1:${rrRatio}`, 'success');
    }
    setIsRatModalOpen(false);
  };

  // Build strike display string
  const strikeDisplay = [
    callStrike ? `CE ${callStrike}` : '',
    putStrike ? `PE ${putStrike}` : ''
  ].filter(Boolean).join(' | ');

  return (
    <>
      <button
        className={`rat-btn ${ratSettings ? 'active' : ''}`}
        onClick={handleToggle}
        title={ratSettings ? `RAT Active: ${ratSettings.lossPercentage}% Loss, 1:${ratSettings.riskReward} R:R` : "Open Risk Assist Technique (RAT)"}
        style={{
          width: 'fit-content',
          flexShrink: 0,
          margin: '0px'
        }}
      >
        <svg
          width="14"
          height="15"
          viewBox="0 0 14 15"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ flexShrink: 0 }}
        >
          {/* Left half - filled black */}
          <path
            d="M7 2.5 C 5.5 2.5, 3.5 1.8, 2 1.5 V 7 C 2 10.2, 4.5 12.8, 7 14 V 2.5 Z"
            fill="#000000"
            stroke="#000000"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          {/* Right half - blue outline */}
          <path
            d="M7 2.5 C 8.5 2.5, 10.5 1.8, 12 1.5 V 7 C 12 10.2, 9.5 12.8, 7 14"
            fill="none"
            stroke="#00a2b1"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span style={{ fontWeight: 'bold', letterSpacing: '0.5px' }}>RAT</span>
      </button>

      {isRatModalOpen && (
        <div className="rat-modal-overlay" onClick={() => setIsRatModalOpen(false)}>
          <div className="rat-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="rat-modal-header">
              <h5 className="rat-modal-title">
                <i className="fa-solid fa-shield-halved"></i>
                Risk Access Technique (RAT)
              </h5>
              <button className="rat-modal-close" onClick={() => setIsRatModalOpen(false)}>
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="rat-modal-body">
              <RatCalculator
                funds={funds}
                initialLossPercentage={ratSettings ? ratSettings.lossPercentage : 1.0}
                initialRiskReward={ratSettings ? ratSettings.riskReward : 2}
                onClose={handleSaveSettings}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default React.memo(RatButton);
