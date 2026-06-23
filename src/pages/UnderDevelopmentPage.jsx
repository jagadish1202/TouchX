import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import AuthLayout from '../components/auth/AuthLayout';
import AuthCard from '../components/auth/AuthCard';
import AuthInput from '../components/auth/AuthInput';
import AuthButton from '../components/auth/AuthButton';
import DevHeader from '../components/auth/DevHeader';

export default function UnderDevelopmentPage() {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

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

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    if (!passcode) {
      setError('The authorized passcode is required.');
      setIsLoading(false);
      return;
    }

    try {
      const res = await api.post('/api/v1/auth/verify-gate-password', {
        password: passcode
      });

      if (res.success) {
        sessionStorage.setItem('touchx_dev_authorized', 'true');
        localStorage.setItem('touchx_dev_authorized', 'true');
        const from = location.state?.from?.pathname || '/dashboard';
        navigate(from, { replace: true });
      } else {
        setError('Verification failed. Invalid authorized passcode.');
      }
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Incorrect passcode. Access Denied.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <AuthLayout theme={theme} onToggleTheme={toggleTheme}>
      <AuthCard maxWidth="460px">
        {/* Branding & Status Header Component */}
        <DevHeader />

        {error && (
          <div
            className="alert alert-danger border-0 small py-2 px-3 mb-3 d-flex align-items-center gap-2"
            style={{ borderRadius: '8px', backgroundColor: 'rgba(239, 68, 68, 0.1)', color: '#EF5350', border: '1px solid rgba(239, 68, 68, 0.15)' }}
          >
            <i className="fa-solid fa-shield-halved"></i>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleVerify}>
          {/* Passcode input */}
          <AuthInput
            label="Authorized Passcode"
            type="password"
            placeholder="••••••••••"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            icon="fa-key"
            required
            disabled={isLoading}
            className="mb-4 input-passcode"
            autoFocus
          />

          {/* Submit/Verify button */}
          <AuthButton
            isLoading={isLoading}
            loadingText="Verifying..."
            icon="fa-unlock"
          >
            Authenticate & Proceed
          </AuthButton>
        </form>

        {user && (
          <div className="text-center mt-4 pt-3 border-top" style={{ borderColor: 'var(--border)' }}>
            <button
              onClick={handleLogout}
              className="btn btn-link text-decoration-none p-0"
              style={{ color: 'var(--text-light)', fontSize: '12px' }}
            >
              <i className="fa-solid fa-right-from-bracket me-1"></i> Log out from this account
            </button>
          </div>
        )}
      </AuthCard>
    </AuthLayout>
  );
}

