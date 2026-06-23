import React, { useState, useEffect, useRef } from 'react';

function TradingConsole({
  symbol,
  activeBroker,
  expiry,
  expiries,
  globalMTM,
  isMtmLocked,
  mtmTarget = '',
  mtmLoss = '',
  setIsMtmModalOpen,
  onCloseAllPositions,
  onCancelAllOrders,
  onKillSwitch,
  isKillSwitchActive = false,
  onSelectOption
}) {
  const mtmNum = Number(globalMTM ?? 0);
  const hasTarget = mtmTarget !== undefined && mtmTarget !== null && mtmTarget !== '';
  const hasLoss = mtmLoss !== undefined && mtmLoss !== null && mtmLoss !== '';

  return (
    <div className="panel" style={{ padding: '0px 12px 2px 12px', marginTop: '-6px' }}>
      <div
        className="chart-bottom-row d-flex flex-column flex-sm-row align-items-center justify-content-between text-center"
        style={{
          borderTop: 'none',
          padding: '2px 0',
          marginTop: '0',
          gap: '12px'
        }}
      >

        <div className="chart-bottom-center text-center my-1 my-sm-0 d-flex justify-content-center">
          <div
            className="fw-bold px-3 py-1"
            style={{
              fontSize: '17px',
              border: 'none',
              color: mtmNum > 0 ? 'var(--green)' : mtmNum < 0 ? 'var(--red)' : 'var(--text)',
              whiteSpace: 'nowrap'
            }}
          >
            <span>MTM : <span className="mtm-value" style={{ fontVariantNumeric: 'tabular-nums' }}>₹ {mtmNum.toFixed(2)}</span></span>
            <i
              className={`bi ${isMtmLocked ? 'bi-lock' : 'bi-unlock'} ms-2`}
              style={{
                color: isMtmLocked ? '#EF5350' : 'var(--text-muted)',
                fontSize: '19px',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                verticalAlign: 'middle'
              }}
              title={
                isMtmLocked
                  ? `MTM Lock Active${
                      hasTarget || hasLoss
                        ? ` (${hasTarget ? `Target: ₹${mtmTarget}` : ''}${
                            hasTarget && hasLoss ? ' | ' : ''
                          }${hasLoss ? `Loss: ₹${mtmLoss}` : ''})`
                        : ''
                    }`
                  : "Set MTM Target & Loss"
              }
              onClick={() => setIsMtmModalOpen(true)}
            ></i>
            {isMtmLocked && (hasTarget || hasLoss) && (
              <span
                style={{
                  fontSize: '12px',
                  color: 'var(--text, #94a3b8)',
                  marginLeft: '8px',
                  fontWeight: '600',
                  verticalAlign: 'middle'
                }}
              >
                ({hasTarget ? `T: ₹${mtmTarget}` : ''}
                {hasTarget && hasLoss ? ' | ' : ''}
                {hasLoss ? `SL: ₹${mtmLoss}` : ''})
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(TradingConsole);
