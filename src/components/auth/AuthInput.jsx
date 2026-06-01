import React, { useState } from 'react';

export default function AuthInput({
  label,
  type = 'text',
  placeholder,
  value,
  onChange,
  icon,
  required = false,
  disabled = false,
  className = 'mb-3',
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false);

  const isPasswordType = type === 'password';
  const inputType = isPasswordType ? (showPassword ? 'text' : 'password') : type;

  // Compute dynamic border-radius for inputs and icon groups
  let inputBorderRadius = '10px';
  if (icon && isPasswordType) {
    inputBorderRadius = '0'; // Flat on both sides because icon is left, eye is right
  } else if (icon) {
    inputBorderRadius = '0 10px 10px 0'; // Round on right, flat on left (for icon)
  } else if (isPasswordType) {
    inputBorderRadius = '10px 0 0 10px'; // Round on left, flat on right (for eye)
  }

  const inputStyle = {
    borderColor: 'var(--border)',
    color: 'var(--text-dark)',
    backgroundColor: 'var(--bg-white)',
    fontWeight: '500',
    borderRadius: inputBorderRadius
  };

  const renderInput = () => {
    return (
      <input
        type={inputType}
        className="form-control"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        required={required}
        disabled={disabled}
        style={inputStyle}
        {...props}
      />
    );
  };

  return (
    <div className={className}>
      {label && (
        <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>
          {label}
        </label>
      )}
      
      {/* If either prepended icon or password eye-toggle exists, we render in an input-group */}
      {(icon || isPasswordType) ? (
        <div className="input-group">
          {icon && (
            <span 
              className="input-group-text"
              style={{ 
                backgroundColor: 'var(--bg-light)', 
                borderColor: 'var(--border)', 
                color: 'var(--text-light)', 
                borderRadius: '10px 0 0 10px' 
              }}
            >
              <i className={`fa-solid ${icon}`}></i>
            </span>
          )}
          
          {renderInput()}
          
          {isPasswordType && (
            <span 
              className="input-group-text"
              onClick={() => setShowPassword(!showPassword)}
              style={{ 
                backgroundColor: 'var(--bg-light)', 
                borderColor: 'var(--border)', 
                color: 'var(--text-light)', 
                borderRadius: '0 10px 10px 0',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              title={showPassword ? 'Hide Password' : 'Show Password'}
            >
              <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} style={{ width: '16px' }}></i>
            </span>
          )}
        </div>
      ) : (
        renderInput()
      )}
    </div>
  );
}
