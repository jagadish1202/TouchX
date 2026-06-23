import React from 'react';
import { FilePlus, ShieldCheck, Terminal, Activity, Calendar, Code } from 'lucide-react';

export default function ConfiguratorForm({
  selectedItem,
  showDeployForm,
  isCustomMode,
  deployAsset,
  setDeployAsset,
  executionBasis,
  setExecutionBasis,
  optionStrikeType,
  setOptionStrikeType,
  customStrikePrice,
  setCustomStrikePrice,
  optionContractType,
  setOptionContractType,
  premiumTargetType,
  setPremiumTargetType,
  customParams,
  handleParamChange,
  deploySuccess,
  handleDeploySubmit,
  onCancel,
  customName,
  setCustomName,
  customCategory,
  setCustomCategory,
  customIndicator,
  setCustomIndicator,
  customTrigger,
  setCustomTrigger
}) {

  const getCategoryIcon = (category) => {
    if (category?.includes('Python')) {
      return <Terminal size={16} style={{ color: '#f59e0b' }} />;
    } else if (category?.includes('Indicator')) {
      return <Activity size={16} style={{ color: '#10b981' }} />;
    } else {
      return <Calendar size={16} style={{ color: '#0ea5e9' }} />;
    }
  };

  if (!showDeployForm || !selectedItem) {
    return (
      <div className="glass-panel" style={{ padding: '48px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: 'var(--text-secondary)', minHeight: '100%', border: '1px dashed var(--border-color)', backgroundColor: 'transparent' }}>
        <Code size={48} style={{ color: 'var(--text-muted)', marginBottom: '16px' }} />
        <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 6px 0' }}>Strategy Configurator</h3>
        <p style={{ margin: 0, fontSize: '0.88rem', maxWidth: '320px' }}>
          Select a strategy file from the explorer sidebar or create a custom loop to configure and launch.
        </p>
      </div>
    );
  }

  return (
    <div
      className="glass-panel"
      style={{
        padding: '28px',
        border: '1px solid var(--primary)',
        backgroundColor: 'var(--bg-card)',
        minHeight: '100%'
      }}
    >
      {/* Form Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: 'var(--primary-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {isCustomMode ? <FilePlus size={18} style={{ color: 'var(--primary)' }} /> : getCategoryIcon(selectedItem.category)}
          </div>
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800 }}>
              {isCustomMode ? 'Create Strategy Builder' : `Configuring: ${selectedItem.name}`}
            </h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              File: <strong style={{ fontFamily: 'var(--font-mono)' }}>{selectedItem.fileName}</strong>
            </span>
          </div>
        </div>
        <button
          onClick={onCancel}
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.2rem' }}
        >
          ✕
        </button>
      </div>

      {deploySuccess ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '48px 0', gap: '12px' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: 'var(--success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--success)' }}>
            <ShieldCheck size={28} />
          </div>
          <h4 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--success)' }}>Strategy Successfully Deployed!</h4>
          <p style={{ fontSize: '0.85rem', margin: 0 }}>Starting loop processes and syncing parameters with broker co-locations...</p>
        </div>
      ) : (
        <form onSubmit={handleDeploySubmit}>
          {/* Meta descriptions */}
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: '1.45', marginBottom: '20px', backgroundColor: 'rgba(15, 23, 42, 0.02)', padding: '12px', borderRadius: '8px', borderLeft: '3px solid var(--primary)' }}>
            {selectedItem.description}
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px', marginBottom: '24px' }} className="form-grid">
            {/* CUSTOM BUILDER METADATA INPUTS */}
            {isCustomMode && (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Strategy Name</label>
                  <input
                    type="text"
                    placeholder="e.g. My Breakout Strategy"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="input-field"
                    required
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Strategy Category</label>
                  <select
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    className="input-field"
                  >
                    <option value="Python Strategies">Python Strategies</option>
                    <option value="Indicator Strategies">Indicator Strategies</option>
                    <option value="Event Strategies">Event Strategies</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Indicator Model</label>
                  <input
                    type="text"
                    placeholder="e.g. Supertrend (3, 10)"
                    value={customIndicator}
                    onChange={(e) => setCustomIndicator(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Execution Trigger Rule</label>
                  <input
                    type="text"
                    placeholder="e.g. Close crosses above upper channel"
                    value={customTrigger}
                    onChange={(e) => setCustomTrigger(e.target.value)}
                    className="input-field"
                  />
                </div>
              </>
            )}

            {/* Standard Asset selector */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Trading Asset Instrument</label>
              <select
                value={deployAsset}
                onChange={(e) => setDeployAsset(e.target.value)}
                className="input-field"
                style={{ padding: '10px 14px' }}
              >
                <option value="NIFTY 50">NIFTY 50 Index</option>
                <option value="BANKNIFTY">BANKNIFTY Index</option>
                <option value="BTC-USD">Bitcoin (BTC)</option>
                <option value="AAPL">Apple Inc. (AAPL)</option>
                <option value="TSLA">Tesla Inc. (TSLA)</option>
              </select>
            </div>

            {/* Execution Basis Toggle (Visible for index assets like NIFTY 50 and BANKNIFTY) */}
            {(deployAsset === 'NIFTY 50' || deployAsset === 'BANKNIFTY') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Execution Basis</label>
                <select
                  value={executionBasis}
                  onChange={(e) => setExecutionBasis(e.target.value)}
                  className="input-field"
                  style={{ padding: '10px 14px' }}
                >
                  <option value="index">Index Spot Price (Index Points based)</option>
                  <option value="option">Option Premium Price (Option Premium based)</option>
                </select>
              </div>
            )}

            {/* Dynamic Option Strike Settings (Only visible if Execution Basis is Option) */}
            {(deployAsset === 'NIFTY 50' || deployAsset === 'BANKNIFTY') && executionBasis === 'option' && (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Option Strike Selection</label>
                  <select
                    value={optionStrikeType}
                    onChange={(e) => setOptionStrikeType(e.target.value)}
                    className="input-field"
                    style={{ padding: '10px 14px' }}
                  >
                    <option value="ATM">ATM (At The Money)</option>
                    <option value="ITM">ITM (In The Money - 1 Strike)</option>
                    <option value="OTM">OTM (Out The Money + 1 Strike)</option>
                    <option value="custom">Custom Strike Price</option>
                  </select>
                </div>

                {optionStrikeType === 'custom' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Custom Strike Price</label>
                    <input
                      type="number"
                      value={customStrikePrice}
                      onChange={(e) => setCustomStrikePrice(e.target.value)}
                      placeholder={deployAsset === 'NIFTY 50' ? '23500' : '50000'}
                      className="input-field"
                      required
                    />
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Option Contract Type</label>
                  <select
                    value={optionContractType}
                    onChange={(e) => setOptionContractType(e.target.value)}
                    className="input-field"
                    style={{ padding: '10px 14px' }}
                  >
                    <option value="CE">CE (Call Option)</option>
                    <option value="PE">PE (Put Option)</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Premium Target Calculation</label>
                  <select
                    value={premiumTargetType}
                    onChange={(e) => setPremiumTargetType(e.target.value)}
                    className="input-field"
                    style={{ padding: '10px 14px' }}
                  >
                    <option value="points">Absolute Premium Points (e.g. +30 pts)</option>
                    <option value="percent">Percentage of Entry Premium (e.g. +25%)</option>
                  </select>
                </div>
              </>
            )}

            {/* RENDER DYNAMIC FIELDS BASED ON SELECTED PRESET FILE */}
            {Object.entries(customParams).map(([key, val]) => (
              <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  {(deployAsset === 'NIFTY 50' || deployAsset === 'BANKNIFTY') && executionBasis === 'option' && key.toLowerCase().includes('points')
                    ? key.replace('Points', ` Premium (${premiumTargetType === 'points' ? 'Points' : '%'})`).replace(/([A-Z])/g, ' $1').trim().replace(/^\w/, c => c.toUpperCase())
                    : key.replace(/([A-Z])/g, ' $1').trim().replace(/^\w/, c => c.toUpperCase())}
                </label>
                {key === 'rmsMode' ? (
                  <input
                    type="text"
                    value={String(val)}
                    readOnly
                    className="input-field"
                    style={{ backgroundColor: 'var(--primary-bg)', fontWeight: 600, color: 'var(--primary)', cursor: 'not-allowed' }}
                  />
                ) : key === 'sensitivity' ? (
                  <select
                    value={String(val)}
                    onChange={(e) => handleParamChange(key, e.target.value)}
                    className="input-field"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                ) : key === 'expiryDay' ? (
                  <select
                    value={String(val)}
                    onChange={(e) => handleParamChange(key, e.target.value)}
                    className="input-field"
                  >
                    <option value="Tuesday">FINNIFTY (Tuesday)</option>
                    <option value="Wednesday">BANKNIFTY (Wednesday)</option>
                    <option value="Thursday">NIFTY 50 (Thursday)</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    value={String(val)}
                    onChange={(e) => handleParamChange(key, e.target.value)}
                    className="input-field"
                  />
                )}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <button type="submit" className="btn btn-primary" style={{ padding: '10px 24px', fontSize: '0.88rem' }}>
              Deploy strategy loop
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="btn btn-secondary"
              style={{ padding: '10px 20px', fontSize: '0.88rem' }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
