import React, { useState, useEffect } from 'react';
import HeroSection from '../../../components/algo-touchx/components/landing/HeroSection';
import TickerStatusBar from '../../../components/algo-touchx/components/landing/TickerStatusBar';
import FeaturesSection from '../../../components/algo-touchx/components/landing/FeaturesSection';
import BacktestPlayground from '../../../components/algo-touchx/components/landing/BacktestPlayground';
import PricingSection from '../../../components/algo-touchx/components/landing/PricingSection';
import TestimonialsSection from '../../../components/algo-touchx/components/landing/TestimonialsSection';
import CtaSection from '../../../components/algo-touchx/components/landing/CtaSection';

export default function LandingPage({ setCurrentPage, user }) {
  // Backtester Playground State
  const [selectedStrategy, setSelectedStrategy] = useState('macd');
  const [selectedAsset, setSelectedAsset] = useState('nifty');
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationProgress, setSimulationProgress] = useState(0);
  const [simulationDone, setSimulationDone] = useState(false);
  const [tickerPrices, setTickerPrices] = useState({
    "nse: nifty": { price: 23169.20, change: -1.15, isUp: false },
    "nse: banknifty": { price: 49850.50, change: 0.75, isUp: true },
    "bse: sensex": { price: 76210.40, change: 0.84, isUp: true },
    gold: { price: 2342.53, change: -0.24, isUp: false },
    "natural gas": { price: 212.50, change: 1.45, isUp: true }
  });

  // Ticker price fluctuations simulation
  useEffect(() => {
    const interval = setInterval(() => {
      setTickerPrices(prev => {
        const next = { ...prev };
        Object.keys(next).forEach(key => {
          const item = next[key];
          const delta = (Math.random() - 0.48) * (item.price * 0.001);
          const newPrice = item.price + delta;
          next[key] = {
            price: Number(newPrice.toFixed(2)),
            change: Number((item.change + (delta > 0 ? 0.02 : -0.02)).toFixed(2)),
            isUp: delta > 0
          };
        });
        return next;
      });
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleStartSim = () => {
    setIsSimulating(true);
    setSimulationDone(false);
    setSimulationProgress(0);

    const interval = setInterval(() => {
      setSimulationProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsSimulating(false);
          setSimulationDone(true);
          return 100;
        }
        return prev + 5;
      });
    }, 80);
  };

  const getSimResults = () => {
    const results = {
      macd: {
        nifty: { profit: '+28.4%', winRate: '72%', drawDown: '-4.2%', sharpe: '2.42', chartPoints: '20,80 50,75 80,68 110,72 140,55 170,48 200,32 230,22 260,35 290,15 320,10 350,18 380,5' },
        btc: { profit: '+54.8%', winRate: '64%', drawDown: '-12.8%', sharpe: '1.98', chartPoints: '20,85 50,68 80,72 110,60 140,48 170,55 200,30 230,42 260,25 290,32 320,12 350,22 380,2' },
        aapl: { profit: '+19.6%', winRate: '68%', drawDown: '-3.1%', sharpe: '2.15', chartPoints: '20,82 50,80 80,75 110,78 140,65 170,60 200,52 230,48 260,42 290,38 320,25 350,30 380,18' }
      },
      rsi: {
        nifty: { profit: '+14.2%', winRate: '76%', drawDown: '-2.8%', sharpe: '2.64', chartPoints: '20,80 50,82 80,78 110,70 140,68 170,62 200,55 230,48 260,52 290,45 320,38 350,32 380,28' },
        btc: { profit: '+38.2%', winRate: '58%', drawDown: '-9.5%', sharpe: '1.68', chartPoints: '20,90 50,82 80,78 110,85 140,70 170,58 200,62 230,45 260,40 290,32 320,35 350,22 380,15' },
        aapl: { profit: '+22.8%', winRate: '70%', drawDown: '-3.5%', sharpe: '2.31', chartPoints: '20,85 50,80 80,72 110,70 140,62 170,65 200,48 230,50 260,42 290,38 320,30 350,28 380,20' }
      },
      breakout: {
        nifty: { profit: '+36.7%', winRate: '62%', drawDown: '-6.8%', sharpe: '2.08', chartPoints: '20,80 50,78 80,82 110,72 140,60 170,64 200,42 230,35 260,28 290,30 320,18 350,22 380,8' },
        btc: { profit: '+82.4%', winRate: '55%', drawDown: '-18.4%', sharpe: '1.82', chartPoints: '20,85 50,90 80,78 110,82 140,65 170,52 200,48 230,55 260,25 290,32 320,12 350,18 380,1' },
        aapl: { profit: '+26.5%', winRate: '61%', drawDown: '-4.9%', sharpe: '2.22', chartPoints: '20,80 50,82 80,75 110,78 140,68 170,62 200,55 230,48 260,52 290,40 320,35 350,30 380,22' }
      }
    };
    return results[selectedStrategy][selectedAsset];
  };

  const currentResult = getSimResults();

  return (
    <div style={{ 
      position: 'relative', 
      overflow: 'hidden',
      background: 'radial-gradient(circle at 50% 30%, #012b30 0%, #050c1a 100%)'
    }}>
      {/* Fine grid overlay */}
      <div className="bg-grid"></div>

      {/* Scanline texture */}
      <div className="scanlines"></div>

      {/* Glow Effects */}
      <div className="glow-bg glow-primary"></div>
      <div className="glow-bg glow-secondary"></div>

      {/* --- HERO SECTION --- */}
      <HeroSection user={user} setCurrentPage={setCurrentPage} />

      {/* --- LIVE STATS TICKER --- */}
      <TickerStatusBar tickerPrices={tickerPrices} />

      {/* --- FEATURES GRID --- */}
      <FeaturesSection />

      {/* --- INTERACTIVE BACKTEST PLAYGROUND --- */}
      <BacktestPlayground
        selectedStrategy={selectedStrategy}
        setSelectedStrategy={setSelectedStrategy}
        selectedAsset={selectedAsset}
        setSelectedAsset={setSelectedAsset}
        isSimulating={isSimulating}
        simulationProgress={simulationProgress}
        simulationDone={simulationDone}
        currentResult={currentResult}
        onStartSim={handleStartSim}
      />

      {/* --- PRICING SECTION --- */}
      <PricingSection setCurrentPage={setCurrentPage} />

      {/* --- TESTIMONIALS SECTION --- */}
      <TestimonialsSection />

      {/* --- CTA SECTION --- */}
      <CtaSection setCurrentPage={setCurrentPage} />

      {/* Responsive styles */}
      <style>{`
        @media (min-width: 768px) {
          .hero-grid {
            grid-template-columns: 1.2fr 1fr !important;
          }
          .features-grid-layout {
            grid-template-columns: repeat(2, 1fr) !important;
          }
          .playground-grid {
            grid-template-columns: 1fr 1.3fr !important;
          }
          .pricing-grid {
            grid-template-columns: repeat(3, 1fr) !important;
          }
          .testimonials-grid {
            grid-template-columns: repeat(3, 1fr) !important;
          }
        }
      `}</style>
    </div>
  );
}
