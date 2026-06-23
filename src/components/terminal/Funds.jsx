import React from 'react';
import { api } from '../../utils/api';

/**
 * Funds component - Displays the trader's balance sheet.
 * Supports both live broker balances and simulated paper trading sandbox metrics.
 */
function Funds({
  funds = { cash: 0, collateral: 0, utilised: 0, available: 0, realizedPnL: 0, unrealizedPnL: 0, netPnL: 0 },
  portalFontSize = 14,
  isPaper = false,                 // Toggled on when url contains ?mode=paper
  onRefresh = () => { },          // Syncs funds balance after actions
  triggerToast = () => { },        // Renders alerts/toasts
}) {
  
  // Custom P&L color rendering helper
  const getPnlStyle = (val) => {
    const num = Number(val || 0);
    if (num > 0) return { color: 'var(--green)', fontWeight: '600' };
    if (num < 0) return { color: 'var(--red)', fontWeight: '600' };
    return { fontWeight: '600' };
  };

  // Indian Rupee formatting utility
  const formatCurrency = (val) => {
    if (val === undefined || val === null || val === '') return '—';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(val);
  };

  // Handles resetting the paper trading sandbox capital to default 3,000,000 INR
  const handleResetAccount = async () => {
    const confirm = window.confirm(
      "Are you sure you want to reset your paper trading account? This will clear all orders, positions, trades, and reset your funds back to ₹30,00,000.00."
    );
    if (!confirm) return;

    try {
      const res = await api.post('/api/v1/trading/paper/reset');
      if (res && res.success) {
        triggerToast("Paper trading sandbox reset successfully!", "success");
        if (onRefresh) {
          await onRefresh();
        }
      } else {
        triggerToast(res.message || "Failed to reset account", "danger");
      }
    } catch (err) {
      console.error("Error resetting sandbox:", err);
      triggerToast(err.message || "Error resetting sandbox", "danger");
    }
  };

  const paddingVal = portalFontSize <= 12 ? '1px' : portalFontSize >= 15 ? '3px' : '2px';
  const cellStyle = { paddingTop: paddingVal, paddingBottom: paddingVal };

  return (
    <div className="pt-0 pb-1 animate__animated animate__fadeIn">
      <div className="row g-3">
        {/* NSE - Derivatives Column */}
        <div className="col-12 col-md-6">
          <div
            className="terminal-card-custom p-3 h-100"
            style={{
              backgroundColor: 'var(--bg-panel)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              boxShadow: 'var(--shadow)',
              color: 'var(--text)',
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              minWidth: 0,
              wordWrap: 'break-word',
              backgroundClip: 'border-box'
            }}
          >
            <div className="d-flex align-items-center justify-content-between mb-2">
              <h5 className="fw-semibold mb-0" style={{ fontSize: `${portalFontSize + 3}px`, color: 'var(--text)', letterSpacing: '0.2px' }}>
                NSE - Derivatives
              </h5>
              
              {/* Show the sandbox reset option ONLY in paper trading mode */}
              {isPaper && (
                <button
                  onClick={handleResetAccount}
                  className="btn btn-sm py-0.5 px-2.5 fw-semibold transition-all d-flex align-items-center gap-1.5"
                  style={{
                    fontSize: `${portalFontSize - 1.5}px`,
                    borderRadius: '4px',
                    borderColor: 'rgba(239, 68, 68, 0.4)',
                    color: 'var(--red)',
                    backgroundColor: 'transparent',
                    borderWidth: '1px',
                    borderStyle: 'solid',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
                    e.currentTarget.style.borderColor = 'var(--red)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                    e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.4)';
                  }}
                >
                  <i className="fa-solid fa-rotate-left"></i>
                  Reset Sandbox
                </button>
              )}
            </div>

            <div className="table-responsive">
              <table className="table align-middle mb-0 text-start" style={{ fontSize: `${portalFontSize + 0.5}px`, color: 'var(--text)', lineHeight: '1.2' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                    <th className="text-start fw-semibold border-0" style={{ width: '60%', color: 'var(--text-muted)', ...cellStyle }}>Type</th>
                    <th className="text-end fw-semibold border-0" style={{ color: 'var(--text-muted)', ...cellStyle }}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>
                      {isPaper ? "Available Capital" : "Total Balance"}
                    </td>
                    <td className="text-end fw-semibold border-0" style={cellStyle}>
                      {formatCurrency(funds.cash)}
                    </td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>Used Margin</td>
                    <td className="text-end fw-semibold border-0" style={cellStyle}>
                      {formatCurrency(funds.utilised)}
                    </td>
                  </tr>
                  
                  {/* Under paper mode, display more descriptive P&L breakdowns */}
                  {isPaper ? (
                    <>
                      <tr style={{ borderBottom: '1px solid var(--border)' }}>
                        <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>Realized P&L</td>
                        <td className="text-end border-0" style={{ ...getPnlStyle(funds.realizedPnL), ...cellStyle }}>
                          {formatCurrency(funds.realizedPnL || 0)}
                        </td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid var(--border)' }}>
                        <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>Unrealized P&L</td>
                        <td className="text-end border-0" style={{ ...getPnlStyle(funds.unrealizedPnL), ...cellStyle }}>
                          {formatCurrency(funds.unrealizedPnL || 0)}
                        </td>
                      </tr>
                    </>
                  ) : (
                    <tr style={{ borderBottom: '1px solid var(--border)' }}>
                      <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>Realized P&L</td>
                      <td className="text-end fw-semibold border-0" style={cellStyle}>
                        {formatCurrency(0)}
                      </td>
                    </tr>
                  )}
                  
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>Available</td>
                    <td className="text-end fw-bold border-0" style={{ color: 'var(--green)', ...cellStyle }}>
                      {formatCurrency(funds.available)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* NSE - Equity Column */}
        <div className="col-12 col-md-6">
          <div
            className="terminal-card-custom p-3 h-100"
            style={{
              backgroundColor: 'var(--bg-panel)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              boxShadow: 'var(--shadow)',
              color: 'var(--text)',
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              minWidth: 0,
              wordWrap: 'break-word',
              backgroundClip: 'border-box'
            }}
          >
            <h5 className="fw-semibold mb-1 text-start" style={{ fontSize: `${portalFontSize + 3}px`, color: 'var(--text)', letterSpacing: '0.2px' }}>
              NSE - Equity
            </h5>

            <div className="table-responsive">
              <table className="table align-middle mb-0 text-start" style={{ fontSize: `${portalFontSize + 0.5}px`, color: 'var(--text)', lineHeight: '1.2' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                    <th className="text-start fw-semibold border-0" style={{ width: '60%', color: 'var(--text-muted)', ...cellStyle }}>Type</th>
                    <th className="text-end fw-semibold border-0" style={{ color: 'var(--text-muted)', ...cellStyle }}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>
                      {isPaper ? "Available Capital" : "Total Balance"}
                    </td>
                    <td className="text-end fw-semibold border-0" style={cellStyle}>
                      {formatCurrency(funds.collateral)}
                    </td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>Used Margin</td>
                    <td className="text-end fw-semibold border-0" style={cellStyle}>
                      {formatCurrency(0)}
                    </td>
                  </tr>
                  
                  {isPaper ? (
                    <tr style={{ borderBottom: '1px solid var(--border)' }}>
                      <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>Realized P&L</td>
                      <td className="text-end border-0" style={{ ...getPnlStyle(0), ...cellStyle }}>
                        {formatCurrency(0)}
                      </td>
                    </tr>
                  ) : (
                    <tr style={{ borderBottom: '1px solid var(--border)' }}>
                      <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>Realized P&L</td>
                      <td className="text-end fw-semibold border-0" style={cellStyle}>
                        {formatCurrency(0)}
                      </td>
                    </tr>
                  )}
                  
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>Available</td>
                    <td className="text-end fw-bold border-0" style={{ color: 'var(--green)', ...cellStyle }}>
                      {formatCurrency(funds.collateral)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(Funds);
