import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import TouchXLogo from '../components/common/TouchXLogo';
import AuthLayout from '../components/auth/AuthLayout';
import AuthCard from '../components/auth/AuthCard';
import AuthInput from '../components/auth/AuthInput';
import AuthButton from '../components/auth/AuthButton';
import AuthExtraControls from '../components/auth/AuthExtraControls';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (location.state?.signupSuccess) {
      setSuccessMessage(location.state.signupSuccess);
      // Clean up the location state to prevent repeating message on refresh
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location, navigate]);

  // Load remembered email or signup email on mount
  useEffect(() => {
    if (location.state?.email) {
      setEmail(location.state.email);
      setRememberMe(true);
    } else {
      const remembered = localStorage.getItem('touchx_remembered_email');
      if (remembered) {
        setEmail(remembered);
        setRememberMe(true);
      }
    }
  }, []);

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if (!email.includes('@')) {
        setError('Please enter a valid email address.');
        setIsLoading(false);
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        setIsLoading(false);
        return;
      }

      const success = await login(email, password);
      if (success) {
        if (rememberMe) {
          localStorage.setItem('touchx_remembered_email', email);
        } else {
          localStorage.removeItem('touchx_remembered_email');
        }
        navigate('/dashboard');
      } else {
        setError('Invalid email or password.');
      }
    } catch (err) {
      setError(err.message || 'System authentication error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout theme={theme} onToggleTheme={toggleTheme}>
      <AuthCard maxWidth="420px">
        {/* Header Branding */}
        <div className="d-flex flex-column align-items-center mb-3">
          <Link to="/" style={{ textDecoration: 'none' }}>
            <TouchXLogo />
          </Link>
          <p
            className="text-center mt-2 small mb-0"
            style={{ color: 'var(--text-light)', fontSize: '12px' }}
          >
            Access your unified multi-broker trading console
          </p>
        </div>

        {successMessage && (
          <div
            className="alert alert-success border-0 small py-2 px-3 mb-3 d-flex align-items-center gap-2"
            style={{ borderRadius: '8px', backgroundColor: '#DEF7EC', color: '#03543F' }}
          >
            <i className="fa-solid fa-circle-check"></i>
            <span>{successMessage}</span>
          </div>
        )}

        {error && (
          <div
            className="alert alert-danger border-0 small py-2 px-3 mb-3 d-flex align-items-center gap-2"
            style={{ borderRadius: '8px', backgroundColor: '#FDE8E8', color: '#EF5350' }}
          >
            <i className="fa-solid fa-triangle-exclamation"></i>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Email input */}
          <AuthInput
            label="Email Address"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            icon="fa-envelope"
            required
            disabled={isLoading}
            className="mb-3"
          />

          {/* Password input */}
          <AuthInput
            label="Password"
            type="password"
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            icon="fa-lock"
            required
            disabled={isLoading}
            className="mb-3"
          />

          {/* Remember Me & Forgot Password Row */}
          <AuthExtraControls
            rememberMe={rememberMe}
            onRememberMeChange={(e) => setRememberMe(e.target.checked)}
            forgotPasswordLink="#forgot"
          />

          {/* Submit button */}
          <AuthButton
            isLoading={isLoading}
            loadingText="Signing In..."
            icon="fa-right-to-bracket"
          >
            Sign In
          </AuthButton>
        </form>

        <div className="text-center mt-4 pt-3 border-top" style={{ borderColor: 'var(--border)' }}>
          <span style={{ color: 'var(--text-light)', fontSize: '12px' }}>Don't have an account? </span>
          <Link
            to="/signup"
            className="small text-decoration-none fw-bold"
            style={{ color: 'var(--primary)', fontSize: '12px' }}
          >
            Create account
          </Link>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
