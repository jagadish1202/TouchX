import React from 'react';

function OptionChainToolbar({
  symbol,
  setSymbol,
  expiries,
  selectedExpiry,
  setSelectedExpiry,
  fetchOptionChain,
  isLoading,
  callColumnLayout,
  setCallColumnLayout,
  putColumnLayout,
  setPutColumnLayout,
  onOpenSettings
}) {
  const defaultIndices = ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'SENSEX', 'BANKEX', 'CRUDEOIL', 'GOLD'];
  const uppercaseSymbol = symbol ? symbol.toUpperCase() : '';
  const showCustomOption = uppercaseSymbol && !defaultIndices.includes(uppercaseSymbol);

  const safeCallLayout = Array.isArray(callColumnLayout) ? callColumnLayout : [];
  const safePutLayout = Array.isArray(putColumnLayout) ? putColumnLayout : [];

  // Check if presets are active
  const hasOiPreset = ['oiInt', 'oiPct', 'oi', 'oiChg'].every(c => safeCallLayout.includes(c)) &&
                      ['oiInt', 'oiPct', 'oi', 'oiChg'].every(c => safePutLayout.includes(c));
  const hasGreeksPreset = ['delta', 'theta', 'gamma', 'vega'].every(c => safeCallLayout.includes(c)) &&
                          ['delta', 'theta', 'gamma', 'vega'].every(c => safePutLayout.includes(c));
  const hasPremiumPreset = ['straddle', 'combinedPremium', 'premium', 'intrinsic'].every(c => safeCallLayout.includes(c)) &&
                           ['straddle', 'combinedPremium', 'premium', 'intrinsic'].every(c => safePutLayout.includes(c));

  const applyOiPreset = () => {
    setCallColumnLayout(['oiInt', 'oiPct', 'oi', 'oiChg', 'iv', 'ltpPct', 'ltpChg', 'ltp', 'action']);
    setPutColumnLayout(['action', 'ltp', 'ltpChg', 'ltpPct', 'iv', 'oiChg', 'oi', 'oiPct', 'oiInt']);
  };

  const applyGreeksPreset = () => {
    setCallColumnLayout(['delta', 'theta', 'gamma', 'vega', 'iv', 'ltpPct', 'ltpChg', 'ltp', 'action']);
    setPutColumnLayout(['action', 'ltp', 'ltpChg', 'ltpPct', 'iv', 'vega', 'gamma', 'theta', 'delta']);
  };

  const applyPremiumPreset = () => {
    setCallColumnLayout(['straddle', 'combinedPremium', 'premium', 'intrinsic', 'iv', 'ltpPct', 'ltpChg', 'ltp', 'action']);
    setPutColumnLayout(['action', 'ltp', 'ltpChg', 'ltpPct', 'iv', 'intrinsic', 'premium', 'combinedPremium', 'straddle']);
  };

  return (
    <div
      style={{
        width: '260px',
        borderRight: '1px solid var(--border)',
        padding: '24px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        backgroundColor: 'var(--bg-panel)',
        height: '100vh',
        boxSizing: 'border-box',
        flexShrink: 0
      }}
    >
      {/* Brand Header */}
      <div className="d-flex align-items-center gap-2 pb-2 border-bottom" style={{ borderColor: 'var(--border)' }}>
        <i className="fa-solid fa-layer-group text-primary fs-5"></i>
        <h5 className="m-0 fw-bold" style={{ fontSize: '15px', letterSpacing: '0.5px', color: 'var(--text)' }}>OPTION CHAIN</h5>
      </div>

      {/* Symbol Selection */}
      <div style={{ position: 'relative', border: '1px solid var(--primary)', borderRadius: '6px', padding: '6px 12px 2px 12px', height: '42px', display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-panel)', width: '100%', boxSizing: 'border-box' }}>
        <label style={{ position: 'absolute', top: '-8px', left: '10px', backgroundColor: 'var(--bg-panel)', padding: '0 4px', fontSize: '10px', color: 'var(--primary)', fontWeight: '700' }}>Symbol</label>
        <select
          value={uppercaseSymbol}
          onChange={(e) => setSymbol && setSymbol(e.target.value)}
          className="form-select border-0 m-0 bg-transparent fw-bold text-uppercase"
          style={{
            fontSize: '13px',
            cursor: 'pointer',
            color: 'var(--text)',
            outline: 'none',
            boxShadow: 'none',
            paddingTop: '2px',
            paddingBottom: '2px',
            paddingLeft: '0px',
            paddingRight: '24px',
            width: '100%',
            backgroundColor: 'transparent'
          }}
        >
          {showCustomOption && <option value={uppercaseSymbol}>{uppercaseSymbol}</option>}
          <option value="NIFTY">NIFTY</option>
          <option value="BANKNIFTY">BANKNIFTY</option>
          <option value="FINNIFTY">FINNIFTY</option>
          <option value="MIDCPNIFTY">MIDCPNIFTY</option>
          <option value="SENSEX">SENSEX</option>
          <option value="BANKEX">BANKEX</option>
          <option value="CRUDEOIL">CRUDEOIL</option>
          <option value="GOLD">GOLD</option>
        </select>
      </div>

      {/* Expiry Selection */}
      <div style={{ position: 'relative', border: '1px solid var(--primary)', borderRadius: '6px', padding: '6px 12px 2px 12px', height: '42px', display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-panel)', width: '100%', boxSizing: 'border-box' }}>
        <label style={{ position: 'absolute', top: '-8px', left: '10px', backgroundColor: 'var(--bg-panel)', padding: '0 4px', fontSize: '10px', color: 'var(--primary)', fontWeight: '700' }}>Expiry Date</label>
        <select
          value={selectedExpiry}
          onChange={(e) => setSelectedExpiry && setSelectedExpiry(e.target.value)}
          disabled={!expiries || expiries.length === 0}
          className="form-select border-0 m-0 bg-transparent fw-bold"
          style={{
            fontSize: '13px',
            cursor: expiries && expiries.length > 0 ? 'pointer' : 'default',
            color: 'var(--text)',
            outline: 'none',
            boxShadow: 'none',
            paddingTop: '2px',
            paddingBottom: '2px',
            paddingLeft: '0px',
            paddingRight: '24px',
            width: '100%',
            backgroundColor: 'transparent'
          }}
        >
          {expiries && expiries.length > 0 ? (
            expiries.map(exp => (
              <option key={exp} value={exp}>{exp}</option>
            ))
          ) : (
            <option value={selectedExpiry || ''}>{selectedExpiry || 'Loading expiries...'}</option>
          )}
        </select>
      </div>

      {/* Refresh Button */}
      <button
        onClick={fetchOptionChain}
        className="btn text-uppercase d-flex align-items-center justify-content-center fw-bold transition-all"
        style={{
          backgroundColor: 'var(--primary)',
          color: 'var(--bg)',
          border: 'none',
          borderRadius: '6px',
          height: '40px',
          width: '100%',
          fontSize: '12px',
          letterSpacing: '0.5px'
        }}
      >
        {isLoading ? <span className="spinner-border spinner-border-sm me-2 text-white"></span> : null}
        REFRESH
      </button>

      {/* View Presets Group */}
      <div className="d-flex flex-column gap-2 mt-2">
        <label className="text-muted fw-bold" style={{ fontSize: '10px', letterSpacing: '0.5px', textTransform: 'uppercase' }}>Columns Preset</label>
        
        <button
          onClick={applyOiPreset}
          className="btn text-uppercase d-flex align-items-center justify-content-center fw-bold transition-all"
          style={{
            backgroundColor: hasOiPreset ? 'var(--primary)' : 'transparent',
            color: hasOiPreset ? 'var(--bg)' : 'var(--text)',
            border: hasOiPreset ? '1px solid var(--primary)' : '1px solid var(--border)',
            borderRadius: '6px',
            height: '40px',
            width: '100%',
            fontSize: '11px',
            letterSpacing: '0.5px'
          }}
        >
          SHOW OI
        </button>

        <button
          onClick={applyGreeksPreset}
          className="btn text-uppercase d-flex align-items-center justify-content-center fw-bold transition-all"
          style={{
            backgroundColor: hasGreeksPreset ? 'var(--primary)' : 'transparent',
            color: hasGreeksPreset ? 'var(--bg)' : 'var(--text)',
            border: hasGreeksPreset ? '1px solid var(--primary)' : '1px solid var(--border)',
            borderRadius: '6px',
            height: '40px',
            width: '100%',
            fontSize: '11px',
            letterSpacing: '0.5px'
          }}
        >
          SHOW GREEKS
        </button>

        <button
          onClick={applyPremiumPreset}
          className="btn text-uppercase d-flex align-items-center justify-content-center fw-bold transition-all"
          style={{
            backgroundColor: hasPremiumPreset ? 'var(--primary)' : 'transparent',
            color: hasPremiumPreset ? 'var(--bg)' : 'var(--text)',
            border: hasPremiumPreset ? '1px solid var(--primary)' : '1px solid var(--border)',
            borderRadius: '6px',
            height: '40px',
            width: '100%',
            fontSize: '11px',
            letterSpacing: '0.5px'
          }}
        >
          SHOW PREMIUM
        </button>
      </div>

      {/* Close Window aligned at bottom */}
      <button
        className="btn btn-outline-secondary w-100 fw-semibold d-flex align-items-center justify-content-center gap-2 transition-all mt-auto"
        onClick={() => window.close()}
        style={{ fontSize: '12px', height: '38px', borderRadius: '6px' }}
      >
        <i className="fa-solid fa-xmark"></i> Close Window
      </button>
    </div>
  );
}

export default React.memo(OptionChainToolbar);
