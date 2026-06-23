import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import TouchXLogo from '../components/common/TouchXLogo';
import AuthLayout from '../components/auth/AuthLayout';
import AuthCard from '../components/auth/AuthCard';
import AuthInput from '../components/auth/AuthInput';
import AuthButton from '../components/auth/AuthButton';

export default function SignupPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [theme, setTheme] = useState(() => {
    const isManuallySet = localStorage.getItem('touchx_theme_manually_set') === 'true';
    return isManuallySet ? (localStorage.getItem('touchx_global_theme') || 'light') : 'light';
  });

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    localStorage.setItem('touchx_global_theme', nextTheme);
    localStorage.setItem('touchx_theme_manually_set', 'true');
    if (nextTheme === 'dark') {
      document.body.classList.add('theme-dark');
      document.body.classList.remove('theme-light');
    } else {
      document.body.classList.add('theme-light');
      document.body.classList.remove('theme-dark');
    }
  };

  useEffect(() => {
    if (theme === 'dark') {
      document.body.classList.add('theme-dark');
      document.body.classList.remove('theme-light');
    } else {
      document.body.classList.add('theme-light');
      document.body.classList.remove('theme-dark');
    }
  }, [theme]);

  // Simple password strength calculation
  const getPasswordStrength = () => {
    if (!password) return { label: 'Empty', color: 'var(--text-light)', percent: 0 };
    let strength = 0;
    if (password.length >= 8) strength += 25;
    if (/[A-Z]/.test(password)) strength += 25;
    if (/[a-z]/.test(password)) strength += 25;
    if (/[0-9]/.test(password)) strength += 25;
    if (/[^A-Za-z0-9]/.test(password)) strength += 25;

    // Normalize scale since we have 5 conditions
    const finalStrength = (strength / 125) * 100;

    if (strength <= 25) return { label: 'Weak', color: '#EF5350', percent: 25 };
    if (strength <= 75) return { label: 'Medium', color: '#FF8A65', percent: 60 };
    return { label: 'Strong', color: '#00BFA5', percent: 100 };
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!agreeTerms) {
      setError('You must agree to the Terms of Service.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setIsLoading(true);
    try {
      // Perform live signup
      const success = await signup(fullName, email, mobileNumber, password);
      if (success) {
        navigate('/login', {
          state: {
            signupSuccess: 'Your account was created successfully! Please log in.',
            email: email
          }
        });
      } else {
        setError('Signup failed. Please check your details and try again.');
      }
    } catch (err) {
      setError(err.message || 'System signup error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const strength = getPasswordStrength();

  const requirements = [
    { label: 'At least 8 characters', met: password.length >= 8 },
    { label: 'One uppercase letter (A-Z)', met: /[A-Z]/.test(password) },
    { label: 'One lowercase letter (a-z)', met: /[a-z]/.test(password) },
    { label: 'One numeric digit (0-9)', met: /[0-9]/.test(password) },
    { label: 'One special character (e.g. !@#$%)', met: /[^A-Za-z0-9]/.test(password) }
  ];

  return (
    <AuthLayout theme={theme} onToggleTheme={toggleTheme}>
      <style>{`
        .custom-tooltip-trigger:hover .custom-tooltip-popup {
          opacity: 1;
          visibility: visible;
          transform: translateX(-50%) translateY(0);
        }
        .custom-tooltip-popup {
          position: absolute;
          bottom: 130%;
          left: 50%;
          transform: translateX(-50%) translateY(4px);
          background-color: #0c0f17;
          color: #ffffff;
          padding: 6px 12px;
          border-radius: 8px;
          font-size: 11px;
          font-weight: 500;
          white-space: nowrap;
          box-shadow: 0 10px 25px rgba(0,0,0,0.35);
          border: 1px solid rgba(255,255,255,0.08);
          opacity: 0;
          visibility: hidden;
          transition: all 0.18s ease-in-out;
          pointer-events: none;
          z-index: 100;
        }
        .custom-tooltip-popup::after {
          content: "";
          position: absolute;
          top: 100%;
          left: 50%;
          transform: translateX(-50%);
          border-width: 5px;
          border-style: solid;
          border-color: #0c0f17 transparent transparent transparent;
        }
      `}</style>

      <AuthCard maxWidth="520px">
        {/* Header Branding */}
        <div className="d-flex flex-column align-items-center mb-3">
          <Link to="/" style={{ textDecoration: 'none' }}>
            <TouchXLogo />
          </Link>
          <p 
            className="text-center mt-2 small mb-0" 
            style={{ color: 'var(--text-light)', fontSize: '12px' }}
          >
            Start your free trial & experience low-latency trades
          </p>
        </div>

        {error && (
          <div 
            className="alert alert-danger border-0 small py-2 px-3 mb-3 d-flex align-items-center gap-2" 
            style={{ borderRadius: '8px', backgroundColor: '#FDE8E8', color: '#EF5350' }}
          >
            <i className="fa-solid fa-triangle-exclamation"></i>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSignup}>
          {/* Full Name input */}
          <AuthInput
            label="Full Name"
            type="text"
            placeholder="Enter Your Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            disabled={isLoading}
          />

          {/* Email & Mobile number side-by-side row */}
          <div className="row g-3 mb-3">
            <div className="col-12 col-md-6 mb-0">
              <AuthInput
                label="Email Address"
                type="email"
                placeholder="Enter Your Email Address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isLoading}
                className="mb-0"
              />
            </div>
            <div className="col-12 col-md-6 mb-0">
              <AuthInput
                label="Mobile Number"
                type="tel"
                placeholder="Enter Your Mobile Number"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                required
                disabled={isLoading}
                className="mb-0"
              />
            </div>
          </div>

          {/* Password & Confirm Password side-by-side row */}
          <div className="row g-3 mb-3">
            <div className="col-12 col-md-6 mb-0 position-relative">
              <AuthInput
                label={
                  <div className="d-flex align-items-center gap-1">
                    <span>Password</span>
                    <span className="position-relative d-inline-block custom-tooltip-trigger">
                      <i className="fa-solid fa-circle-info text-muted" style={{ fontSize: '11px', cursor: 'pointer' }}></i>
                      <span className="custom-tooltip-popup">
                        Min 8 chars, 1 Uppercase, 1 Lowercase, 1 Number, 1 Special char
                      </span>
                    </span>
                  </div>
                }
                type="password"
                placeholder="Create strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={isLoading}
                className="mb-1"
                onFocus={() => setIsPasswordFocused(true)}
                onBlur={() => setIsPasswordFocused(false)}
              />
              
              {/* Dynamic Password Requirements List (Only displays on active focus) */}
              {isPasswordFocused && (
                <div 
                  className="p-3 border rounded-3 mt-2 shadow-lg" 
                  style={{ 
                    backgroundColor: 'var(--bg-white)', 
                    borderColor: 'var(--border)',
                    fontSize: '11px',
                    transition: 'all 0.3s ease',
                    position: 'absolute',
                    left: '8px',
                    width: 'calc(100% - 16px)',
                    zIndex: 10,
                    borderRadius: '10px'
                  }}
                >
                  <div className="fw-semibold mb-2" style={{ color: 'var(--text-dark)' }}>
                    Password Requirements:
                  </div>
                  <ul className="list-unstyled mb-0 d-flex flex-column gap-2">
                    {requirements.map((req, idx) => (
                      <li 
                        key={idx} 
                        className="d-flex align-items-center gap-2"
                        style={{ 
                          color: req.met ? '#10b981' : 'var(--text-light)', 
                          fontWeight: req.met ? '600' : '400',
                          transition: 'all 0.25s ease'
                        }}
                      >
                        <i 
                          className={`fa-solid ${req.met ? 'fa-circle-check' : 'fa-circle-xmark opacity-75'}`}
                          style={{ fontSize: '12px', color: req.met ? '#10b981' : '#EF5350' }}
                        ></i>
                        <span>
                          {req.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {password && (
                <div className="d-flex align-items-center justify-content-between mt-1" style={{ fontSize: '11px' }}>
                  <span style={{ color: 'var(--text-light)' }}>
                    Strength: <strong style={{ color: strength.color }}>{strength.label}</strong>
                  </span>
                  <div className="progress flex-grow-1 ms-3" style={{ height: '4px', maxWidth: '80px' }}>
                    <div 
                      className="progress-bar" 
                      role="progressbar" 
                      style={{ 
                        width: `${strength.percent}%`,
                        backgroundColor: strength.color
                      }}
                      aria-valuenow={strength.percent} 
                      aria-valuemin="0" 
                      aria-valuemax="100"
                    ></div>
                  </div>
                </div>
              )}
            </div>

            <div className="col-12 col-md-6 mb-0">
              <AuthInput
                label="Confirm Password"
                type="password"
                placeholder="Repeat password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                disabled={isLoading}
                className="mb-1"
              />
            </div>
          </div>

          {/* Terms checkbox */}
          <div className="form-check mb-4">
            <input 
              className="form-check-input" 
              type="checkbox" 
              id="agreeTerms" 
              checked={agreeTerms}
              onChange={(e) => setAgreeTerms(e.target.checked)}
              disabled={isLoading}
              style={{ cursor: 'pointer' }}
            />
            <label className="form-check-label small" htmlFor="agreeTerms" style={{ color: 'var(--text-medium)', cursor: 'pointer' }}>
              I agree to the <a href="#terms" className="fw-semibold text-decoration-none" style={{ color: 'var(--primary)' }}>Terms of Service</a> & <a href="#privacy" className="fw-semibold text-decoration-none" style={{ color: 'var(--primary)' }}>Privacy Policy</a>
            </label>
          </div>

          {/* Submit button */}
          <AuthButton 
            isLoading={isLoading} 
            loadingText="Registering Vault..." 
            icon="fa-user-plus"
          >
            Register Account
          </AuthButton>
        </form>

        <div className="text-center mt-4 pt-3 border-top" style={{ borderColor: 'var(--border)' }}>
          <span style={{ color: 'var(--text-light)', fontSize: '12px' }}>Already have an account? </span>
          <Link 
            to="/login" 
            className="small text-decoration-none fw-bold"
            style={{ color: 'var(--primary)', fontSize: '12px' }}
          >
            Login here
          </Link>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
