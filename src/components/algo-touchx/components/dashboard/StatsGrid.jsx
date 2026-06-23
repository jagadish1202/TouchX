import React from 'react';
import { IndianRupee, Layers, ChevronRight } from 'lucide-react';
import StatCard from './StatCard';

export default function StatsGrid({ totalBalance, pnlToday, activeStrategies, setCurrentPage }) {
  // Calculations for Capital Amount Subtext
  const capitalTrendColor = pnlToday > 0 ? 'var(--success)' : pnlToday < 0 ? 'var(--danger)' : 'var(--text-muted)';
  const capitalTrendArrow = pnlToday > 0 ? '▲ ' : pnlToday < 0 ? '▼ ' : '● ';
  const capitalTrendPercent = pnlToday !== 0 ? ((pnlToday / 100000) * 100).toFixed(2) : '0.00';
  const capitalSubtext = `${capitalTrendArrow} ${pnlToday > 0 ? '+' : ''}${capitalTrendPercent}% (₹${Math.abs(pnlToday).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) today`;

  // Net Profit details
  const profitColor = pnlToday >= 0 ? 'var(--success)' : 'var(--danger)';
  const netProfitValue = `${pnlToday >= 0 ? '+' : '-'}₹${Math.abs(pnlToday).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px', marginBottom: '32px' }} className="stats-grid">
      {/* Capital Amount Card */}
      <StatCard
        title="Capital Amount"
        value={`₹${totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        subtext={capitalSubtext}
        subtextColor={capitalTrendColor}
        icon={<IndianRupee size={16} />}
      />

      {/* Net Profit Card */}
      <StatCard
        title="Net Profit Today"
        value={netProfitValue}
        subtext="Real-time fluctuating P&L"
        subtextColor="var(--text-secondary)"
        icon={<IndianRupee size={16} />}
      />

      {/* Pipelines Card */}
      <StatCard
        title="Pipelines Running"
        value={`${activeStrategies} / 5`}
        actionText={<span style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>Manage Strategies <ChevronRight size={12} /></span>}
        onActionClick={() => setCurrentPage('strategies')}
        icon={<Layers size={16} />}
      />
    </div>
  );
}
