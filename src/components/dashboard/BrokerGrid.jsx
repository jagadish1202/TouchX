import React from 'react';
import { useNavigate } from 'react-router-dom';
import BrokerCard from './BrokerCard';

export default function BrokerGrid({ brokersList, dataApiBrokerNames, touchxDataBrokerNames, normalizeName, onAddBroker, onRefresh, onConnectBroker, onGenerateToken, onDhanGenerateConsent, onZerodhaGenerateLoginUrl, onAngelOneGenerateLoginUrl, onUpstoxGenerateLoginUrl, onAliceBlueGenerateLoginUrl, onFyersGenerateLoginUrl, onGrowwGenerateLoginUrl, onGrowwGenerateSession, onZebuGenerateLoginUrl, onFivePaisaGenerateLoginUrl, onKotakNeoGenerateLoginUrl, triggerToast }) {
  const navigate = useNavigate();
  const [isBlinking, setIsBlinking] = React.useState(false);

  const dataApiConnectedRef = React.useRef(null);
  const dataApiNonConnectedRef = React.useRef(null);
  const touchxConnectedRef = React.useRef(null);
  const touchxNonConnectedRef = React.useRef(null);

  const handleScroll = (ref, direction) => {
    if (ref.current) {
      const scrollAmount = direction === 'left' ? -280 : 280;
      ref.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  // Categorize brokers by type
  const categorize = (broker) => {
    const n = normalizeName(broker.name);
    if (dataApiBrokerNames.includes(n)) return 'dataApi';
    if (touchxDataBrokerNames.includes(n)) return 'touchxData';
    return 'dataApi'; // fallback
  };

  const dataApiBrokers = brokersList.filter(b => categorize(b) === 'dataApi');
  const touchxDataBrokersList = brokersList.filter(b => categorize(b) === 'touchxData');

  const dataApiConnected = dataApiBrokers.filter(b => b.isConnected);
  const dataApiNonConnected = dataApiBrokers.filter(b => !b.isConnected);
  const touchxConnected = touchxDataBrokersList.filter(b => b.isConnected);
  const touchxNonConnected = touchxDataBrokersList.filter(b => !b.isConnected);

  // Reusable broker card renderer
  const renderBrokerCard = (broker, isConnectedSection) => (
    <BrokerCard
      name={broker.name}
      isConnected={broker.isConnected}
      onConnect={() => onConnectBroker(broker.id)}
      accountTag={broker.brokerDetails?.accountTag}
      status={broker.brokerDetails?.status}
      {...(isConnectedSection && broker.brokerDetails ? {
        brokerDetails: broker.brokerDetails,
        onGenerateToken,
        onDhanGenerateConsent,
        onZerodhaGenerateLoginUrl,
        onAngelOneGenerateLoginUrl,
        onUpstoxGenerateLoginUrl,
        onAliceBlueGenerateLoginUrl,
        onFyersGenerateLoginUrl,
        onGrowwGenerateLoginUrl,
        onGrowwGenerateSession,
        onZebuGenerateLoginUrl,
        onFivePaisaGenerateLoginUrl,
        onKotakNeoGenerateLoginUrl,
        onStartTerminal: () => setIsBlinking(true),
        triggerToast
      } : {})}
    />
  );

  // Helper to render sliding slider section
  const renderSliderSection = (title, badgeText, badgeColorClass, badgeTextClass, list, isConnectedSection, sliderRef) => {
    if (list.length === 0) return null;

    return (
      <div className="mb-3" style={{ position: 'relative' }}>
        <div className="d-flex align-items-center gap-2 mb-2">
          <span className={`d-inline-block rounded-circle bg-${badgeColorClass}`} style={{ width: '7px', height: '7px', boxShadow: badgeColorClass === 'success' ? '0 0 6px rgba(40, 167, 69, 0.5)' : 'none' }}></span>
          <span className="fw-semibold text-secondary" style={{ fontSize: '0.78rem', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            {title}
          </span>
          <span className={`badge ${badgeTextClass} border px-2 rounded-pill`} style={{ fontSize: '0.68rem' }}>
            {badgeText}
          </span>
        </div>

        <div className="broker-slider-container">
          {/* Left Arrow Button */}
          {list.length > 4 && (
            <button
              className="broker-slider-arrow broker-slider-arrow-left"
              onClick={() => handleScroll(sliderRef, 'left')}
            >
              <i className="fa-solid fa-chevron-left"></i>
            </button>
          )}

          {/* Flex Slider */}
          <div className="broker-slider" ref={sliderRef}>
            {list.map(broker => (
              <div className="broker-slider-item" key={broker.id}>
                {renderBrokerCard(broker, isConnectedSection)}
              </div>
            ))}
          </div>

          {/* Right Arrow Button */}
          {list.length > 4 && (
            <button
              className="broker-slider-arrow broker-slider-arrow-right"
              onClick={() => handleScroll(sliderRef, 'right')}
            >
              <i className="fa-solid fa-chevron-right"></i>
            </button>
          )}
        </div>
      </div>
    );
  };

  // Render a category section with connected + non-connected sub-sections
  const renderCategorySection = (title, subtitle, icon, accentColor, connectedList, nonConnectedList, totalCount, connectedRef, nonConnectedRef) => (
    <div
      className="card p-3 p-sm-4"
      style={{
        backgroundColor: 'var(--bg-white)',
        borderRadius: '16px',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)',
        border: '1px solid var(--border)'
      }}
    >
      {/* Section Header */}
      <div className="d-flex align-items-center gap-2 mb-3">
        <div
          className="d-flex align-items-center justify-content-center"
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '8px',
            backgroundColor: `${accentColor}15`,
            color: accentColor,
            fontSize: '14px'
          }}
        >
          <i className={`fa-solid ${icon}`}></i>
        </div>
        <div>
          <h5
            className="fw-bold mb-0"
            style={{
              color: 'var(--text-dark)',
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: '1.1rem',
              letterSpacing: '-0.01em'
            }}
          >
            {title}
          </h5>
          {subtitle && (
            <span className="text-muted" style={{ fontSize: '0.75rem' }}>
              {subtitle}
            </span>
          )}
        </div>
        <span
          className="badge rounded-pill ms-auto"
          style={{
            backgroundColor: `${accentColor}15`,
            color: accentColor,
            fontSize: '0.72rem',
            fontWeight: '600',
            padding: '4px 10px'
          }}
        >
          {totalCount} Brokers
        </span>
      </div>

      {/* Connected sub-section */}
      {renderSliderSection(
        'Connected',
        `${connectedList.filter(b => b.brokerDetails?.status === 'active').length} Active`,
        'success',
        'bg-success-subtle text-success border-success-subtle',
        connectedList,
        true,
        connectedRef
      )}

      {/* Divider between connected and non-connected */}
      {connectedList.length > 0 && nonConnectedList.length > 0 && (
        <div style={{ borderTop: '1px dashed var(--border)', margin: '4px 0 16px 0' }}></div>
      )}

      {/* Non-connected sub-section */}
      {renderSliderSection(
        'Get Connected',
        `${nonConnectedList.length} Available`,
        'secondary opacity-50',
        'bg-light text-secondary',
        nonConnectedList,
        false,
        nonConnectedRef
      )}
    </div>
  );

  return (
    <div className="d-flex flex-column gap-3">
      <style dangerouslySetInnerHTML={{
        __html: `
        .broker-slider-container {
          position: relative;
          width: 100%;
        }

        .broker-slider {
          display: flex;
          overflow-x: auto;
          scroll-behavior: smooth;
          gap: 16px;
          padding: 40px 8px 160px 8px;
          margin: -40px -8px -160px -8px;
          -ms-overflow-style: none;
          scrollbar-width: none;
        }

        .broker-slider::-webkit-scrollbar {
          display: none;
        }

        .broker-slider-item {
          flex: 0 0 230px;
          width: 230px;
        }

        .broker-slider-arrow {
          position: absolute;
          top: 72px;
          transform: translateY(-50%);
          width: 38px;
          height: 38px;
          border-radius: 50%;
          background-color: var(--bg-white);
          border: 1.5px solid var(--border);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--text-dark);
          cursor: pointer;
          z-index: 200;
          opacity: 0;
          pointer-events: none;
          transition: all 0.25s ease;
        }

        .broker-slider-container:hover .broker-slider-arrow {
          opacity: 1;
          pointer-events: auto;
        }

        .broker-slider-arrow:hover {
          background-color: var(--primary) !important;
          color: white !important;
          border-color: var(--primary) !important;
          transform: translateY(-50%) scale(1.1) !important;
        }

        .broker-slider-arrow-left {
          left: -16px;
        }

        .broker-slider-arrow-right {
          right: -16px;
        }

        @keyframes button-blink-glow {
          0% { box-shadow: 0 0 0 0 rgba(0, 128, 128, 0.4); border-color: var(--primary); }
          50% { box-shadow: 0 0 15px rgba(0, 128, 128, 0.7); border-color: var(--primary); }
          100% { box-shadow: 0 0 0 0 rgba(0, 128, 128, 0); border-color: var(--primary); }
        }
        .btn-blinking {
          animation: button-blink-glow 1.4s infinite ease-in-out;
          background-color: var(--primary) !important;
          color: white !important;
          border-color: var(--primary) !important;
        }
      ` }} />

      {/* Top Action Bar */}
      <div
        className="card p-3 p-sm-4"
        style={{
          backgroundColor: 'var(--bg-white)',
          borderRadius: '16px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)',
          border: '1px solid var(--border)'
        }}
      >
        <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3">
          {/* Title and Buttons Group */}
          <div className="d-flex flex-wrap align-items-center gap-2 gap-sm-3 w-100 w-md-auto">
            <h3
              className="fw-bold mb-0 me-2"
              style={{
                color: 'var(--text-dark)',
                fontFamily: "'Space Grotesk', sans-serif",
                fontSize: '1.75rem',
                letterSpacing: '-0.02em'
              }}
            >
              Brokers
            </h3>

            <div className="d-flex gap-2">
              {/* Refresh Button */}
              <button
                onClick={onRefresh}
                className="btn d-inline-flex align-items-center gap-2 px-3 py-2 fw-bold"
                style={{
                  backgroundColor: 'var(--bg-white)',
                  color: 'var(--text-dark)',
                  border: '1.5px solid var(--primary)',
                  borderRadius: '6px',
                  fontSize: '0.95rem',
                  transition: 'all 0.2s ease'
                }}
              >
                <i className="fa-solid fa-arrows-rotate"></i>
                Refresh
              </button>

              {/* Add Broker Button */}
              <button
                onClick={onAddBroker}
                className="btn d-inline-flex align-items-center gap-2 px-3 py-2 fw-bold text-white"
                style={{
                  backgroundColor: 'var(--primary)',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.95rem',
                  transition: 'all 0.2s ease'
                }}
              >
                <i className="fa-solid fa-plus"></i>
                Add Broker
              </button>
            </div>
          </div>

          {/* Right-Aligned Navigation Buttons */}
          <div className="w-100 w-md-auto d-flex justify-content-start justify-content-md-end gap-2">
            {/* Algo TouchX Button */}
            <button
              onClick={() => {
                window.open('/algo-touchx', '_blank');
              }}
              className="btn d-inline-flex align-items-center gap-2 fw-bold px-3 py-2"
              style={{
                backgroundColor: 'var(--bg-light)',
                color: 'var(--text-dark)',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                fontSize: '0.95rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
              }}
            >
              <i className="fa-solid fa-gears"></i>
              AlgoTouchX
            </button>

            {/* Paper Trading Button: Opens the terminal in mock trading mode with live market data */}
            <button
              onClick={() => {
                const url = window.location.origin + '/terminal?mode=paper';
                const width = 1300;
                const height = 750;
                const left = Math.max(0, (window.screen.width - width) / 2);
                const top = Math.max(0, (window.screen.height - height) / 2);
                const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes,status=no,toolbar=no,menubar=no,location=no`;
                const newWin = window.open(url, '_blank', features);
                if (!newWin || newWin.closed || typeof newWin.closed === 'undefined') {
                  // Fallback to in-app navigation if popup blocker is active
                  navigate('/terminal?mode=paper');
                } else {
                  newWin.focus();
                }
              }}
              className="btn d-inline-flex align-items-center gap-2 fw-bold px-3 py-2"
              style={{
                backgroundColor: 'var(--bg-light)',
                color: 'var(--text-dark)',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                fontSize: '0.95rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
              }}
            >
              <i className="fa-solid fa-graduation-cap"></i>
              Paper Trading
            </button>

            {/* Touch X Window Button */}
            <button
              onClick={() => {
                setIsBlinking(false);
                const url = window.location.origin + '/terminal';
                const width = 1300;
                const height = 750;
                const left = Math.max(0, (window.screen.width - width) / 2);
                const top = Math.max(0, (window.screen.height - height) / 2);
                const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes,status=no,toolbar=no,menubar=no,location=no`;
                const newWin = window.open(url, '_blank', features);
                if (!newWin || newWin.closed || typeof newWin.closed === 'undefined') {
                  navigate('/terminal');
                } else {
                  newWin.focus();
                }
              }}
              className={`btn d-inline-flex align-items-center gap-2 fw-bold px-3 py-2 ${isBlinking ? 'btn-blinking' : ''}`}
              style={{
                backgroundColor: isBlinking ? 'var(--primary)' : 'var(--bg-light)',
                color: isBlinking ? 'white' : 'var(--text-dark)',
                border: isBlinking ? '1px solid var(--primary)' : '1px solid var(--border)',
                borderRadius: '6px',
                fontSize: '0.95rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
                transition: 'all 0.3s ease'
              }}
            >
              <i className="fa-solid fa-arrow-up-right-from-square"></i>
              TouchX Trade Window
            </button>
          </div>
        </div>
      </div>

      {/* Section 1: Data API Given Brokers */}
      {renderCategorySection(
        'Broker-Integrated Market Data',
        null,
        'fa-database',
        '#6366F1',
        dataApiConnected,
        dataApiNonConnected,
        dataApiBrokers.length,
        dataApiConnectedRef,
        dataApiNonConnectedRef
      )}

      {/* Section 2: TouchX Data Using Brokers */}
      {renderCategorySection(
        'TouchX Unified Trading Data Feed',
        null,
        'fa-bolt',
        '#F59E0B',
        touchxConnected,
        touchxNonConnected,
        touchxDataBrokersList.length,
        touchxConnectedRef,
        touchxNonConnectedRef
      )}
    </div>
  );
}

