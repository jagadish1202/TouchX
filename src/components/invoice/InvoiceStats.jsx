import React from 'react';
import { FileText, CheckCircle2, TrendingUp, CreditCard } from 'lucide-react';

export default function InvoiceStats({ invoices = [] }) {
  // Format as Currency (INR style)
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount);
  };

  // Calculations
  const stats = React.useMemo(() => {
    const totalPayments = invoices.reduce((sum, inv) => sum + (Number(inv.total) || 0), 0);
    const count = invoices.length;
    const averageValue = count > 0 ? (totalPayments / count) : 0;
    const recentPayment = count > 0 ? invoices[0].total : 0;

    return {
      totalPayments,
      count,
      averageValue,
      recentPayment
    };
  }, [invoices]);

  const cardsData = [
    {
      title: 'Total Revenue Paid',
      value: formatCurrency(stats.totalPayments),
      subtext: 'Accumulated Payments',
      icon: <CheckCircle2 size={22} className="text-success" />,
      glowColor: 'rgba(12, 169, 117, 0.05)',
      borderColor: 'rgba(12, 169, 117, 0.2)'
    },
    {
      title: 'Paid Invoices',
      value: `${stats.count}`,
      subtext: 'Successful Billings',
      icon: <FileText size={22} className="text-teal" />,
      glowColor: 'rgba(0, 128, 128, 0.05)',
      borderColor: 'rgba(0, 128, 128, 0.2)'
    },
    {
      title: 'Average Order Value',
      value: formatCurrency(stats.averageValue),
      subtext: 'Per Paid Invoice',
      icon: <TrendingUp size={22} className="text-warning" />,
      glowColor: 'rgba(255, 138, 101, 0.05)',
      borderColor: 'rgba(255, 138, 101, 0.2)'
    },
    {
      title: 'Latest Payment',
      value: formatCurrency(stats.recentPayment),
      subtext: stats.count > 0 ? `Invoice ${invoices[0].invoiceNumber}` : 'No invoices',
      icon: <CreditCard size={22} className="text-info" />,
      glowColor: 'rgba(77, 182, 172, 0.05)',
      borderColor: 'rgba(77, 182, 172, 0.2)'
    }
  ];

  return (
    <div className="row g-3 mb-4">
      {cardsData.map((card, idx) => (
        <div className="col-12 col-sm-6 col-lg-3" key={idx}>
          <div 
            className="card-premium h-100 p-4 border"
            style={{ 
              boxShadow: `0 10px 30px ${card.glowColor}`,
              borderColor: card.borderColor,
              borderRadius: '16px',
              background: 'var(--bg-white)',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease'
            }}
          >
            <div className="d-flex justify-content-between align-items-start mb-3">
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
            
            <div className="d-flex align-items-center mt-2">
              <span className="text-secondary small fw-semibold">
                {card.subtext}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
