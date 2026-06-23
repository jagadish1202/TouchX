import React from 'react';
import { Bell } from 'lucide-react';

export default function NotificationPreferencesCard({
  emailAlerts,
  setEmailAlerts,
  marginAlerts,
  setMarginAlerts,
  systemAlerts,
  setSystemAlerts
}) {
  return (
    <div className="glass-panel" style={{ padding: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
        <Bell size={20} style={{ color: 'var(--primary)' }} />
        <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Notifications Preferences</h3>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h4 style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 600 }}>Email Trigger Logs</h4>
            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Send a report when a strategy executes a buy/sell trade.</p>
          </div>
          <input
            type="checkbox"
            checked={emailAlerts}
            onChange={() => setEmailAlerts(!emailAlerts)}
            style={{ cursor: 'pointer', scale: '1.2' }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
          <div>
            <h4 style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 600 }}>Margin Shortfall Warning</h4>
            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Notify immediately when free wallet margin is below 20%.</p>
          </div>
          <input
            type="checkbox"
            checked={marginAlerts}
            onChange={() => setMarginAlerts(!marginAlerts)}
            style={{ cursor: 'pointer', scale: '1.2' }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
          <div>
            <h4 style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 600 }}>System Maintenance</h4>
            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Get notified on server schedule changes or co-location reboots.</p>
          </div>
          <input
            type="checkbox"
            checked={systemAlerts}
            onChange={() => setSystemAlerts(!systemAlerts)}
            style={{ cursor: 'pointer', scale: '1.2' }}
          />
        </div>
      </div>
    </div>
  );
}
