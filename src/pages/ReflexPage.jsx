import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';

// Subcomponents
import MasterList from '../components/reflex/MasterList';
import FollowerList from '../components/reflex/FollowerList';
import RelationshipConfig from '../components/reflex/RelationshipConfig';
import RiskControls from '../components/reflex/RiskControls';
import SyncMonitor from '../components/reflex/SyncMonitor';
import ExecutionLogs from '../components/reflex/ExecutionLogs';
import ReflexHeader from '../components/reflex/ReflexHeader';
import ReflexTabs from '../components/reflex/ReflexTabs';
import ReflexOverview from '../components/reflex/ReflexOverview';

export default function ReflexPage() {
  const { brokers, fetchBrokers } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [emergencyStatus, setEmergencyStatus] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const forceRefresh = () => setRefreshTrigger(prev => prev + 1);

  useEffect(() => {
    fetchBrokers();
  }, []);

  const handleEmergencyStop = async () => {
    if (!window.confirm('EMERGENCY: Are you sure you want to pause all Reflex routing relationships instantly?')) return;
    try {
      const res = await api.post('/api/v1/copy-trading/emergency/stop', {});
      if (res.success) {
        setEmergencyStatus({ type: 'warning', message: 'All Reflex route connections have been paused.' });
        forceRefresh();
      }
    } catch (err) {
      setEmergencyStatus({ type: 'danger', message: err.message || 'Failed to trigger emergency stop.' });
    }
  };

  const handleEmergencySquareOff = async () => {
    if (!window.confirm('CRITICAL ACTION: Are you sure you want to square off all Reflex followers? This cannot be undone.')) return;
    try {
      const res = await api.post('/api/v1/copy-trading/emergency/square-off', {});
      if (res.success) {
        setEmergencyStatus({ type: 'danger', message: 'Emergency Square Off triggered for all active followers.' });
        forceRefresh();
      }
    } catch (err) {
      setEmergencyStatus({ type: 'danger', message: err.message || 'Failed to trigger emergency square off.' });
    }
  };

  return (
    <div className="container-fluid py-3 px-4">
      <ReflexHeader
        emergencyStatus={emergencyStatus}
        setEmergencyStatus={setEmergencyStatus}
        handleEmergencyStop={handleEmergencyStop}
        handleEmergencySquareOff={handleEmergencySquareOff}
      />

      <ReflexTabs
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      {/* Main Tab Content */}
      <div className="tab-content">
        {activeTab === 'overview' && (
          <ReflexOverview
            brokers={brokers}
            refreshTrigger={refreshTrigger}
          />
        )}

        {activeTab === 'masters' && (
          <MasterList brokers={brokers} refreshTrigger={refreshTrigger} />
        )}

        {activeTab === 'followers' && (
          <FollowerList brokers={brokers} refreshTrigger={refreshTrigger} />
        )}

        {activeTab === 'routes' && (
          <RelationshipConfig refreshTrigger={refreshTrigger} />
        )}

        {activeTab === 'risk' && (
          <RiskControls refreshTrigger={refreshTrigger} />
        )}

        {activeTab === 'sync' && (
          <SyncMonitor refreshTrigger={refreshTrigger} />
        )}

        {activeTab === 'logs' && (
          <ExecutionLogs refreshTrigger={refreshTrigger} />
        )}
      </div>
    </div>
  );
}

