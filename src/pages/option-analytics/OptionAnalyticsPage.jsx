import React, { useState, useMemo, useCallback, useRef } from 'react';
import { getFallbackExpiriesList } from '../../utils/market';
import { generateAnalyticsData } from '../../utils/analyticsDataGenerator';

// Layout Components
import AnalyticsSidebar from '../../components/option-analytics/AnalyticsSidebar';
import AnalyticsTopbar from '../../components/option-analytics/AnalyticsTopbar';

// Analytics Components
import SummaryCards from '../../components/option-analytics/SummaryCards';
import OIAnalysisChart from '../../components/option-analytics/OIAnalysisChart';
import OIChangeChart from '../../components/option-analytics/OIChangeChart';
import GreeksHeatmap from '../../components/option-analytics/GreeksHeatmap';
import IVSkewChart from '../../components/option-analytics/IVSkewChart';
import PayoffDiagram from '../../components/option-analytics/PayoffDiagram';
import PCRTrendChart from '../../components/option-analytics/PCRTrendChart';

export default function OptionAnalyticsPage() {
  const fallbackExpiries = getFallbackExpiriesList();

  const [symbol, setSymbol] = useState('NIFTY');
  const [expiry, setExpiry] = useState(fallbackExpiries[0] || '');
  const [expiries] = useState(fallbackExpiries);
  const [activeSection, setActiveSection] = useState('oi-analysis');

  // Section refs for scroll-to
  const sectionRefs = useRef({});

  // Force light theme on this page
  React.useEffect(() => {
    const originalTheme = localStorage.getItem('touchx_global_theme') || 'light';

    document.body.classList.add('theme-light');
    document.body.classList.remove('theme-dark');

    return () => {
      if (originalTheme === 'dark') {
        document.body.classList.add('theme-dark');
        document.body.classList.remove('theme-light');
      } else {
        document.body.classList.add('theme-light');
        document.body.classList.remove('theme-dark');
      }
    };
  }, []);

  // Generate analytics data whenever symbol/expiry changes
  const analyticsData = useMemo(() => {
    return generateAnalyticsData(symbol, expiry);
  }, [symbol, expiry]);

  const handleSectionClick = useCallback((section) => {
    setActiveSection(section);
    const el = sectionRefs.current[section];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const setSectionRef = useCallback((section) => (el) => {
    sectionRefs.current[section] = el;
  }, []);

  // Read query params on mount
  React.useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const paramSymbol = searchParams.get('symbol');
    const paramSection = searchParams.get('section');

    if (paramSymbol) {
      setSymbol(paramSymbol);
    }
    if (paramSection) {
      const timer = setTimeout(() => {
        handleSectionClick(paramSection);
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [handleSectionClick]);

  return (
    <div className="analytics-shell">
      {/* Sidebar */}
      <AnalyticsSidebar
        activeSection={activeSection}
        onSectionClick={handleSectionClick}
      />

      {/* Main Area */}
      <div className="analytics-main">
        {/* Top Header Bar */}
        <AnalyticsTopbar
          symbol={symbol}
          expiry={expiry}
          expiries={expiries}
          onSymbolChange={setSymbol}
          onExpiryChange={setExpiry}
        />

        {/* Content */}
        <div className="option-analytics-page">
          {/* Summary Metric Cards */}
          <SummaryCards data={analyticsData} />

          {/* OI Analysis — Full Width */}
          <div ref={setSectionRef('oi-analysis')}>
            <OIAnalysisChart oiData={analyticsData.oiData} />
          </div>

          {/* Two-Column: OI Change + IV Skew */}
          <div className="analytics-grid-2col">
            <div ref={setSectionRef('oi-change')}>
              <OIChangeChart oiData={analyticsData.oiData} />
            </div>
            <div ref={setSectionRef('iv-skew')}>
              <IVSkewChart oiData={analyticsData.oiData} />
            </div>
          </div>

          {/* Two-Column: Greeks Heatmap + PCR Trend */}
          <div className="analytics-grid-2col">
            <div ref={setSectionRef('greeks')}>
              <GreeksHeatmap oiData={analyticsData.oiData} />
            </div>
            <div ref={setSectionRef('pcr-trend')}>
              <PCRTrendChart pcrTrend={analyticsData.pcrTrend} />
            </div>
          </div>

          {/* Payoff Diagram — Full Width */}
          <div ref={setSectionRef('payoff')}>
            <PayoffDiagram
              spotPrice={analyticsData.spotPrice}
              atmStrike={analyticsData.atmStrike}
              step={analyticsData.step}
              oiData={analyticsData.oiData}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
