import React from 'react';
import LandingNavbar from '../components/landing/LandingNavbar';
import LandingHero from '../components/landing/LandingHero';
import LandingFeatures from '../components/landing/LandingFeatures';
import FreedomCenterSection from '../components/landing/FreedomCenterSection';
import LandingRat from '../components/landing/LandingRat';
import LandingPricing from '../components/landing/LandingPricing';
import LandingContact from '../components/landing/LandingContact';
import LandingFooter from '../components/landing/LandingFooter';
import heroBg from '../assets/images/landing_hero_bg.png';

export default function IndexPage() {
  const theme = 'dark';
  const bgRef = React.useRef(null);

  React.useEffect(() => {
    document.body.classList.add('theme-dark');
    document.body.classList.remove('theme-light');
    document.documentElement.classList.add('snap-enabled');
    localStorage.setItem('touchx_global_theme', 'dark');

    const handleScroll = () => {
      if (bgRef.current) {
        bgRef.current.style.transform = `translate3d(0, ${-window.scrollY * 0.15}px, 0)`;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      document.documentElement.classList.remove('snap-enabled');
    };
  }, []);

  return (
    <div className="min-vh-screen position-relative" style={{ backgroundColor: '#07090e', color: 'var(--text-medium)', transition: 'background-color 0.8s ease, color 0.8s ease' }}>
      <div
        ref={bgRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '130vh', // Extra height to cover scrolling displacement
          zIndex: 0,
          background: `linear-gradient(180deg, rgba(7, 9, 14, 0.45) 0%, rgba(7, 9, 14, 0.85) 100%), url(${heroBg}) no-repeat`,
          backgroundSize: 'cover',
          backgroundPosition: 'center top',
          pointerEvents: 'none',
          transition: 'background-color 0.8s ease',
          willChange: 'transform'
        }}
      />
      <LandingNavbar theme={theme} />
      <FreedomCenterSection theme={theme} />
      <LandingHero theme={theme} />
      <LandingFeatures theme={theme} />
      <LandingRat theme={theme} />
      <LandingPricing theme={theme} />
      <LandingFooter />
    </div>
  );
}
