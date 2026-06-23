import React, { useState, useEffect } from 'react';
import MtmModal from './MtmModal';

export default function MTMWidget({
  pnl = 0.00,
  realizedPnL = 0.00,
  positions = [],
  onCloseAllPositions,
  triggerToast,
  theme = 'dark',
  variant = 'default'
}) {
  const [isMtmModalOpen, setIsMtmModalOpen] = useState(false);
  const [mtmTarget, setMtmTarget] = useState(() => sessionStorage.getItem('touchx_mtm_target') || '');
  const [mtmLoss, setMtmLoss] = useState(() => sessionStorage.getItem('touchx_mtm_loss') || '');
  const [closeAllPositions, setCloseAllPositions] = useState(() => sessionStorage.getItem('touchx_mtm_close_all') === 'true');
  const [soundAlert, setSoundAlert] = useState(() => {
    const val = sessionStorage.getItem('touchx_mtm_sound_alert');
    return val === null ? true : val === 'true';
  });
  const [popupAlert, setPopupAlert] = useState(() => {
    const val = sessionStorage.getItem('touchx_mtm_popup_alert');
    return val === null ? false : val === 'true';
  });
  const [isMtmLocked, setIsMtmLocked] = useState(() => sessionStorage.getItem('touchx_mtm_locked') === 'true');

  const playBeepSound = () => {
    try {
      const audio = new Audio('/mtm_alert.mp3');
      audio.volume = 0.5;
      audio.play().catch(() => {});
    } catch (e) {
      // Ignore — sound file may not exist
    }
  };

  // Monitor pnl against target and loss thresholds
  useEffect(() => {
    if (!isMtmLocked) return;

    const hasActivePositions = positions && positions.some(pos => pos.qty && Number(pos.qty) !== 0);
    if (!hasActivePositions) return;

    const currentMtm = Number(pnl || 0);

    // 1. Profit Target Breach Check
    if (mtmTarget !== '' && mtmTarget !== null && !isNaN(Number(mtmTarget))) {
      const targetVal = Number(mtmTarget);
      if (currentMtm >= targetVal) {
        setIsMtmLocked(false);
        sessionStorage.setItem('touchx_mtm_locked', 'false');

        const message = `MTM Target of ₹${targetVal.toFixed(2)} reached! Current MTM: ₹${currentMtm.toFixed(2)}`;

        if (soundAlert) {
          playBeepSound();
        }

        if (triggerToast) {
          triggerToast(message, 'success');
        }

        if (popupAlert) {
          setTimeout(() => alert(message), 100);
        }

        if (closeAllPositions && onCloseAllPositions) {
          onCloseAllPositions(true);
        }
        return;
      }
    }

    // 2. Loss Limit Breach Check
    if (mtmLoss !== '' && mtmLoss !== null && !isNaN(Number(mtmLoss))) {
      const inputLoss = Number(mtmLoss);
      const lossThreshold = inputLoss > 0 ? -inputLoss : inputLoss;

      if (currentMtm <= lossThreshold) {
        setIsMtmLocked(false);
        sessionStorage.setItem('touchx_mtm_locked', 'false');

        const message = `MTM Loss Limit of ₹${Math.abs(lossThreshold).toFixed(2)} breached! Current MTM: ₹${currentMtm.toFixed(2)}`;

        if (soundAlert) {
          playBeepSound();
        }

        if (triggerToast) {
          triggerToast(message, 'danger');
        }

        if (popupAlert) {
          setTimeout(() => alert(message), 100);
        }

        if (closeAllPositions && onCloseAllPositions) {
          onCloseAllPositions(true);
        }
        return;
      }
    }
  }, [pnl, isMtmLocked, mtmTarget, mtmLoss, closeAllPositions, soundAlert, popupAlert, onCloseAllPositions, triggerToast, positions]);

  const handleSaveMtmLimits = (targetInput, lossInput, closeAllInput, soundAlertInput, popupAlertInput) => {
    setMtmTarget(targetInput);
    setMtmLoss(lossInput);
    setCloseAllPositions(closeAllInput);
    setSoundAlert(soundAlertInput);
    setPopupAlert(popupAlertInput);

    const hasValues = targetInput !== '' || lossInput !== '';
    setIsMtmLocked(hasValues);

    sessionStorage.setItem('touchx_mtm_target', targetInput);
    sessionStorage.setItem('touchx_mtm_loss', lossInput);
    sessionStorage.setItem('touchx_mtm_close_all', String(closeAllInput));
    sessionStorage.setItem('touchx_mtm_sound_alert', String(soundAlertInput));
    sessionStorage.setItem('touchx_mtm_popup_alert', String(popupAlertInput));
    sessionStorage.setItem('touchx_mtm_locked', String(hasValues));

    if (triggerToast) {
      if (hasValues) {
        triggerToast(`MTM limits active. Target: ₹${targetInput || 'N/A'}, Loss Limit: ₹${lossInput || 'N/A'}.`, 'info');
      } else {
        triggerToast('MTM limits cleared.', 'info');
      }
    }
    setIsMtmModalOpen(false);
  };

  const handleClearMtmLimits = () => {
    setMtmTarget('');
    setMtmLoss('');
    setCloseAllPositions(false);
    setSoundAlert(true);
    setPopupAlert(false);
    setIsMtmLocked(false);

    sessionStorage.removeItem('touchx_mtm_target');
    sessionStorage.removeItem('touchx_mtm_loss');
    sessionStorage.removeItem('touchx_mtm_close_all');
    sessionStorage.removeItem('touchx_mtm_sound_alert');
    sessionStorage.removeItem('touchx_mtm_popup_alert');
    sessionStorage.setItem('touchx_mtm_locked', 'false');

    if (triggerToast) {
      triggerToast('MTM limits cleared.', 'info');
    }
    setIsMtmModalOpen(false);
  };

  const pnlColor = pnl > 0 ? 'var(--green)' : pnl < 0 ? 'var(--red)' : 'var(--text)';
  const isCompact = variant === 'compact';

  return (
    <>
      <div
        className="d-flex align-items-center justify-content-center"
        style={{
          backgroundColor: isCompact ? 'transparent' : 'var(--bg-soft)',
          borderRadius: '6px',
          border: 'none',
          minWidth: isCompact ? 'auto' : '220px',
          padding: isCompact ? '0' : '8px 16px'
        }}
      >
        <span
          className="fw-bold"
          style={{
            fontSize: isCompact ? '1.15rem' : '1.65rem',
            color: 'var(--text)',
            fontFamily: "'Space Grotesk', sans-serif",
            letterSpacing: '-0.02em',
            whiteSpace: 'nowrap'
          }}
        >
          MTM : <span style={{ color: pnlColor, transition: 'color 0.3s ease' }}>₹ {pnl.toFixed(2)}</span>
        </span>
        <i
          className={`fa-solid ${isMtmLocked ? 'fa-lock' : 'fa-unlock'} ms-2`}
          style={{
            color: isMtmLocked ? '#EF5350' : 'var(--text-muted)',
            fontSize: isCompact ? '14px' : '17px',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
          title={isMtmLocked ? "MTM Lock Active (Target & Loss limits configured)" : "Set MTM Target & Loss"}
          onClick={() => setIsMtmModalOpen(true)}
        ></i>
      </div>

      <MtmModal
        isOpen={isMtmModalOpen}
        onClose={() => setIsMtmModalOpen(false)}
        theme={theme}
        mtmTarget={mtmTarget}
        mtmLoss={mtmLoss}
        closeAllPositions={closeAllPositions}
        soundAlert={soundAlert}
        popupAlert={popupAlert}
        onSave={handleSaveMtmLimits}
        onClear={handleClearMtmLimits}
      />
    </>
  );
}
