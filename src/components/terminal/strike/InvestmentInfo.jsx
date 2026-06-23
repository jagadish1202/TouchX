import React from 'react';

export default function InvestmentInfo({ investmentAmount }) {
  return (
    <div className="strike-box" style={{ padding: '23px 0 0px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', width: '95px', flexShrink: 0, margin: 0, boxSizing: 'border-box' }}>
      <div style={{ textAlign: 'center', fontSize: '12px', fontWeight: '400', color: 'var(--text)', lineHeight: 1.2 }}>
        Amt Inv.
      </div>
      <div style={{ textAlign: 'center', fontSize: investmentAmount >= 100000 ? '10.5px' : '13px', fontWeight: '700', color: 'var(--text)', lineHeight: 1.2 }}>
        {investmentAmount > 0 ? `₹${investmentAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '-'}
      </div>
    </div>
  );
}
