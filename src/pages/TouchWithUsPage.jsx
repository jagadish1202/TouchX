import React, { useRef, useEffect } from 'react';
import LandingNavbar from '../components/landing/LandingNavbar';
import LandingFooter from '../components/landing/LandingFooter';

// Page sections
import TouchHero from '../components/touch-with-us/TouchHero';
import TouchInfo from '../components/touch-with-us/TouchInfo';
import TouchForm from '../components/touch-with-us/TouchForm';
import TouchMap from '../components/touch-with-us/TouchMap';
import TouchFaq from '../components/touch-with-us/TouchFaq';

import heroBg from '../assets/images/landing_hero_bg.png';

export default function TouchWithUsPage() {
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
        {/* Hero Section */}
        <TouchHero />

        {/* Contact Form and Information grid */}
        <div className="container py-4">
          <div className="row g-5">
            {/* Info contacts column */}
            <div className="col-lg-5 animate-fade-in-up delay-200">
              <TouchInfo />
            </div>

            {/* Direct Form column */}
            <div className="col-lg-7 animate-fade-in-up delay-300">
              <TouchForm />
            </div>
          </div>
        </div>

        {/* Real-time Office clocks grid */}
        {/* <TouchMap /> */}

        {/* FAQ Toggles */}
        {/* <TouchFaq /> */}
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  );
}
