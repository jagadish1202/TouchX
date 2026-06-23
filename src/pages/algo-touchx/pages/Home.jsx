import React, { useState, useEffect } from 'react';
import DashboardHeader from '../../../components/algo-touchx/components/dashboard/DashboardHeader';
import StatsGrid from '../../../components/algo-touchx/components/dashboard/StatsGrid';
import PositionsTable from '../../../components/algo-touchx/components/dashboard/PositionsTable';
import EventConsole from '../../../components/algo-touchx/components/dashboard/EventConsole';
import SandboxAlert from '../../../components/algo-touchx/components/dashboard/SandboxAlert';

export default function Home({ user, setCurrentPage }) {
  // Start with default empty states as requested (no mock values)
  const [positions, setPositions] = useState([]);
  const [totalBalance, setTotalBalance] = useState(0.00);
  const [pnlToday, setPnlToday] = useState(0.00);
  const [activeStrategies, setActiveStrategies] = useState(0);

  const [logs, setLogs] = useState(() => [
    { time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }), text: 'Engine initialized. System ready.', status: 'success' }
  ]);

  // Live Position price updates (simulated websocket feed)
  useEffect(() => {
    if (positions.length === 0) return;
    const interval = setInterval(() => {
      setPositions(prev => prev.map(pos => {
        // Minor LTP change
        const changePercent = (Math.random() - 0.49) * 0.001; // slightly upward bias
        const newLtp = pos.ltp * (1 + changePercent);

        const positionPnl = pos.type === 'BUY'
          ? (newLtp - pos.entry) * Number(pos.qty)
          : (pos.entry - newLtp) * Number(pos.qty);

        return {
          ...pos,
          ltp: Number(newLtp.toFixed(2)),
          pnl: Number(positionPnl.toFixed(2))
        };
      }));

      // Add occasional tick log
      if (Math.random() < 0.15) {
        setLogs(prev => [
          {
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            text: `Market tick received for ${Math.random() > 0.5 ? 'NIFTY 50' : 'BANKNIFTY'}. Feed latency 12ms.`,
            status: 'normal'
          },
          ...prev.slice(0, 14) // Keep log limit reasonable
        ]);
      }

    }, 2000);

    return () => clearInterval(interval);
  }, [positions.length]);

  // Update total metrics based on positions PnL
  useEffect(() => {
    if (positions.length === 0) {
      setPnlToday(0.00);
      setTotalBalance(0.00);
      return;
    }
    const sumPnl = positions.reduce((acc, pos) => acc + pos.pnl, 0);
    setPnlToday(Number(sumPnl.toFixed(2)));
    setTotalBalance(Number((100000 + sumPnl).toFixed(2)));
  }, [positions]);

  const handleRefresh = () => {
    // Add event log on refresh
    setLogs(prev => [
      {
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        text: 'Manual data synchronization triggered by user.',
        status: 'warn'
      },
      ...prev
    ]);
  };

  const handleClearLogs = () => {
    setLogs([]);
  };

  return (
    <div style={{ padding: '24px 24px 80px 24px', maxWidth: '1200px', margin: '0 auto', textAlign: 'left' }}>
      
      {/* Dashboard Header */}
      <DashboardHeader user={user} onRefresh={handleRefresh} />

      {/* Grid Cards Stats */}
      <StatsGrid 
        totalBalance={totalBalance} 
        pnlToday={pnlToday} 
        activeStrategies={activeStrategies} 
        setCurrentPage={setCurrentPage} 
      />

      {/* Main Dashboard Section Split */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '32px' }} className="main-dash-split">
        {/* Open Positions Table */}
        <PositionsTable positions={positions} />

        {/* System Activity Logs */}
        <div>
          <EventConsole logs={logs} onClearLogs={handleClearLogs} />
          {/* Sandbox alert */}
          <SandboxAlert setCurrentPage={setCurrentPage} />
        </div>
      </div>

      <style>{`
        @media (min-width: 768px) {
          .stats-grid {
            grid-template-columns: repeat(3, 1fr) !important;
          }
          .main-dash-split {
            grid-template-columns: 1.3fr 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}

