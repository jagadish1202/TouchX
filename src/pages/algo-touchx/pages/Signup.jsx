import React, { useState } from 'react';
import BackButton from '../../../components/algo-touchx/components/auth/BackButton';
import AuthHeader from '../../../components/algo-touchx/components/auth/AuthHeader';
import SignupForm from '../../../components/algo-touchx/components/auth/SignupForm';

export default function Signup({ setCurrentPage, setUser }) {
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSignupSubmit = ({ name, email, password, experience, agree }) => {
    setError('');

    if (!name || !email || !password) {
      setError('Please fill in all fields.');
      return;
    }

    if (!agree) {
      setError('You must agree to the Terms of Service and Risk Disclosures.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setIsLoading(true);

    setTimeout(() => {
      setIsLoading(false);
      setUser({ name, email, experience });
      setCurrentPage('home');
    }, 1200);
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
      <AuthHeader marginBottom="24px" />

      {/* Signup Card */}
      <SignupForm
        onSubmit={handleSignupSubmit}
        isLoading={isLoading}
        error={error}
        onSwitchToLogin={() => setCurrentPage('login')}
        onViewTerms={() => setCurrentPage('terms')}
      />
    </div>
  );
}
