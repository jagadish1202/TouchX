import React from 'react';
import HeroBadge from './hero/HeroBadge';
import HeroHeader from './hero/HeroHeader';
import FreedomSection from '../../components/landing/FreedomSection';
import HeroMockup from './hero/HeroMockup';
import HeroStats from './hero/HeroStats';

export default function LandingHero({ theme }) {
  const isDark = theme === 'dark';

  return (
    <header id="about-us" className="pt-0 pb-5 px-3 position-relative overflow-hidden" style={{ background: 'transparent' }}>
      <div className="container pt-0 pb-4">
        {/* Upper Centered Section: Text content, no indices container */}
        <div className="row justify-content-center text-center mb-5 pb-4">
          <div className="col-lg-10 d-flex flex-column align-items-center">
            <HeroBadge />
            <HeroHeader isDark={isDark} />
            <div className="mt-5 pt-4 w-100">
              <FreedomSection theme={theme} />
            </div>
          </div>
        </div>

        {/* Lower Section: Centered Screen Mockup & Horizontal Stats Underneath */}
        <HeroMockup />
        <HeroStats isDark={isDark} />
      </div>
    </header>
  );
}
