import React, { useState } from 'react';
import SettingsHeader from '../../../components/algo-touchx/components/settings/SettingsHeader';
import AuthorizedApiCredentials from '../../../components/algo-touchx/components/settings/AuthorizedApiCredentials';
import LinkBrokerCredentialsForm from '../../../components/algo-touchx/components/settings/LinkBrokerCredentialsForm';
import ProfileParametersCard from '../../../components/algo-touchx/components/settings/ProfileParametersCard';
import NotificationPreferencesCard from '../../../components/algo-touchx/components/settings/NotificationPreferencesCard';

export default function UserProfiles({ user, setUser }) {
  // API credentials list
  const [apiCredentials, setApiCredentials] = useState([
    { id: 1, broker: 'Dhan', clientId: 'DH-89421', apiKey: '••••••••••••••••••••••••34a1', date: 'Linked on Jun 02, 2026' }
  ]);

  // Notification states
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [marginAlerts, setMarginAlerts] = useState(true);
  const [systemAlerts, setSystemAlerts] = useState(false);

  const handleProfileSave = (profileData) => {
    setUser(prev => ({
      ...prev,
      ...profileData
    }));
  };

  const handleApiLink = (newCred) => {
    setApiCredentials(prev => [
      ...prev,
      {
        ...newCred,
        id: Date.now(),
        date: 'Linked just now'
      }
    ]);
  };

  const handleApiDelete = (id) => {
    if (confirm('Disconnect these API credentials? Strategies using this broker will stop executing.')) {
      setApiCredentials(prev => prev.filter(c => c.id !== id));
    }
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto', textAlign: 'left' }}>
      {/* Title Header */}
      <SettingsHeader />

      {/* Grid splits */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '32px' }} className="profile-grid-split">
        {/* Left Column: API Keys manager */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          {/* Active API credentials list */}
          <AuthorizedApiCredentials apiCredentials={apiCredentials} onDelete={handleApiDelete} />

          {/* Form to connect new API Keys */}
          <LinkBrokerCredentialsForm onLink={handleApiLink} />
        </div>

        {/* Right Column: User parameters */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          {/* Account Profile Details */}
          <ProfileParametersCard user={user} onSave={handleProfileSave} />

          {/* Alert Options */}
          <NotificationPreferencesCard
            emailAlerts={emailAlerts}
            setEmailAlerts={setEmailAlerts}
            marginAlerts={marginAlerts}
            setMarginAlerts={setMarginAlerts}
            systemAlerts={systemAlerts}
            setSystemAlerts={setSystemAlerts}
          />
        </div>
      </div>

      <style>{`
        @media (min-width: 768px) {
          .profile-grid-split {
            grid-template-columns: 1.2fr 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}
