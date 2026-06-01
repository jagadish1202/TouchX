import React from 'react';
import LandingNavbar from '../components/landing/LandingNavbar';
import LandingHero from '../components/landing/LandingHero';
import LandingFeatures from '../components/landing/LandingFeatures';
import LandingPricing from '../components/landing/LandingPricing';
import LandingFooter from '../components/landing/LandingFooter';

export default function IndexPage() {
  const [theme, setTheme] = React.useState(() => {
    return localStorage.getItem('touchx_global_theme') || 'dark';
  });

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('touchx_global_theme', nextTheme);
    if (nextTheme === 'dark') {
      document.body.classList.add('theme-light');
      document.body.classList.remove('theme-dark');
    } else {
      document.body.classList.add('theme-dark');
      document.body.classList.remove('theme-light');
    }
  };

  React.useEffect(() => {
    if (theme === 'light') {
      document.body.classList.add('theme-light');
      document.body.classList.remove('theme-dark');
    } else {
      document.body.classList.add('theme-dark');
      document.body.classList.remove('theme-light');
    }
  }, [theme]);

  return (
    <div className="min-vh-screen" style={{ backgroundColor: 'var(--bg-light)', color: 'var(--text-medium)', transition: 'background-color 0.8s ease, color 0.8s ease' }}>
      <LandingNavbar theme={theme} onToggleTheme={toggleTheme} />
      <LandingHero theme={theme} />
      <LandingFeatures />
      <LandingPricing />
      <LandingFooter />
    </div>
  );
}
