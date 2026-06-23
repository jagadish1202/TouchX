import React, { useState, useEffect } from 'react';
import { UserCheck } from 'lucide-react';

export default function ProfileParametersCard({ user, onSave }) {
  const [name, setName] = useState(user?.name || 'John Doe');
  const [email, setEmail] = useState(user?.email || 'jane.trader@gmail.com');
  const [experience, setExperience] = useState(user?.experience || 'active');
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || 'John Doe');
      setEmail(user.email || 'jane.trader@gmail.com');
      setExperience(user.experience || 'active');
    }
  }, [user]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ name, email, experience });
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 4000);
  };

  return (
    <div className="glass-panel" style={{ padding: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
        <UserCheck size={20} style={{ color: 'var(--secondary)' }} />
        <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Profile Parameters</h3>
      </div>

      {profileSaved && (
        <div style={{ backgroundColor: 'var(--success-bg)', border: '1px solid rgba(16, 185, 129, 0.3)', color: 'var(--success)', padding: '10px', borderRadius: '6px', fontSize: '0.85rem', marginBottom: '16px' }}>
          Profile metrics updated.
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Full Name */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Full Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-field"
            style={{ padding: '8px 12px', fontSize: '0.85rem' }}
          />
        </div>

        {/* Email */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Email Address</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-field"
            style={{ padding: '8px 12px', fontSize: '0.85rem' }}
          />
        </div>

        {/* Level */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Experience Tier</label>
          <select
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            className="input-field"
            style={{ padding: '8px 12px', fontSize: '0.85rem', backgroundColor: 'rgba(13, 17, 28, 0.9)' }}
          >
            <option value="novice">Novice (Visual building)</option>
            <option value="active">Active Trader (Advanced indicators)</option>
            <option value="pro">Pro System Dev (API triggers)</option>
          </select>
        </div>

        <button type="submit" className="btn btn-secondary" style={{ padding: '10px 16px', fontSize: '0.85rem', width: 'max-content' }}>
          Save Profile
        </button>
      </form>
    </div>
  );
}
