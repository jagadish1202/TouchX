import React, { useState } from 'react';
import { Mail, Lock, User, ShieldAlert, Award } from 'lucide-react';

export default function SignupForm({ onSubmit, isLoading, error, onSwitchToLogin, onViewTerms }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [experience, setExperience] = useState('active'); // novice, active, pro
  const [agree, setAgree] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({ name, email, password, experience, agree });
  };

  return (
    <div className="auth-card" style={{ maxWidth: '420px', padding: '32px 40px' }}>
      {error && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          backgroundColor: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.2)',
          color: '#EF4444',
          padding: '12px',
          borderRadius: '12px',
          fontSize: '0.85rem',
          marginBottom: '20px'
        }}>
          <ShieldAlert size={18} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Name input */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94A3B8' }}>Full Name</label>
          <div style={{ position: 'relative' }}>
            <User size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8', zIndex: 1 }} />
            <input
              type="text"
              placeholder="John Doe"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="auth-input"
              disabled={isLoading}
            />
          </div>
        </div>

        {/* Email input */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94A3B8' }}>Email Address</label>
          <div style={{ position: 'relative' }}>
            <Mail size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8', zIndex: 1 }} />
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="auth-input"
              disabled={isLoading}
            />
          </div>
        </div>

        {/* Password input */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94A3B8' }}>Password</label>
          <div style={{ position: 'relative' }}>
            <Lock size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8', zIndex: 1 }} />
            <input
              type="password"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="auth-input"
              disabled={isLoading}
            />
          </div>
        </div>

        {/* Experience level picker */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94A3B8', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Award size={16} /> Trading Experience Level
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            {[
              { id: 'novice', label: 'Novice' },
              { id: 'active', label: 'Trader' },
              { id: 'pro', label: 'Sys Dev' }
            ].map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => setExperience(lvl.id)}
                style={{
                  padding: '8px 4px',
                  fontSize: '0.85rem',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  border: '1px solid',
                  fontFamily: 'var(--font-sans)',
                  fontWeight: 600,
                  transition: 'all 0.2s ease',
                  backgroundColor: experience === lvl.id ? 'rgba(56, 189, 248, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                  borderColor: experience === lvl.id ? '#38BDF8' : 'rgba(255, 255, 255, 0.08)',
                  color: experience === lvl.id ? '#38BDF8' : '#94A3B8'
                }}
              >
                {lvl.label}
              </button>
            ))}
          </div>
        </div>

        {/* Agree checkbox */}
        <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', marginTop: '4px' }}>
          <input
            type="checkbox"
            id="agree"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
            style={{ marginTop: '4px', cursor: 'pointer' }}
            disabled={isLoading}
          />
          <label htmlFor="agree" style={{ fontSize: '0.75rem', color: '#94A3B8', userSelect: 'none', lineHeight: '1.4' }}>
            I agree to the <span onClick={onViewTerms} style={{ color: '#38BDF8', cursor: 'pointer', textDecoration: 'underline' }}>Terms of Service</span>, Privacy Policy, and risk disclosures.
          </label>
        </div>

        <button 
          type="submit" 
          className="auth-btn-primary" 
          disabled={isLoading}
        >
          {isLoading ? 'Creating account...' : 'Create Free Account →'}
        </button>
      </form>

      <div style={{ textAlign: 'center', marginTop: '24px', fontSize: '0.9rem', color: '#94A3B8' }}>
        Already have an account?{' '}
        <span 
          onClick={onSwitchToLogin}
          style={{ color: '#38BDF8', cursor: 'pointer', fontWeight: 600 }}
        >
          Log In
        </span>
      </div>
    </div>
  );
}
