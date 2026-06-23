import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function BrokerLeftPanel({ selectedBroker }) {
  const navigate = useNavigate();

  // Define broker-specific setup instructions and video titles
  const brokerGuides = {
    Upstox: {
      title: "Upstox API Setup Tutorial",
      desc: "Learn how to generate API credentials from Upstox Developer Console. This video will guide you through the process of creating API keys and configuring your Upstox account for integration with TouchX.",
      videoLabel: "Upstox API Setup Tutorial Video"
    },
    Zerodha: {
      title: "Zerodha Kite Connect Setup",
      desc: "Step-by-step guide to set up Kite Connect API for Zerodha. Learn how to generate API keys, set permissions, and configure the redirect URL for seamless integration with TouchX.",
      videoLabel: "Zerodha Kite Connect Setup Video"
    },
    Dhan: {
      title: "Dhan Manual Token Setup",
      desc: "Dhan requires manual token entry from their developer console. After adding your broker, you'll be guided to enter your Trading Access Token manually. Visit web.dhan.co to generate your tokens.",
      videoLabel: "Dhan Setup Guide Video"
    },
    AngelOne: {
      title: "Angel One Setup",
      desc: "Step-by-step guide to set up Angel One SmartAPI. Learn how to generate API keys, set permissions, and configure the redirect URL for seamless integration with TouchX.",
      videoLabel: "Angel One Setup Video"
    },
    Fyers: {
      title: "Fyers Setup",
      desc: "Step-by-step guide to set up Fyers API. Learn how to generate API keys, set permissions, and configure the redirect URL for seamless integration with TouchX.",
      videoLabel: "Fyers Setup Video"
    },
    ALICE_BLUE: {
      title: "Alice Blue Setup",
      desc: "Step-by-step guide to set up Alice Blue API and configure the redirect URL for TouchX.",
      videoLabel: "Alice Blue Setup Video"
    },
    Groww: {
      title: "Groww Setup",
      desc: "Step-by-step guide to set up for Groww. Learn how to generate API keys, set permissions, and configure the redirect URL for seamless integration with TouchX.",
      videoLabel: "Groww Setup Video"
    },
    FivePaisa: {
      title: "5 Paisa Setup",
      desc: "Step-by-step guide to set up for 5 Paisa. Learn how to generate API keys, set permissions, and configure the redirect URL for seamless integration with TouchX.",
      videoLabel: "5 Paisa Setup Video"
    },
    MotilalOswal: {
      title: "Motilal Oswal Setup",
      desc: "Step-by-step guide to set up for Motilal Oswal. Learn how to generate API keys, set permissions, and configure the redirect URL for seamless integration with TouchX.",
      videoLabel: "Motilal Oswal Setup Video"
    },
    KotakNeo: {
      title: "Kotak Neo Trade API Setup",
      desc: "Set up Kotak Neo Trade API for automated trading. Login to neo.kotaksecurities.com → Invest tab → Trade API card → Generate Application to get your Consumer Key. Register for TOTP and set your MPIN for session authentication.",
      videoLabel: "Kotak Neo API Setup Video"
    }
  };

  const currentGuide = brokerGuides[selectedBroker];

  return (
    <div 
      className="card border-0 p-4 h-100" 
      style={{ 
        backgroundColor: 'var(--bg-white)', 
        borderRadius: '16px',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow)'
      }}
    >
      <h2 
        className="fw-bold mb-2 text-center" 
        style={{ color: 'var(--text-dark)', fontSize: '1.8rem', fontFamily: 'Space Grotesk, sans-serif' }}
      >
        Connect Your Broker
      </h2>
      <p 
        className="text-center mb-4" 
        style={{ color: 'var(--text-light)', fontSize: '0.9rem', lineHeight: '1.5' }}
      >
        Securely link your trading account with TouchX to unlock powerful trading features and insights.
      </p>

      {/* Dynamic Video Section or Placeholder */}
      {currentGuide ? (
        <div 
          className="card border-0 mb-4 overflow-hidden shadow-sm"
          style={{ borderRadius: '12px', border: '1px solid var(--border)', backgroundColor: 'var(--bg-white)' }}
        >
          {/* Header */}
          <div 
            className="d-flex align-items-center gap-2 p-3" 
            style={{ backgroundColor: 'var(--bg-light)', borderBottom: '1px solid var(--border)' }}
          >
            <i className="fa-solid fa-circle-play fs-5" style={{ color: 'var(--primary)' }}></i>
            <h5 className="mb-0 fw-bold" style={{ fontSize: '0.95rem', fontFamily: 'Space Grotesk, sans-serif', color: 'var(--text-dark)' }}>
              {currentGuide.title}
            </h5>
          </div>
          
          {/* Video Placeholder */}
          <div 
            className="d-flex flex-column align-items-center justify-content-center p-4 text-center" 
            style={{ minHeight: '160px', backgroundColor: 'var(--bg-light)', opacity: 0.85 }}
          >
            <i className="fa-solid fa-video mb-2 fs-1" style={{ color: 'var(--text-light)' }}></i>
            <span className="fw-semibold small" style={{ color: 'var(--text-medium)' }}>{currentGuide.videoLabel}</span>
          </div>

          {/* Description */}
          <div 
            className="p-3 small" 
            style={{ color: 'var(--text-medium)', backgroundColor: 'var(--bg-white)', borderTop: '1px solid var(--border)', lineHeight: '1.5' }}
          >
            {currentGuide.desc}
          </div>
        </div>
      ) : (
        <div 
          className="card border-0 mb-4 p-4 text-center d-flex flex-column align-items-center justify-content-center"
          style={{ 
            borderRadius: '12px', 
            border: '1.5px dashed var(--border)', 
            backgroundColor: 'var(--bg-light)',
            minHeight: '220px'
          }}
        >
          <div 
            className="rounded-circle d-flex align-items-center justify-content-center mb-3"
            style={{ 
              width: '64px', height: '64px', 
              background: 'linear-gradient(135deg, var(--primary), #26a69a)',
              boxShadow: '0 4px 15px rgba(0,150,136,0.25)'
            }}
          >
            <i className="fa-solid fa-hand-pointer fs-3 text-white"></i>
          </div>
          <h5 className="fw-bold mb-1" style={{ fontFamily: 'Space Grotesk, sans-serif', color: 'var(--text-dark)' }}>
            Select a Broker
          </h5>
          <p className="small mb-0 px-3" style={{ color: 'var(--text-light)', lineHeight: '1.6', maxWidth: '320px' }}>
            Choose a stock broker from the dropdown menu on the right to view its setup video, redirect URLs, and tutorial instructions.
          </p>
        </div>
      )}

      {/* Steps List */}
      <div className="info-steps flex-grow-1">
        <div className="d-flex gap-3 mb-3 align-items-start">
          <div 
            className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white flex-shrink-0"
            style={{ width: '32px', height: '32px', backgroundColor: 'var(--primary)', fontSize: '0.9rem' }}
          >
            1
          </div>
          <div>
            <h5 className="fw-bold mb-1" style={{ color: 'var(--text-dark)', fontSize: '1rem', fontFamily: 'Space Grotesk, sans-serif' }}>
              Login to Your Broker
            </h5>
            <p className="mb-0 small" style={{ color: 'var(--text-light)', fontSize: '0.85rem' }}>
              Access your broker's API dashboard to generate API keys.
            </p>
          </div>
        </div>

        <div className="d-flex gap-3 mb-3 align-items-start">
          <div 
            className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white flex-shrink-0"
            style={{ width: '32px', height: '32px', backgroundColor: 'var(--primary)', fontSize: '0.9rem' }}
          >
            2
          </div>
          <div>
            <h5 className="fw-bold mb-1" style={{ color: 'var(--text-dark)', fontSize: '1rem', fontFamily: 'Space Grotesk, sans-serif' }}>
              Create API Credentials
            </h5>
            <p className="mb-0 small" style={{ color: 'var(--text-light)', fontSize: '0.85rem' }}>
              Generate API Key and Secret from your broker's platform.
            </p>
          </div>
        </div>

        <div className="d-flex gap-3 mb-4 align-items-start">
          <div 
            className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white flex-shrink-0"
            style={{ width: '32px', height: '32px', backgroundColor: 'var(--primary)', fontSize: '0.9rem' }}
          >
            3
          </div>
          <div>
            <h5 className="fw-bold mb-1" style={{ color: 'var(--text-dark)', fontSize: '1rem', fontFamily: 'Space Grotesk, sans-serif' }}>
              Enter Details
            </h5>
            <p className="mb-0 small" style={{ color: 'var(--text-light)', fontSize: '0.85rem' }}>
              Fill in the required information on the right form.
            </p>
          </div>
        </div>
      </div>

      <button 
        onClick={() => navigate('/dashboard')}
        className="btn btn-teal w-100 py-2.5 fw-bold"
        style={{ 
          borderRadius: '10px'
        }}
      >
        <i className="fa-solid fa-arrow-left me-2"></i>Go back to Dashboard
      </button>
    </div>
  );
}
