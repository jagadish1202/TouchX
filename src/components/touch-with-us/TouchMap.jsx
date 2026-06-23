import React, { useState, useEffect } from 'react';

export default function TouchMap() {
  const [times, setTimes] = useState({
    Mumbai: '',
    Singapore: '',
    London: '',
    NewYork: ''
  });

  useEffect(() => {
    const updateTimes = () => {
      const getLocaleTime = (tz) => {
        return new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true
        }).format(new Date());
      };

      setTimes({
        Mumbai: getLocaleTime('Asia/Kolkata'),
        Singapore: getLocaleTime('Asia/Singapore'),
        London: getLocaleTime('Europe/London'),
        NewYork: getLocaleTime('America/New_York')
      });
    };

    updateTimes();
    const interval = setInterval(updateTimes, 1000);
    return () => clearInterval(interval);
  }, []);

  const offices = [
    {
      city: 'Mumbai',
      country: 'India',
      tzName: 'IST (UTC +5:30)',
      currentTime: times.Mumbai,
      role: 'Corporate Headquarters',
      address: 'Adcaps Fincub Future, Bandra Kurla Complex, Mumbai, MH, 400051',
      coords: '19.0760° N, 72.8777° E'
    },
    {
      city: 'Singapore',
      country: 'Singapore',
      tzName: 'SGT (UTC +8:00)',
      currentTime: times.Singapore,
      role: 'Core Routing & Data Hub',
      address: 'Marina Bay Financial Centre, 10 Marina Blvd, Singapore, 018983',
      coords: '1.3521° N, 103.8198° E'
    },
    {
      city: 'London',
      country: 'United Kingdom',
      tzName: 'BST (UTC +1:00)',
      currentTime: times.London,
      role: 'European Sales & Clearing',
      address: 'One Canada Square, Canary Wharf, London, E14 5AB',
      coords: '51.5074° N, 0.1278° W'
    },
    {
      city: 'New York',
      country: 'United States',
      tzName: 'EDT (UTC -4:00)',
      currentTime: times.NewYork,
      role: 'Institutional Sales Desk',
      address: '30 Hudson Yards, Suite 72A, New York, NY, 10001',
      coords: '40.7128° N, 74.0060° W'
    }
  ];

  return (
    <div className="py-5 position-relative">
      <div className="container">
        <div className="text-center mb-5 mx-auto" style={{ maxWidth: '650px' }}>
          <h3 className="fw-bold fs-2 text-white mb-3" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            Global Operations Centers
          </h3>
          <p className="small text-muted" style={{ fontSize: '14.5px', lineHeight: '1.6' }}>
            TouchXTrade runs on low-latency servers routed across the world's leading financial networks. Our operations staff spans multiple hemispheres to maintain continuous API connectivity.
          </p>
        </div>

        <div className="row g-4 justify-content-center">
          {offices.map((office) => (
            <div className="col-xl-3 col-md-6" key={office.city}>
              <div 
                className="p-4 text-start h-100 d-flex flex-column justify-content-between"
                style={{
                  backgroundColor: 'rgba(10, 13, 24, 0.4)',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255, 255, 255, 0.05)',
                  borderRadius: '20px',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.15)',
                  transition: 'all 0.3s ease'
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(16, 124, 130, 0.4)';
                  e.currentTarget.style.transform = 'translateY(-5px)';
                  e.currentTarget.style.boxShadow = '0 12px 30px rgba(16, 124, 130, 0.15)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.05)';
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = '0 8px 24px rgba(0, 0, 0, 0.15)';
                }}
              >
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                      <h4 className="mb-0 fw-bold text-white fs-5" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                        {office.city}
                      </h4>
                      <span className="text-muted small" style={{ fontSize: '11.5px' }}>{office.country}</span>
                    </div>
                    <div className="text-end">
                      <span className="badge px-2 py-1 rounded-pill small fw-semibold" style={{
                        backgroundColor: 'rgba(144, 206, 226, 0.15)',
                        color: '#90cee2',
                        fontSize: '9px',
                        letterSpacing: '0.5px'
                      }}>
                        {office.tzName.split(' ')[0]}
                      </span>
                    </div>
                  </div>

                  {/* Real-time Clock */}
                  <div className="my-3 py-2 px-3 rounded-3 d-flex align-items-center gap-2" style={{ backgroundColor: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.03)' }}>
                    <i className="fa-regular fa-clock" style={{ color: '#90cee2' }}></i>
                    <div className="font-monospace fw-bold text-white" style={{ fontSize: '15px', letterSpacing: '0.5px' }}>
                      {office.currentTime || 'Loading...'}
                    </div>
                  </div>

                  <div className="small fw-semibold mt-2.5 text-uppercase" style={{ color: '#90cee2', fontSize: '9.5px', letterSpacing: '0.8px' }}>
                    {office.role}
                  </div>
                  <p className="text-muted small mt-2 mb-0" style={{ fontSize: '12.5px', lineHeight: '1.5' }}>
                    {office.address}
                  </p>
                </div>

                <div className="mt-4 pt-3.5 border-top d-flex align-items-center justify-content-between text-muted" style={{ borderColor: 'rgba(255, 255, 255, 0.05)', fontSize: '11px' }}>
                  <span>GPS Coordinates</span>
                  <span className="font-monospace text-white">{office.coords}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
