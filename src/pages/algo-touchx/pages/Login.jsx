import React, { useState } from 'react';
import BackButton from '../../../components/algo-touchx/components/auth/BackButton';
import AuthHeader from '../../../components/algo-touchx/components/auth/AuthHeader';
import LoginForm from '../../../components/algo-touchx/components/auth/LoginForm';

export default function Login({ setCurrentPage, setUser }) {
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLoginSubmit = ({ email, password }) => {
    setError('');

    if (!email || !password) {
      setError('Please fill in all fields.');
      return;
    }

    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setIsLoading(true);

    // Simulate login loading delay
    setTimeout(() => {
      setIsLoading(false);
      setUser({ email });
      setCurrentPage('home');
    }, 1200);
  };

  const handleSocialLogin = (email) => {
    setUser({ email });
    setCurrentPage('home');
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      width: '100vw',
      background: 'linear-gradient(rgba(3, 7, 18, 0.82), rgba(3, 7, 18, 0.82)), url("/corridor.jpg") center center',
      backgroundSize: 'cover',
      color: '#FFFFFF',
      fontFamily: 'var(--font-sans)',
      position: 'relative',
      overflow: 'hidden',
      padding: '40px 16px'
    }}>
      {/* Back to Landing Button */}
      <BackButton onClick={() => setCurrentPage('landing')} />

      {/* Brand Logo & Subtitle */}
      <AuthHeader />

      {/* Login Card */}
      <LoginForm
        onSubmit={handleLoginSubmit}
        isLoading={isLoading}
        error={error}
        onSocialLogin={handleSocialLogin}
        onSwitchToSignup={() => setCurrentPage('signup')}
      />
    </div>
  );
}
