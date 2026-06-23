import React, { useState, useEffect, useRef, useCallback } from 'react';

// A beautiful premium styled custom dropdown replacement for native select
function CustomDropdown({
  value,
  options = [],
  onChange,
  placeholder = 'Select...',
  triggerStyle = {},
  menuStyle = {},
  itemStyle = {},
  containerStyle = {},
  showArrow = true,
  disabled = false
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);
  const selectedRef = useRef(null);
  const highlightedRef = useRef(null);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);

  const normalizedOptions = options.map(opt => {
    if (typeof opt === 'object' && opt !== null) {
      return opt;
    }
    return { value: String(opt), label: String(opt) };
  });

  const filteredOptions = normalizedOptions.filter(opt =>
    opt.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, [isOpen]);

  // Reset search term when closed
  useEffect(() => {
    if (!isOpen) {
      setSearchTerm('');
    }
  }, [isOpen]);

  // Reset highlightedIndex to 0 when searchTerm changes
  useEffect(() => {
    setHighlightedIndex(0);
  }, [searchTerm]);

  // Auto-scroll to selected item when opening
  useEffect(() => {
    if (isOpen && selectedRef.current && menuRef.current) {
      const menu = menuRef.current;
      const selected = selectedRef.current;
      const scrollOffset = selected.offsetTop - (menu.clientHeight / 2) + (selected.clientHeight / 2);
      menu.scrollTop = Math.max(0, scrollOffset);
    }
  }, [isOpen, value]);

  // Auto-scroll to highlighted item during keyboard navigation
  useEffect(() => {
    if (isOpen && highlightedRef.current && menuRef.current) {
      const menu = menuRef.current;
      const item = highlightedRef.current;
      const itemTop = item.offsetTop;
      const itemBottom = itemTop + item.clientHeight;
      const menuScrollTop = menu.scrollTop;
      const menuBottom = menuScrollTop + menu.clientHeight;

      if (itemTop < menuScrollTop) {
        menu.scrollTop = itemTop;
      } else if (itemBottom > menuBottom) {
        menu.scrollTop = itemBottom - menu.clientHeight;
      }
    }
  }, [highlightedIndex, isOpen]);

  // Reset highlighted index when opening the menu — start at current selection
  useEffect(() => {
    if (isOpen) {
      const currentIdx = filteredOptions.findIndex(opt => opt.value === value);
      setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
    } else {
      setHighlightedIndex(-1);
    }
  }, [isOpen]);

  const handleKeyDown = useCallback((e) => {
    if (disabled) return;

    const len = filteredOptions.length;
    if (len === 0) return;

    if (!isOpen) {
      // When closed, arrow keys or Enter/Space open the dropdown
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(true);
        return;
      }
      return;
    }

    // When open, handle navigation
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        e.stopPropagation();
        setHighlightedIndex(prev => (prev + 1) % len);
        break;
      case 'ArrowUp':
        e.preventDefault();
        e.stopPropagation();
        setHighlightedIndex(prev => (prev - 1 + len) % len);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        e.stopPropagation();
        if (highlightedIndex >= 0 && highlightedIndex < len) {
          onChange(filteredOptions[highlightedIndex].value);
          setIsOpen(false);
          // Return focus to trigger
          if (triggerRef.current) triggerRef.current.focus();
        }
        break;
      case 'Escape':
      case 'Tab':
        e.preventDefault();
        setIsOpen(false);
        if (triggerRef.current) triggerRef.current.focus();
        break;
      default:
        break;
    }
  }, [isOpen, highlightedIndex, filteredOptions, onChange, disabled]);

  const selectedOption = normalizedOptions.find(opt => opt.value === value);
  const displayLabel = selectedOption ? selectedOption.label : (value || placeholder);

  return (
    <div
      ref={containerRef}
      className="custom-dropdown-container"
      style={{
        position: 'relative',
        width: '100%',
        userSelect: 'none',
        ...containerStyle
      }}
    >
      <div
        ref={triggerRef}
        className="custom-dropdown-trigger"
        tabIndex={disabled ? -1 : 0}
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: disabled ? 'not-allowed' : 'pointer',
          width: '100%',
          height: '24px',
          color: 'var(--text)',
          fontSize: '14px',
          fontWeight: 'normal',
          boxSizing: 'border-box',
          outline: 'none',
          ...triggerStyle
        }}
      >
        <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
          {displayLabel}
        </span>
        {showArrow && <span style={{ fontSize: '9px', marginLeft: '6px', opacity: 0.6 }}>▼</span>}
      </div>

      {isOpen && (
        <div
          ref={menuRef}
          className="custom-dropdown-menu"
          role="listbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: '0',
            backgroundColor: 'var(--bg-panel)',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
            zIndex: 9999,
            maxHeight: '240px',
            overflowY: 'auto',
            minWidth: '100%',
            width: 'max-content',
            maxWidth: '220px',
            boxSizing: 'border-box',
            padding: '4px 0',
            ...menuStyle
          }}
        >
          {/* Sticky Search Input for large lists */}
          {normalizedOptions.length > 10 && (
            <div
              style={{
                padding: '4px 8px',
                borderBottom: '1px solid var(--border)',
                position: 'sticky',
                top: 0,
                backgroundColor: 'var(--bg-panel)',
                zIndex: 10
              }}
              onClick={e => e.stopPropagation()}
            >
              <input
                type="text"
                placeholder="Search..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                style={{
                  width: '100%',
                  padding: '4px 8px',
                  fontSize: '12px',
                  borderRadius: '4px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-soft)',
                  color: 'var(--text)',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>
          )}

          {filteredOptions.length === 0 ? (
            <div
              style={{
                padding: '6px 12px',
                fontSize: '13px',
                color: 'var(--text-muted)',
                textAlign: 'left'
              }}
            >
              No options available
            </div>
          ) : (
            filteredOptions.map((opt, index) => {
              const isSelected = opt.value === value;
              const isHighlighted = index === highlightedIndex;
              return (
                <div
                  key={opt.value}
                  ref={isSelected ? selectedRef : (isHighlighted ? highlightedRef : null)}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                    if (triggerRef.current) triggerRef.current.focus();
                  }}
                  className={`custom-dropdown-item ${isSelected ? 'selected' : ''}`}
                  style={{
                    padding: '6px 12px',
                    cursor: 'pointer',
                    fontSize: '13px',
                    color: isSelected ? 'var(--primary)' : 'var(--text)',
                    backgroundColor: isHighlighted
                      ? 'var(--bg-soft)'
                      : isSelected
                        ? 'var(--bg-soft)'
                        : 'transparent',
                    textAlign: 'left',
                    transition: 'all 0.12s ease',
                    fontWeight: isSelected ? 'bold' : 'normal',
                    outline: isHighlighted ? '1px solid var(--primary)' : 'none',
                    outlineOffset: '-1px',
                    borderRadius: '3px',
                    ...itemStyle
                  }}
                  onMouseEnter={(e) => {
                    setHighlightedIndex(index);
                    if (!isSelected) {
                      e.currentTarget.style.backgroundColor = 'var(--bg-soft)';
                      e.currentTarget.style.color = 'var(--text)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected && !isHighlighted) {
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }
                  }}
                >
                  {opt.label}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export default CustomDropdown;
