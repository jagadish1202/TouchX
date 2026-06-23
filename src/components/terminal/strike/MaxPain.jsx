import React from 'react';

export default function MaxPain({ optionChain = null, expiry = '' }) {
  // Check if selected expiry is today's date in IST
  const isExpiryToday = React.useMemo(() => {
    if (!expiry) return false;
    try {
      const now = new Date();
      const options = { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' };
      const formatter = new Intl.DateTimeFormat('en-US', options);
      const partsMap = {};
      formatter.formatToParts(now).forEach(p => { partsMap[p.type] = p.value; });

      const todayIST = `${partsMap.year}-${partsMap.month}-${partsMap.day}`;

      const cleanExpiry = expiry.trim().toUpperCase();
      let expiryFormatted = '';

      if (cleanExpiry.match(/^\d{4}-\d{2}-\d{2}$/)) {
        expiryFormatted = cleanExpiry;
      } else {
        const parts = cleanExpiry.split('-');
        if (parts.length === 3) {
          let expDay = parts[0].padStart(2, '0');
          let expMonthStr = parts[1];
          let expYear = parts[2];
          if (expYear.length === 2) {
            expYear = '20' + expYear;
          }
          const monthMap = {
            'JAN': '01', 'FEB': '02', 'MAR': '03', 'APR': '04',
            'MAY': '05', 'JUN': '06', 'JUL': '07', 'AUG': '08',
            'SEP': '09', 'OCT': '10', 'NOV': '11', 'DEC': '12'
          };
          const expMonth = monthMap[expMonthStr] || '01';
          expiryFormatted = `${expYear}-${expMonth}-${expDay}`;
        }
      }
      return todayIST === expiryFormatted;
    } catch (e) {
      console.warn('Error comparing expiry dates:', e);
      return false;
    }
  }, [expiry]);

  // Max Pain calculation: strike price minimizing total option buyer pain
  const maxPain = React.useMemo(() => {
    if (!optionChain || !optionChain.oc || optionChain.oc.length === 0) return null;
    const oc = optionChain.oc;

    // Get unique strike prices
    const strikes = oc.map(item => item.strike_price).filter(s => typeof s === 'number' && !isNaN(s));
    if (strikes.length === 0) return null;

    let minPain = Infinity;
    let maxPainStrike = null;

    strikes.forEach(expiryStrike => {
      let totalPain = 0;
      oc.forEach(item => {
        const strike = item.strike_price;
        const ceOi = item.ce?.oi || 0;
        const peOi = item.pe?.oi || 0;

        if (expiryStrike > strike) {
          totalPain += ceOi * (expiryStrike - strike);
        }
        if (expiryStrike < strike) {
          totalPain += peOi * (strike - expiryStrike);
        }
      });

      if (totalPain < minPain) {
        minPain = totalPain;
        maxPainStrike = expiryStrike;
      }
    });

    return maxPainStrike;
  }, [optionChain]);

  if (!isExpiryToday || maxPain === null) return null;

  return (
    <div style={{
      width: 'calc(100% - 20px)',
      padding: '4px 6px 0px 6px',
      marginTop: '6px',
      fontSize: '10.5px',
      fontWeight: '600',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      border: 'none',
      borderColor: 'none',
      color: 'var(--text)'
    }}>
      <span style={{ color: 'var(--text)', fontSize: '11.5px', textTransform: 'uppercase', letterSpacing: '0.3px', textAlign: 'center' }}>Max Pain : {maxPain.toLocaleString()} </span>
      {/* <span style={{ color: 'var(--text)', fontSize: '13px'}}>{maxPain.toLocaleString()}</span> */}
    </div>
  );
}
