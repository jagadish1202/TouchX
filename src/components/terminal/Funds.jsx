import React from 'react';

function Funds({ funds = { cash: 0, collateral: 0, utilised: 0, available: 0 }, portalFontSize = 14 }) {
  const formatCurrency = (val) => {
    if (val === undefined || val === null || val === 0) return '-';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(val);
  };

  const paddingVal = portalFontSize <= 12 ? '3px' : portalFontSize >= 15 ? '6px' : '4px';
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
            <h5 className="fw-semibold mb-1 text-start" style={{ fontSize: `${portalFontSize + 3}px`, color: 'var(--text)', letterSpacing: '0.2px' }}>
              NSE - Derivatives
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
                    <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>Total Balance</td>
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
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>Realized P&L</td>
                    <td className="text-end fw-semibold border-0" style={cellStyle}>
                      {formatCurrency(0)}
                    </td>
                  </tr>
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
                    <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>Total Balance</td>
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
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="text-start border-0 text-muted" style={{ opacity: 0.85, ...cellStyle }}>Realized P&L</td>
                    <td className="text-end fw-semibold border-0" style={cellStyle}>
                      {formatCurrency(0)}
                    </td>
                  </tr>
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

