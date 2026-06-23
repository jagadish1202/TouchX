import React, { useState } from 'react';
import { ArrowUpRight, ArrowDownLeft } from 'lucide-react';

export default function WalletCard({ balance, onDeposit, onWithdraw }) {
  const [amountInput, setAmountInput] = useState('');
  const [showDeposit, setShowDeposit] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const val = parseFloat(amountInput);
    if (isNaN(val) || val <= 0) {
      alert('Please enter a valid positive amount.');
      return;
    }

    if (showDeposit) {
      onDeposit(val);
      setShowDeposit(false);
    } else if (showWithdraw) {
      if (val > balance) {
        alert('Insufficient funds available in wallet.');
        return;
      }
      onWithdraw(val);
      setShowWithdraw(false);
    }
    setAmountInput('');
  };

  const handleCancel = () => {
    setShowDeposit(false);
    setShowWithdraw(false);
    setAmountInput('');
  };

  return (
    <div className="glass-panel" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '20px', justifyContent: 'center' }}>
      <div>
        <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Available Fund</span>
        <h3 style={{ fontSize: '2.5rem', fontWeight: 800, margin: '8px 0 0 0', color: 'var(--text-primary)' }}>
          ₹{balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </h3>
      </div>

      <div style={{ display: 'flex', gap: '12px' }}>
        <button 
          onClick={() => { setShowDeposit(true); setShowWithdraw(false); }} 
          className="btn btn-primary" 
          style={{ padding: '10px 16px', fontSize: '0.85rem' }}
        >
          <ArrowUpRight size={16} /> Deposit
        </button>
        <button 
          onClick={() => { setShowWithdraw(true); setShowDeposit(false); }} 
          className="btn btn-secondary" 
          style={{ padding: '10px 16px', fontSize: '0.85rem' }}
        >
          <ArrowDownLeft size={16} /> Withdraw
        </button>
      </div>

      {/* Deposit/Withdraw inputs */}
      {(showDeposit || showWithdraw) && (
        <form onSubmit={handleSubmit} style={{
          backgroundColor: 'rgba(255, 255, 255, 0.02)',
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid var(--border-color)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }} className="animate-fade-in">
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>
            {showDeposit ? 'Deposit Simulated Cash' : 'Withdraw Simulated Cash'}
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="number"
              placeholder="Enter amount (e.g. 500)"
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="input-field"
              style={{ padding: '8px 12px', fontSize: '0.85rem' }}
            />
            <button type="submit" className="btn btn-primary btn-sm">Confirm</button>
            <button type="button" onClick={handleCancel} className="btn btn-secondary btn-sm">Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}
