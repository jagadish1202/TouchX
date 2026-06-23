import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

export default function ColumnSettingsModal({
  isOpen,
  onClose,
  theme = 'dark',
  tabName = '',
  columns = [],         // Array of { id, label }
  visibleColumns = [],  // Array of column IDs that are currently visible
  onSave,               // (newVisibleColumnIds: string[]) => void
  onReset               // () => void
}) {
  const [tempVisible, setTempVisible] = useState([]);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTempVisible([...visibleColumns]);
    }
  }, [isOpen, visibleColumns]);

  if (!isOpen) return null;

  // Filter out the checkbox column — always visible, not user-configurable
  const configurableColumns = columns.filter(c => c.id !== 'checkbox');

  const handleToggle = (colId) => {
    setTempVisible(prev =>
      prev.includes(colId)
        ? prev.filter(id => id !== colId)
        : [...prev, colId]
    );
  };

  const handleSelectAll = () => {
    setTempVisible(configurableColumns.map(c => c.id));
  };

  const handleDeselectAll = () => {
    setTempVisible([]);
  };

  const handleSave = () => {
    onSave(tempVisible);
    onClose();
  };

  return createPortal(
    <div className={`terminal-view theme-${theme}`} style={{ display: 'contents' }}>
      <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0, 0, 0, 0.35)', zIndex: 1100000 }}>
        <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '380px' }}>
          <div className="modal-content" style={{ backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border)', borderRadius: '10px', color: 'var(--text)', boxShadow: '0 12px 40px rgba(0,0,0,0.4)' }}>
            {/* Header */}
            <div className="modal-header border-bottom-0 pb-1 pt-3 px-3">
              <h5 className="modal-title fw-bold d-flex align-items-center gap-2" style={{ color: 'var(--text)', fontSize: '15px' }}>
                <i className="bi bi-gear" style={{ fontSize: '16px', opacity: 0.8 }}></i>
                Column Settings
                <span className="badge fw-semibold" style={{ fontSize: '10px', backgroundColor: 'var(--bg-soft)', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: '4px' }}>
                  {tabName}
                </span>
              </h5>
              <button
                type="button"
                className={`btn-close ${theme === 'light' ? '' : 'btn-close-white'}`}
                style={{ opacity: 0.8, transform: 'scale(0.8)' }}
                onClick={onClose}
              ></button>
            </div>

            {/* Body */}
            <div className="modal-body py-2 px-3">
              <p className="text-muted mb-2" style={{ fontSize: '12px', lineHeight: '1.4' }}>
                Toggle which columns are visible in the table. Changes will apply immediately after saving.
              </p>

              {/* Select All / Deselect All */}
              <div className="d-flex align-items-center justify-content-end gap-2 mb-2">
                <button
                  type="button"
                  className="btn btn-link p-0 border-0 text-decoration-none fw-semibold"
                  style={{ fontSize: '11.5px', color: 'var(--green)' }}
                  onClick={handleSelectAll}
                >
                  Select All
                </button>
                <span style={{ color: 'var(--border)' }}>|</span>
                <button
                  type="button"
                  className="btn btn-link p-0 border-0 text-decoration-none fw-semibold"
                  style={{ fontSize: '11.5px', color: 'var(--red)' }}
                  onClick={handleDeselectAll}
                >
                  Deselect All
                </button>
              </div>

              {/* Column Checkboxes */}
              <div
                style={{
                  maxHeight: '280px',
                  overflowY: 'auto',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg)',
                  padding: '4px 0'
                }}
              >
                {configurableColumns.map((col, idx) => {
                  const isChecked = tempVisible.includes(col.id);
                  return (
                    <div
                      key={col.id}
                      onClick={() => handleToggle(col.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '7px 14px',
                        cursor: 'pointer',
                        borderBottom: idx < configurableColumns.length - 1 ? '1px solid var(--border)' : 'none',
                        transition: 'background-color 0.12s ease',
                        backgroundColor: isChecked ? 'rgba(16, 185, 129, 0.04)' : 'transparent'
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--bg-soft)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = isChecked ? 'rgba(16, 185, 129, 0.04)' : 'transparent'; }}
                    >
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={isChecked}
                        onChange={() => handleToggle(col.id)}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          width: '16px',
                          height: '16px',
                          cursor: 'pointer',
                          borderRadius: '3px',
                          border: '1.5px solid var(--border)',
                          backgroundColor: isChecked ? 'var(--green)' : 'var(--bg)',
                          accentColor: 'var(--green)',
                          flexShrink: 0
                        }}
                      />
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: isChecked ? '600' : '400',
                          color: isChecked ? 'var(--text)' : 'var(--text-muted)',
                          transition: 'all 0.12s ease'
                        }}
                      >
                        {col.label || col.id}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Active Columns Count & Feedback message */}
              <div className="mt-2 d-flex justify-content-between align-items-center" style={{ fontSize: '11px' }}>
                <div style={{ minHeight: '16px' }}>
                  {feedback && (
                    <span className="text-success fw-semibold" style={{ animation: 'fadeIn 0.15s ease' }}>
                      <i className="fa-solid fa-circle-check me-1"></i>{feedback}
                    </span>
                  )}
                </div>
                <div className="text-muted">
                  {tempVisible.length} of {configurableColumns.length} columns visible
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="modal-footer border-top-0 pt-1 pb-3 px-3 d-flex justify-content-between align-items-center w-100">
              <div className="d-flex align-items-center gap-2" style={{ flexGrow: 1 }}>
                <button
                  type="button"
                  className="btn btn-sm py-1 px-2.5 fw-semibold transition-all"
                  style={{
                    fontSize: '11px',
                    color: 'var(--text-muted)',
                    border: '1px solid var(--border)',
                    backgroundColor: 'transparent',
                    borderRadius: '4px',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = 'var(--text)';
                    e.currentTarget.style.backgroundColor = 'var(--bg-soft)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = 'var(--text-muted)';
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                  onClick={() => {
                    setTempVisible(configurableColumns.map(c => c.id));
                    if (onReset) {
                      onReset('VISIBILITY');
                    }
                    setFeedback('Columns reset!');
                    const t = setTimeout(() => setFeedback(''), 2000);
                    return () => clearTimeout(t);
                  }}
                >
                  Reset Columns
                </button>
                <button
                  type="button"
                  className="btn btn-sm py-1 px-2.5 fw-semibold transition-all"
                  style={{
                    fontSize: '11px',
                    color: 'var(--text-muted)',
                    border: '1px solid var(--border)',
                    backgroundColor: 'transparent',
                    borderRadius: '4px',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = 'var(--text)';
                    e.currentTarget.style.backgroundColor = 'var(--bg-soft)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = 'var(--text-muted)';
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                  onClick={() => {
                    if (onReset) {
                      onReset('POSITIONS');
                    }
                    setFeedback('Positions reset!');
                    const t = setTimeout(() => setFeedback(''), 2000);
                    return () => clearTimeout(t);
                  }}
                >
                  Reset Positions
                </button>
              </div>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-sm px-3 py-1"
                  style={{
                    borderRadius: '6px',
                    backgroundColor: 'transparent',
                    border: '1px solid var(--border)',
                    color: 'var(--text)',
                    fontSize: '12.5px'
                  }}
                  onClick={onClose}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm px-3 py-1 fw-bold"
                  style={{
                    backgroundColor: 'var(--blue)',
                    borderColor: 'var(--blue)',
                    color: '#ffffff',
                    borderRadius: '6px',
                    fontSize: '12.5px'
                  }}
                  onClick={handleSave}
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
