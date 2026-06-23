import React from 'react';
import { Activity, CheckCircle, AlertOctagon, RefreshCw } from 'lucide-react';

export default function AutoTradeStats({ trades = [] }) {
  const stats = React.useMemo(() => {
    const total = trades.length;
    const completed = trades.filter(t => t.status?.toUpperCase() === 'COMPLETE').length;
    const failed = trades.filter(t => t.status?.toUpperCase() === 'FAILED').length;
    const pending = total - completed - failed;

    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      completed,
      failed,
      pending,
      completionRate
    };
  }, [trades]);

  const cardsData = [
    {
      title: 'Total Auto Trades',
      value: `${stats.total}`,
      subtext: 'Auto Strategy Orders',
      icon: <Activity size={22} className="text-primary" />,
      glowColor: 'rgba(0, 150, 136, 0.05)',
      borderColor: 'rgba(0, 150, 136, 0.2)'
    },
    {
      title: 'Successful Orders',
      value: `${stats.completed}`,
      subtext: `${stats.completionRate}% Completion Rate`,
      icon: <CheckCircle size={22} className="text-success" />,
      glowColor: 'rgba(76, 175, 80, 0.05)',
      borderColor: 'rgba(76, 175, 80, 0.2)'
    },
    {
      title: 'Failed Attempts',
      value: `${stats.failed}`,
      subtext: 'Execution Failures',
      icon: <AlertOctagon size={22} className="text-danger" />,
      glowColor: 'rgba(244, 67, 54, 0.05)',
      borderColor: 'rgba(244, 67, 54, 0.2)'
    },
    {
      title: 'Pending / Active',
      value: `${stats.pending}`,
      subtext: 'Unfilled Orders',
      icon: <RefreshCw size={22} className="text-warning" />,
      glowColor: 'rgba(255, 152, 0, 0.05)',
      borderColor: 'rgba(255, 152, 0, 0.2)'
    }
  ];

  return (
    <div className="row g-3 mb-4">
      {cardsData.map((card, idx) => (
        <div className="col-12 col-sm-6 col-lg-3" key={idx}>
          <div 
            className="h-100 p-4 border"
            style={{ 
              boxShadow: `0 10px 30px ${card.glowColor}`,
              borderColor: card.borderColor,
              borderRadius: '16px',
              backgroundColor: 'var(--bg-white)',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease'
            }}
          >
            <div className="d-flex justify-content-between align-items-start">
              <div>
                <p className="text-muted small fw-semibold text-uppercase mb-1" style={{ letterSpacing: '0.05em' }}>
                  {card.title}
                </p>
                <h3 className="fw-bold text-dark mb-1" style={{ fontSize: '1.6rem', letterSpacing: '-0.02em' }}>
                  {card.value}
                </h3>
              </div>
              <div 
                className="p-2 rounded-3 d-flex align-items-center justify-content-center"
                style={{ 
                  backgroundColor: card.glowColor.replace('0.05', '0.12'),
                  borderRadius: '10px',
                  width: '42px',
                  height: '42px'
                }}
              >
                {card.icon}
              </div>
            </div>
            
            <div className="d-flex align-items-center mt-3">
              <span className="text-muted small">{card.subtext}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
