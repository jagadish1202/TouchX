import React, { useState, useEffect, useRef } from 'react';
import { DEFAULT_COL_WIDTHS, COL_MIN_WIDTHS } from './constants';

const LtpCell = ({ value, style, onClick, hoverBgColor, className }) => {
  const [flashClass, setFlashClass] = useState('');
  const [isHovered, setIsHovered] = useState(false);
  const prevValueRef = useRef(value);

  useEffect(() => {
    if (prevValueRef.current !== undefined && prevValueRef.current !== value) {
      console.log(`[LtpCell] price change detected: ${prevValueRef.current} -> ${value}`);
      if (value > prevValueRef.current) {
        setFlashClass('up');
      } else if (value < prevValueRef.current) {
        setFlashClass('down');
      }
      prevValueRef.current = value;

      const timer = setTimeout(() => {
        setFlashClass('');
      }, 500); // 500ms flash duration
      return () => clearTimeout(timer);
    } else {
      prevValueRef.current = value;
    }
  }, [value]);

  const getBgColor = () => {
    if (flashClass === 'up') return 'rgba(12, 169, 117, 0.3)'; // flash green on up
    if (flashClass === 'down') return 'rgba(239, 83, 80, 0.3)'; // flash red on down
    if (isHovered) return hoverBgColor;
    return style?.backgroundColor || 'transparent';
  };

  const getClassName = () => {
    let classes = className || '';
    if (flashClass === 'up') classes += ' flash-up';
    else if (flashClass === 'down') classes += ' flash-down';
    return classes;
  };

  return (
    <td
      className={getClassName()}
      style={{
        ...style,
        backgroundColor: getBgColor(),
        transition: 'background-color 0.2s ease-out'
      }}
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {value?.toFixed(2) || '0.00'}
      </span>
    </td>
  );
};

function OptionChainRow({
  row,
  index,
  atMoneyStrike,
  callColumnLayout,
  putColumnLayout,
  callColWidths,
  putColWidths,
  strikeColWidth,
  underlyingValue,
  symbol,
  selectedExpiry,
  onSelectOption
}) {
  const isAtm = row.strike === atMoneyStrike;
  const isCallItm = row.strike < atMoneyStrike;
  const isPutItm = row.strike > atMoneyStrike;

  // Premium metrics calculations
  const ceLtpVal = typeof row.ceLtp === 'number' ? row.ceLtp : 0;
  const peLtpVal = typeof row.peLtp === 'number' ? row.peLtp : 0;

  const ceIntrinsic = underlyingValue > 0 ? Math.max(0, underlyingValue - row.strike) : 0;
  const peIntrinsic = underlyingValue > 0 ? Math.max(0, row.strike - underlyingValue) : 0;

  const ceExtrinsic = ceLtpVal > 0 ? Math.max(0, ceLtpVal - ceIntrinsic) : 0;
  const peExtrinsic = peLtpVal > 0 ? Math.max(0, peLtpVal - peIntrinsic) : 0;

  const straddle = ceLtpVal + peLtpVal;
  const combinedPremium = ceExtrinsic + peExtrinsic;

  const getCallClass = () => {
    if (isAtm) return 'bg-atm';
    if (isCallItm) return 'bg-call-itm';
    return '';
  };

  const getPutClass = () => {
    if (isAtm) return 'bg-atm';
    if (isPutItm) return 'bg-put-itm';
    return '';
  };

  const getStrikeClass = () => {
    if (isAtm) return 'bg-strike-atm';
    return '';
  };

  // Helper to format large numbers in lakhs
  const formatOiLakhs = (val) => {
    if (!val || val === 0) return '0';
    return (val / 100000).toFixed(1);
  };

  // Helper for OI change color
  const getOiChgColor = (val) => {
    if (val > 0) return 'var(--green)';
    if (val < 0) return 'var(--red)';
    return 'var(--text-muted)';
  };

  // Helper for percentage color
  const getPctColor = (val) => {
    if (val > 0) return 'var(--green)';
    if (val < 0) return 'var(--red)';
    return 'var(--text-muted)';
  };

  // Format percentage
  const formatPct = (val) => {
    if (val === undefined || val === null || isNaN(val)) return '0.00 %';
    return `${val >= 0 ? '' : ''}${val.toFixed(2)} %`;
  };

  // Format change value
  const formatChg = (val) => {
    if (val === undefined || val === null || isNaN(val)) return '0.00';
    return Number(val).toFixed(2);
  };

  const formatNum = (val, decimals = 2) => {
    if (val === undefined || val === null || isNaN(val)) return '0.' + '0'.repeat(decimals);
    return Number(val).toFixed(decimals);
  };

  // Format IV with change
  const formatIv = (iv, ivChg) => {
    const ivStr = (iv !== undefined && iv !== null && !isNaN(iv)) ? iv.toFixed(2) : '0.00';
    const ivChgStr = (ivChg !== undefined && ivChg !== null && !isNaN(ivChg)) ? ivChg.toFixed(2) : '0.00';
    return `${ivStr} ( ${ivChgStr} )`;
  };

  const cellStyle = { padding: '10px 6px', whiteSpace: 'nowrap', fontSize: '11.5px' };

  // Helper to format numbers with Indian numbering style commas
  const formatIndianNumber = (val) => {
    if (val === undefined || val === null || isNaN(val)) return '0';
    return Math.round(val).toLocaleString('en-IN');
  };

  // Helper for OI Interpretation badge
  const getOiIntBadge = (val) => {
    if (val === 'L.B') {
      return (
        <span style={{
          backgroundColor: 'rgba(12, 169, 117, 0.12)',
          color: 'var(--green)',
          padding: '2px 6px',
          borderRadius: '3px',
          fontWeight: '700',
          fontSize: '10.5px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '2px',
          width: '45px',
          justifyContent: 'center'
        }}>
          ↑ L.B
        </span>
      );
    }
    if (val === 'S.C') {
      return (
        <span style={{
          backgroundColor: 'rgba(3, 169, 244, 0.12)',
          color: '#03a9f4',
          padding: '2px 6px',
          borderRadius: '3px',
          fontWeight: '700',
          fontSize: '10.5px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '2px',
          width: '45px',
          justifyContent: 'center'
        }}>
          ↑ S.C
        </span>
      );
    }
    if (val === 'S.B') {
      return (
        <span style={{
          backgroundColor: 'rgba(239, 83, 80, 0.12)',
          color: 'var(--red)',
          padding: '2px 6px',
          borderRadius: '3px',
          fontWeight: '700',
          fontSize: '10.5px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '2px',
          width: '45px',
          justifyContent: 'center'
        }}>
          ↓ S.B
        </span>
      );
    }
    if (val === 'L.U') {
      return (
        <span style={{
          backgroundColor: 'rgba(156, 39, 176, 0.12)',
          color: '#9c27b0',
          padding: '2px 6px',
          borderRadius: '3px',
          fontWeight: '700',
          fontSize: '10.5px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '2px',
          width: '45px',
          justifyContent: 'center'
        }}>
          ↓ L.U
        </span>
      );
    }
    return <span style={{ color: 'var(--text-muted)' }}>-</span>;
  };
  const actionCellStyle = { ...cellStyle, padding: '2px 3px' };

  const buyBtnStyle = {
    backgroundColor: 'var(--green)',
    color: '#fff',
    border: 'none',
    borderRadius: '3px',
    padding: '2px 6px',
    fontSize: '10px',
    fontWeight: '700',
    cursor: 'pointer',
    lineHeight: '1.4',
    letterSpacing: '0.3px'
  };

  const sellBtnStyle = {
    ...buyBtnStyle,
    backgroundColor: 'var(--red)'
  };

  // Resizable column style calculations
  const getCallColStyle = (colId) => {
    const minW = COL_MIN_WIDTHS[colId] || 50;
    const w = Math.max(minW, callColWidths[colId] !== undefined ? callColWidths[colId] : (DEFAULT_COL_WIDTHS[colId] || 80));
    return {
      width: `${w}px`,
      minWidth: `${w}px`,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    };
  };

  const getPutColStyle = (colId) => {
    const minW = COL_MIN_WIDTHS[colId] || 50;
    const w = Math.max(minW, putColWidths[colId] !== undefined ? putColWidths[colId] : (DEFAULT_COL_WIDTHS[colId] || 80));
    return {
      width: `${w}px`,
      minWidth: `${w}px`,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    };
  };

  const getStrikeColStyle = () => {
    const minW = COL_MIN_WIDTHS.strike || 60;
    const w = Math.max(minW, strikeColWidth);
    return {
      width: `${w}px`,
      minWidth: `${w}px`,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    };
  };

  const getCallStyleForCell = (colId) => ({
    ...cellStyle,
    ...getCallColStyle(colId)
  });

  const getPutStyleForCell = (colId) => ({
    ...cellStyle,
    ...getPutColStyle(colId)
  });

  const getCallActionStyle = (colId) => ({
    ...actionCellStyle,
    ...getCallColStyle(colId)
  });

  const getPutActionStyle = (colId) => ({
    ...actionCellStyle,
    ...getPutColStyle(colId)
  });

  const renderCallCell = (colId) => {
    switch (colId) {
      case 'oiInt':
        return (
          <td className={getCallClass()} style={getCallStyleForCell(colId)}>
            {getOiIntBadge(row.ceOiInt)}
          </td>
        );
      case 'oiPct':
        return (
          <td className={getCallClass()} style={{ ...getCallStyleForCell(colId), color: getPctColor(row.ceOiPct), fontWeight: '600' }}>
            {formatPct(row.ceOiPct)}
          </td>
        );
      case 'oi':
        return (
          <td className={getCallClass()} style={{
            ...getCallStyleForCell(colId),
            color: row.ceOiChg > 0 ? 'var(--green)' : 'var(--red)',
            fontWeight: row.ceOiChg > 0 ? '600' : 'normal'
          }}>
            {formatIndianNumber(row.ceOi)}
          </td>
        );
      case 'oiChg':
        return (
          <td className={getCallClass()} style={{ ...getCallStyleForCell(colId), color: getOiChgColor(row.ceOiChg), fontWeight: '600' }}>
            {formatIndianNumber(row.ceOiChg)}
          </td>
        );
      case 'delta':
        return (
          <td className={getCallClass()} style={{ ...getCallStyleForCell(colId), color: 'var(--text)' }}>{formatNum(row.ceDelta, 2)}</td>
        );
      case 'theta':
        return (
          <td className={getCallClass()} style={{ ...getCallStyleForCell(colId), color: 'var(--text-muted)' }}>{formatNum(row.ceTheta, 2)}</td>
        );
      case 'gamma':
        return (
          <td className={getCallClass()} style={{ ...getCallStyleForCell(colId), color: 'var(--text-muted)' }}>{formatNum(row.ceGamma, 6)}</td>
        );
      case 'vega':
        return (
          <td className={getCallClass()} style={{ ...getCallStyleForCell(colId), color: 'var(--text-muted)' }}>{formatNum(row.ceVega, 2)}</td>
        );
      case 'straddle':
        return (
          <td className={getCallClass()} style={{ ...getCallStyleForCell(colId), color: 'var(--text)', fontWeight: '600' }}>
            {formatNum(straddle, 2)}
          </td>
        );
      case 'combinedPremium':
        return (
          <td className={getCallClass()} style={{ ...getCallStyleForCell(colId), color: 'var(--text)', fontWeight: '600' }}>
            {formatNum(combinedPremium, 2)}
          </td>
        );
      case 'premium':
        return (
          <td className={getCallClass()} style={{ ...getCallStyleForCell(colId), color: 'var(--text-muted)' }}>
            {formatNum(ceExtrinsic, 2)}
          </td>
        );
      case 'intrinsic':
        return (
          <td className={getCallClass()} style={{ ...getCallStyleForCell(colId), color: 'var(--text-muted)' }}>
            {formatNum(ceIntrinsic, 2)}
          </td>
        );
      case 'iv':
        return (
          <td className={getCallClass()} style={{ ...getCallStyleForCell(colId), color: 'var(--text-muted)', fontSize: '11px' }}>
            {formatIv(row.ceIv, row.ceIvChg)}
          </td>
        );
      case 'ltpPct':
        return (
          <td className={getCallClass()} style={{ ...getCallStyleForCell(colId), color: getPctColor(row.ceLtpPct), fontWeight: '600' }}>
            {formatPct(row.ceLtpPct)}
          </td>
        );
      case 'ltpChg':
        return (
          <td className={getCallClass()} style={{ ...getCallStyleForCell(colId), color: getOiChgColor(row.ceLtpChg), fontWeight: '600' }}>
            {formatChg(row.ceLtpChg)}
          </td>
        );
      case 'ltp':
        return (
          <LtpCell
            className={`fw-semibold ${getCallClass()}`}
            style={getCallStyleForCell(colId)}
            value={row.ceLtp}
            hoverBgColor="rgba(12, 169, 117, 0.15)"
            onClick={() => {
              if (onSelectOption) {
                const cleanSym = (symbol || '').replace(/\s+/g, '').replace(/-/g, '');
                const ceId = row.ceSecurityId || `999${cleanSym}${row.strike}1`;
                onSelectOption(symbol, row.strike, 'CE', selectedExpiry, ceId);
              }
            }}
          />
        );
      case 'action':
        return (
          <td className={getCallClass()} style={getCallActionStyle(colId)}>
            <div style={{ display: 'flex', gap: '2px', justifyContent: 'center' }}>
              <button
                style={buyBtnStyle}
                title="Buy CE"
                onClick={() => {
                  if (onSelectOption) {
                    const cleanSym = (symbol || '').replace(/\s+/g, '').replace(/-/g, '');
                    const ceId = row.ceSecurityId || `999${cleanSym}${row.strike}1`;
                    onSelectOption(symbol, row.strike, 'CE', selectedExpiry, ceId, 'BUY');
                  }
                }}
              >B</button>
              <button
                style={sellBtnStyle}
                title="Sell CE"
                onClick={() => {
                  if (onSelectOption) {
                    const cleanSym = (symbol || '').replace(/\s+/g, '').replace(/-/g, '');
                    const ceId = row.ceSecurityId || `999${cleanSym}${row.strike}1`;
                    onSelectOption(symbol, row.strike, 'CE', selectedExpiry, ceId, 'SELL');
                  }
                }}
              >S</button>
            </div>
          </td>
        );
      default:
        return <td className={getCallClass()} style={getCallStyleForCell(colId)}>-</td>;
    }
  };

  const renderPutCell = (colId) => {
    switch (colId) {
      case 'oiInt':
        return (
          <td className={getPutClass()} style={getPutStyleForCell(colId)}>
            {getOiIntBadge(row.peOiInt)}
          </td>
        );
      case 'oiPct':
        return (
          <td className={getPutClass()} style={{ ...getPutStyleForCell(colId), color: getPctColor(row.peOiPct), fontWeight: '600' }}>
            {formatPct(row.peOiPct)}
          </td>
        );
      case 'oi':
        return (
          <td className={getPutClass()} style={{
            ...getPutStyleForCell(colId),
            color: row.peOiChg > 0 ? 'var(--green)' : 'var(--red)',
            fontWeight: row.peOiChg > 0 ? '600' : 'normal'
          }}>
            {formatIndianNumber(row.peOi)}
          </td>
        );
      case 'oiChg':
        return (
          <td className={getPutClass()} style={{ ...getPutStyleForCell(colId), color: getOiChgColor(row.peOiChg), fontWeight: '600' }}>
            {formatIndianNumber(row.peOiChg)}
          </td>
        );
      case 'delta':
        return (
          <td className={getPutClass()} style={{ ...getPutStyleForCell(colId), color: 'var(--text)' }}>{formatNum(row.peDelta, 2)}</td>
        );
      case 'theta':
        return (
          <td className={getPutClass()} style={{ ...getPutStyleForCell(colId), color: 'var(--text-muted)' }}>{formatNum(row.peTheta, 2)}</td>
        );
      case 'gamma':
        return (
          <td className={getPutClass()} style={{ ...getPutStyleForCell(colId), color: 'var(--text-muted)' }}>{formatNum(row.peGamma, 6)}</td>
        );
      case 'vega':
        return (
          <td className={getPutClass()} style={{ ...getPutStyleForCell(colId), color: 'var(--text-muted)' }}>{formatNum(row.peVega, 2)}</td>
        );
      case 'straddle':
        return (
          <td className={getPutClass()} style={{ ...getPutStyleForCell(colId), color: 'var(--text)', fontWeight: '600' }}>
            {formatNum(straddle, 2)}
          </td>
        );
      case 'combinedPremium':
        return (
          <td className={getPutClass()} style={{ ...getPutStyleForCell(colId), color: 'var(--text)', fontWeight: '600' }}>
            {formatNum(combinedPremium, 2)}
          </td>
        );
      case 'premium':
        return (
          <td className={getPutClass()} style={{ ...getPutStyleForCell(colId), color: 'var(--text-muted)' }}>
            {formatNum(peExtrinsic, 2)}
          </td>
        );
      case 'intrinsic':
        return (
          <td className={getPutClass()} style={{ ...getPutStyleForCell(colId), color: 'var(--text-muted)' }}>
            {formatNum(peIntrinsic, 2)}
          </td>
        );
      case 'iv':
        return (
          <td className={getPutClass()} style={{ ...getPutStyleForCell(colId), color: 'var(--text-muted)', fontSize: '11px' }}>
            {formatIv(row.peIv, row.peIvChg)}
          </td>
        );
      case 'ltpPct':
        return (
          <td className={getPutClass()} style={{ ...getPutStyleForCell(colId), color: getPctColor(row.peLtpPct), fontWeight: '600' }}>
            {formatPct(row.peLtpPct)}
          </td>
        );
      case 'ltpChg':
        return (
          <td className={getPutClass()} style={{ ...getPutStyleForCell(colId), color: getOiChgColor(row.peLtpChg), fontWeight: '600' }}>
            {formatChg(row.peLtpChg)}
          </td>
        );
      case 'ltp':
        return (
          <LtpCell
            className={`fw-semibold ${getPutClass()}`}
            style={getPutStyleForCell(colId)}
            value={row.peLtp}
            hoverBgColor="rgba(239, 83, 80, 0.15)"
            onClick={() => {
              if (onSelectOption) {
                const cleanSym = (symbol || '').replace(/\s+/g, '').replace(/-/g, '');
                const peId = row.peSecurityId || `999${cleanSym}${row.strike}2`;
                onSelectOption(symbol, row.strike, 'PE', selectedExpiry, peId);
              }
            }}
          />
        );
      case 'action':
        return (
          <td className={getPutClass()} style={getPutActionStyle(colId)}>
            <div style={{ display: 'flex', gap: '2px', justifyContent: 'center' }}>
              <button
                style={buyBtnStyle}
                title="Buy PE"
                onClick={() => {
                  if (onSelectOption) {
                    const cleanSym = (symbol || '').replace(/\s+/g, '').replace(/-/g, '');
                    const peId = row.peSecurityId || `999${cleanSym}${row.strike}2`;
                    onSelectOption(symbol, row.strike, 'PE', selectedExpiry, peId, 'BUY');
                  }
                }}
              >B</button>
              <button
                style={sellBtnStyle}
                title="Sell PE"
                onClick={() => {
                  if (onSelectOption) {
                    const cleanSym = (symbol || '').replace(/\s+/g, '').replace(/-/g, '');
                    const peId = row.peSecurityId || `999${cleanSym}${row.strike}2`;
                    onSelectOption(symbol, row.strike, 'PE', selectedExpiry, peId, 'SELL');
                  }
                }}
              >S</button>
            </div>
          </td>
        );
      default:
        return <td className={getPutClass()} style={getPutStyleForCell(colId)}>-</td>;
    }
  };

  return (
    <tr
      style={{
        borderColor: 'var(--border)'
      }}
    >
      {/* ===== CALLS (CE) side ===== */}
      {callColumnLayout.map((colId, idx) => (
        <React.Fragment key={`call-cell-${colId}-${idx}`}>
          {renderCallCell(colId)}
        </React.Fragment>
      ))}

      {/* ===== STRIKE column ===== */}
      <td className={`fw-bold ${getStrikeClass()}`}
        style={{
          ...getStrikeColStyle(),
          ...cellStyle,
          color: 'var(--text)',
          fontWeight: '700',
          fontSize: '12px'
        }}
      >
        <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {row.strike}
        </span>
      </td>

      {/* ===== PUTS (PE) side ===== */}
      {putColumnLayout.map((colId, idx) => (
        <React.Fragment key={`put-cell-${colId}-${idx}`}>
          {renderPutCell(colId)}
        </React.Fragment>
      ))}
    </tr>
  );
}

export default React.memo(OptionChainRow);
