import React from 'react';
import ProfileInfo from '../components/settings/ProfileInfo';
import SecurityCard from '../components/settings/SecurityCard';
import DangerZone from '../components/settings/DangerZone';

export default function SettingsPage() {
  return (
    <div className="container-fluid py-4" style={{ minHeight: '90vh' }}>
      <div className="mb-4">
        <h1 className="fw-bold text-dark mb-1" style={{ fontSize: '2.2rem', fontFamily: 'Space Grotesk, sans-serif' }}>
          Profile Settings
        </h1>
        <p className="text-muted mb-0" style={{ fontSize: '0.95rem' }}>
          Configure user particulars, authenticate secure passwords, and coordinate global terminal configs.
        </p>
      </div>

      <div className="row g-4">
        {/* Left: Profile Info details form */}
        <div className="col-xl-6 col-lg-6 col-md-12">
          <div className="d-flex flex-column gap-4 h-100">
            <ProfileInfo />
            <DangerZone />
          </div>
        </div>

        {/* Right: Security & Password card changer */}
        <div className="col-xl-6 col-lg-6 col-md-12">
          <SecurityCard />
        </div>
      </div>
    </div>
  );
}
