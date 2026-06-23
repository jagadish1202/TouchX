import React, { useRef, useEffect } from 'react';
import LandingNavbar from '../components/landing/LandingNavbar';
import LandingFooter from '../components/landing/LandingFooter';

// Product components
import ProductsHero from '../components/products/ProductsHero';
import TouchXTrade from '../components/products/TouchXTrade';
import AlgoTouchX from '../components/products/AlgoTouchX';
import OptionAnalytics from '../components/products/OptionAnalytics';
import AIAnalytics from '../components/products/AIAnalytics';
import RiskManagement from '../components/products/RiskManagement';

import heroBg from '../assets/images/landing_hero_bg.png';

export default function ProductsPage() {
  const theme = 'dark';
  const bgRef = useRef(null);

  useEffect(() => {
    // Scroll to top on route mount
    window.scrollTo(0, 0);

    // Apply dark theme class
    document.body.classList.add('theme-dark');
    document.body.classList.remove('theme-light');
    localStorage.setItem('touchx_global_theme', 'dark');

    // Background displacement parallax scrolling
    const handleScroll = () => {
      if (bgRef.current) {
        bgRef.current.style.transform = `translate3d(0, ${-window.scrollY * 0.15}px, 0)`;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  return (
    <div 
      className="min-vh-screen position-relative" 
      style={{ 
        backgroundColor: '#07090e', 
        color: 'var(--text-medium)', 
        transition: 'background-color 0.8s ease, color 0.8s ease' 
      }}
    >
      {/* Parallax Background */}
      <div
        ref={bgRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '130vh',
          zIndex: 0,
          background: `linear-gradient(180deg, rgba(7, 9, 14, 0.65) 0%, rgba(7, 9, 14, 0.95) 100%), url(${heroBg}) no-repeat`,
          backgroundSize: 'cover',
          backgroundPosition: 'center top',
          pointerEvents: 'none',
          transition: 'background-color 0.8s ease',
          willChange: 'transform'
        }}
      />
      
      {/* Navigation */}
      <LandingNavbar theme={theme} />
      
      {/* Page Content */}
      <main className="position-relative" style={{ zIndex: 10 }}>
        {/* Products Hero */}
        <ProductsHero />

        {/* 1. TouchXTrade */}
        <TouchXTrade />

        {/* 2. AlgoTouchX */}
        <AlgoTouchX />

        {/* 3. Option Analytics */}
        <OptionAnalytics />

        {/* 4. AI Analytics */}
        <AIAnalytics />

        {/* 5. Risk Management System */}
        <RiskManagement />
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  );
}
