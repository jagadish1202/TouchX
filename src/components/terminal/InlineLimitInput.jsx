import React, {
  useState,
  useEffect,
  useRef
} from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../utils/api';

function InlineLimitInput({
  value: initialValue,
  startValue,
  onSave,
  onClear,
  portalFontSize,
  disabled = false,
  showRrAssistant = false,
  position = null,
  isPaper = false,
  onRefresh = null
}) {
  const [val, setVal] = useState('');
  const originalValRef = useRef('');
  const [errorMessage, setErrorMessage] = useState('');
  const timeoutRef = useRef(null);
  const wrapperRef = useRef(null);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const [isFocused, setIsFocused] = useState(false);

  // Inline R:R Assistant State
  const [showRrHelper, setShowRrHelper] = useState(false);
  const rrHideTimerRef = useRef(null);

  const startRrHideTimer = (delay = 5000) => {
    if (rrHideTimerRef.current) {
      clearTimeout(rrHideTimerRef.current);
    }
    rrHideTimerRef.current = setTimeout(() => {
      setShowRrHelper(false);
    }, delay);
  };

  const showErrorToast = (msg) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setErrorMessage(msg);
    timeoutRef.current = setTimeout(() => {
      setErrorMessage('');
    }, 3000);
  };

  useEffect(() => {
    if (!errorMessage) return;
    const updateCoords = () => {
      if (wrapperRef.current) {
        const rect = wrapperRef.current.getBoundingClientRect();
        setCoords({
          top: rect.top + window.scrollY,
          left: rect.left + window.scrollX + rect.width / 2
        });
      }
    };
    updateCoords();
    window.addEventListener('scroll', updateCoords, true);
    window.addEventListener('resize', updateCoords);
    return () => {
      window.removeEventListener('scroll', updateCoords, true);
      window.removeEventListener('resize', updateCoords);
    };
  }, [errorMessage]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (rrHideTimerRef.current) {
        clearTimeout(rrHideTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    // Don't overwrite user's input while they are actively editing
    if (isFocused) return;
    setVal(initialValue > 0 ? initialValue.toFixed(2) : '');
  }, [initialValue]);

  const saveValue = async (stringVal) => {
    const numeric = parseFloat(stringVal);
    if (isNaN(numeric) || numeric <= 0) {
      setVal(originalValRef.current || (initialValue > 0 ? initialValue.toFixed(2) : ''));
    } else {
      const res = await onSave(numeric);
      if (!res || !res.success) {
        showErrorToast(res?.error || 'Failed to save value.');
        setVal(originalValRef.current || (initialValue > 0 ? initialValue.toFixed(2) : ''));
      } else {
        // Show R:R helper for 10 seconds after successful Stop Loss save
        if (showRrAssistant) {
          setShowRrHelper(true);
          startRrHideTimer(5000);
        }
      }
    }
  };

  const handleFocus = () => {
    originalValRef.current = val;
    setVal('');
    setIsFocused(true);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.target.blur();
    } else if (e.key === 'Escape') {
      setVal(originalValRef.current || (initialValue > 0 ? initialValue.toFixed(2) : ''));
      e.target.blur();
    }
  };

  const handleBlur = async () => {
    setIsFocused(false);
    if (val === '') {
      setVal(originalValRef.current);
    } else {
      const currentNum = parseFloat(val) || 0;
      const initialNum = parseFloat(initialValue) || 0;
      if (currentNum !== initialNum) {
        await saveValue(val);
      }
    }
  };

  const handleIncrement = async (e) => {
    e.stopPropagation();
    const current = parseFloat(val) || parseFloat(originalValRef.current) || initialValue || startValue || 100.0;
    const nextVal = (current + 1).toFixed(2);
    const res = await onSave(parseFloat(nextVal));
    if (res && res.success) {
      setVal(nextVal);
      if (showRrAssistant) {
        setShowRrHelper(true);
        startRrHideTimer(5000);
      }
    } else {
      showErrorToast(res?.error || 'Failed to increment.');
    }
  };

  const handleDecrement = async (e) => {
    e.stopPropagation();
    const current = parseFloat(val) || parseFloat(originalValRef.current) || initialValue || startValue || 100.0;
    const nextVal = Math.max(0, current - 1).toFixed(2);
    const nextNum = parseFloat(nextVal);
    if (nextNum <= 0) {
      onClear();
      setVal('');
    } else {
      const res = await onSave(nextNum);
      if (res && res.success) {
        setVal(nextVal);
        if (showRrAssistant) {
          setShowRrHelper(true);
          startRrHideTimer(5000);
        }
      } else {
        showErrorToast(res?.error || 'Failed to decrement.');
      }
    }
  };

  const handleClearClick = (e) => {
    e.stopPropagation();
    onClear();
    setVal('');
    setShowRrHelper(false);
  };

  const handleApplyRr = async (rrValue) => {
    if (!position) return;
    const entryPrice = parseFloat(position.avgPrice) || parseFloat(position.avg_price) || 0.0;
    const slVal = parseFloat(val) || parseFloat(initialValue) || 0.0;
    if (entryPrice > 0 && slVal > 0) {
      const slPoints = Math.abs(entryPrice - slVal);
      const targetPoints = slPoints * rrValue;
      let targetValue = 0.0;
      if (position.type === 'BUY') {
        targetValue = entryPrice + targetPoints;
      } else {
        targetValue = entryPrice - targetPoints;
      }
      targetValue = parseFloat(targetValue.toFixed(2));
      try {
        const payload = {
          is_paper: isPaper,
          target_price: targetValue
        };
        const res = await api.post(`/api/v1/trading/positions/${position.id}/sl-target`, payload);
        if (res && res.success) {
          if (onRefresh) {
            await onRefresh();
          }
        }
      } catch (err) {
        console.error("Failed to save target from inline RR helper:", err);
      }
    }
    setShowRrHelper(false);
  };

  return (
    <div
      ref={wrapperRef}
      className="d-flex align-items-center justify-content-center gap-1 mx-auto"
      style={{
        display: 'inline-flex',
        verticalAlign: 'middle',
        position: 'relative',
        ...(disabled ? { opacity: 0.45, pointerEvents: 'none' } : {})
      }}
      onMouseEnter={() => {
        if (showRrAssistant && (parseFloat(val) || initialValue) > 0) {
          setShowRrHelper(true);
          startRrHideTimer(5000);
        }
      }}
      onMouseLeave={() => {
        if (showRrAssistant) {
          startRrHideTimer(5000);
        }
      }}
    >
      <style>{`
        .inline-limit-container {
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
          border: 1px solid var(--border) !important;
          border-radius: 6px !important;
          height: 24px !important;
          width: 90px !important;
          background-color: transparent !important;
          box-sizing: border-box !important;
          overflow: hidden !important;
          padding: 0 4px !important;
          transition: border-color 0.15s ease-in-out, background-color 0.15s ease-in-out !important;
          flex-shrink: 0 !important;
        }
        .inline-limit-container:hover {
          border-color: var(--primary) !important;
        }
        .inline-limit-container:focus-within {
          border-color: var(--primary) !important;
          background-color: transparent !important;
        }
        .inline-limit-btn {
          background: none !important;
          border: none !important;
          color: var(--text) !important;
          cursor: pointer !important;
          padding: 0 4px !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          height: 100% !important;
          transition: opacity 0.15s ease, transform 0.15s ease !important;
          opacity: 0.65 !important;
        }
        .inline-limit-btn svg {
          stroke: var(--text) !important;
        }
        .inline-limit-btn:hover {
          opacity: 1 !important;
          transform: scale(1.15) !important;
        }
        .inline-limit-btn:hover svg {
          stroke: var(--text) !important;
        }
        .inline-limit-btn:disabled {
          opacity: 0.25 !important;
          pointer-events: none !important;
        }
        .inline-limit-input-field {
          flex: 1 !important;
          width: 100% !important;
          min-width: 0 !important;
          height: 100% !important;
          background-color: transparent !important;
          border: none !important;
          color: var(--text) !important;
          font-size: 12px !important;
          font-weight: 700 !important;
          padding: 0 !important;
          text-align: center !important;
          outline: none !important;
        }
        .inline-limit-input-field::placeholder {
          color: var(--text) !important;
          opacity: 0.7 !important;
          font-weight: 700 !important;
        }
        .rr-inline-select {
          font-size: 10px !important;
          font-weight: 700 !important;
          padding: 0 4px !important;
          border-radius: 4px !important;
          border: 1px solid var(--border) !important;
          background-color: var(--bg-soft, #1a1a1a) !important;
          color: var(--text) !important;
          cursor: pointer !important;
          height: 24px !important;
          width: 50px !important;
          outline: none !important;
          text-align: center !important;
          transition: border-color 0.15s ease-in-out !important;
          pointer-events: auto !important;
        }
        .rr-inline-select:hover {
          border-color: var(--primary) !important;
        }
        .rr-inline-select option {
          background-color: var(--bg-panel, #0e0e0e) !important;
          color: var(--text) !important;
        }
      `}</style>
      {errorMessage && createPortal(
        <div
          style={{
            position: 'absolute',
            top: `${coords.top - 10}px`,
            left: `${coords.left}px`,
            transform: 'translate(-50%, -100%)',
            width: '240px',
            backgroundColor: '#0f172a',
            border: '1px solid #334155',
            borderRadius: '6px',
            padding: '8px 12px',
            color: '#f8fafc',
            fontSize: '11px',
            fontWeight: '600',
            lineHeight: '1.4',
            whiteSpace: 'normal',
            textAlign: 'left',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.4), 0 4px 6px -4px rgba(0, 0, 0, 0.4)',
            zIndex: 99999,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
            animation: 'fadeInUpPortal 0.15s cubic-bezier(0.16, 1, 0.3, 1) forwards'
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '2.5px' }}>
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
            <line x1="12" y1="9" x2="12" y2="13"></line>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
          <div style={{ flex: 1 }}>{errorMessage}</div>
          <div
            style={{
              position: 'absolute',
              top: '100%',
              left: '50%',
              transform: 'translateX(-50%)',
              width: 0,
              height: 0,
              borderLeft: '6px solid transparent',
              borderRight: '6px solid transparent',
              borderTop: '6px solid #334155',
              zIndex: 100000
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '100%',
              left: '50%',
              transform: 'translateX(-50%)',
              width: 0,
              height: 0,
              borderLeft: '5px solid transparent',
              borderRight: '5px solid transparent',
              borderTop: '5px solid #0f172a',
              marginTop: '-1px',
              zIndex: 100001
            }}
          />
        </div>,
        document.body
      )}
      <div className="inline-limit-container">
        <button
          type="button"
          onClick={handleDecrement}
          className="inline-limit-btn"
          disabled={disabled}
          title="Decrease"
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <polyline points="19 12 12 19 5 12"></polyline>
          </svg>
        </button>
        <input
          type="number"
          step="1"
          value={val}
          className="inline-limit-input-field no-spinner"
          onFocus={handleFocus}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          placeholder="-"
          disabled={disabled}
          readOnly={disabled}
          tabIndex={disabled ? -1 : undefined}
        />
        <button
          type="button"
          onClick={handleIncrement}
          className="inline-limit-btn"
          disabled={disabled}
          title="Increase"
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
            <line x1="12" y1="19" x2="12" y2="5"></line>
            <polyline points="5 12 12 5 19 12"></polyline>
          </svg>
        </button>
      </div>
      {showRrAssistant && showRrHelper && (parseFloat(val) || initialValue) > 0 && (
        <select
          className="rr-inline-select"
          value=""
          onChange={(e) => {
            const rrVal = parseFloat(e.target.value);
            if (rrVal > 0) {
              handleApplyRr(rrVal);
            }
          }}
          onMouseEnter={() => {
            startRrHideTimer(5000);
          }}
        >
          <option value="" disabled hidden>R:R</option>
          <option value="1">1:1</option>
          <option value="2">1:2</option>
          <option value="3">1:3</option>
        </select>
      )}
      {initialValue > 0 && !disabled && (
        <button
          type="button"
          onClick={handleClearClick}
          className="btn p-0 d-flex align-items-center justify-content-center"
          style={{
            width: '18px',
            height: '24px',
            border: 'none',
            backgroundColor: 'transparent',
            color: 'var(--red, #ef4444)',
            cursor: 'pointer',
            fontSize: '11px',
            flexShrink: 0
          }}
          title="Clear"
        >
          ❌
        </button>
      )}
    </div>
  );
}

export default React.memo(InlineLimitInput);
