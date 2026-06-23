import React, { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import TermsHeader from '../../../components/algo-touchx/components/terms/TermsHeader';
import TermsNavigation from '../../../components/algo-touchx/components/terms/TermsNavigation';
import TermsDetailViewer from '../../../components/algo-touchx/components/terms/TermsDetailViewer';

export default function TermsPage({ setCurrentPage }) {
  const [activeTab, setActiveTab] = useState('disclaimer');

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div style={{
      maxWidth: '1000px',
      margin: '40px auto',
      padding: '0 24px',
      fontFamily: 'var(--font-sans)',
      textAlign: 'left',
      position: 'relative'
    }}>
      {/* Glow Ambient background */}
      <div className="glow-bg glow-primary" style={{ top: '20%', left: '10%', opacity: 0.15 }}></div>
      <div className="glow-bg glow-secondary" style={{ bottom: '20%', right: '10%', opacity: 0.15 }}></div>

      {/* Back Button */}
      <button
        onClick={() => setCurrentPage('landing')}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 16px',
          fontSize: '0.88rem',
          fontWeight: 600,
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid var(--border-color)',
          borderRadius: '8px',
          color: 'var(--text-secondary)',
          cursor: 'pointer',
          marginBottom: '24px',
          transition: 'all 0.2s ease',
          position: 'relative',
          zIndex: 10
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
          e.currentTarget.style.color = '#ffffff';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.03)';
          e.currentTarget.style.color = 'var(--text-secondary)';
        }}
      >
        <ArrowLeft size={16} /> Back to Home
      </button>

      {/* Main Glass Panel Container */}
      <div className="glass-panel" style={{ 
        padding: '40px', 
        backgroundColor: 'rgba(10, 20, 40, 0.55)',
        position: 'relative',
        zIndex: 5
      }}>
        {/* Header Block */}
        <TermsHeader />

        {/* Upgraded Split Layout */}
        <div 
          style={{ 
            display: 'grid', 
            gridTemplateColumns: '1fr', 
            gap: '32px', 
            marginTop: '16px' 
          }} 
          className="terms-split-layout"
        >
          {/* Left Navigation Outline */}
          <TermsNavigation activeTab={activeTab} onTabSelect={setActiveTab} />

          {/* Right Detailed Panel View */}
          <TermsDetailViewer activeTab={activeTab} />
        </div>
      </div>

      <style>{`
        @media (min-width: 768px) {
          .terms-split-layout {
            grid-template-columns: 1fr 1.8fr !important;
          }
        }
      `}</style>
    </div>
  );
}
