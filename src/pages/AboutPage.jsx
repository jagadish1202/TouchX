import React from 'react';
import LandingNavbar from '../components/landing/LandingNavbar';
import LandingFooter from '../components/landing/LandingFooter';
import AboutHero from '../components/about/AboutHero';
import AboutVisionMission from '../components/about/AboutVisionMission';
import AboutDifferent from '../components/about/AboutDifferent';
import AboutValues from '../components/about/AboutValues';
import AboutServe from '../components/about/AboutServe';
import heroBg from '../assets/images/landing_hero_bg.png';

export default function AboutPage() {
  const theme = 'dark';
  const bgRef = React.useRef(null);

  React.useEffect(() => {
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
    <div className="min-vh-screen position-relative" style={{ backgroundColor: '#07090e', color: 'var(--text-medium)', transition: 'background-color 0.8s ease, color 0.8s ease' }}>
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
          background: `linear-gradient(180deg, rgba(7, 9, 14, 0.55) 0%, rgba(7, 9, 14, 0.9) 100%), url(${heroBg}) no-repeat`,
          backgroundSize: 'cover',
          backgroundPosition: 'center top',
          pointerEvents: 'none',
          transition: 'background-color 0.8s ease',
          willChange: 'transform'
        }}
      />
      
      {/* Main Page Layout */}
      <LandingNavbar theme={theme} />
      
      <main className="position-relative" style={{ zIndex: 10 }}>
        <AboutHero />
        <AboutVisionMission />
        <AboutDifferent />
        <AboutValues />
        <AboutServe />
      </main>

      <LandingFooter />
    </div>
  );
}
