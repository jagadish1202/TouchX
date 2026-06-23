import React, { useState } from 'react';
import { Plus, Eye, EyeOff } from 'lucide-react';

export default function LinkBrokerCredentialsForm({ onLink }) {
  const [selectedBroker, setSelectedBroker] = useState('Zerodha Kite');
  const [clientIdInput, setClientIdInput] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [apiSecretInput, setApiSecretInput] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [apiError, setApiError] = useState('');
  const [apiSuccess, setApiSuccess] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setApiError('');
    setApiSuccess(false);

    const isAngelOne = selectedBroker && selectedBroker.toLowerCase().replace(/[\s_-]/g, '') === 'angelone';
    if (!clientIdInput.trim() || !apiKeyInput.trim() || (!isAngelOne && !apiSecretInput.trim())) {
      setApiError('All credential fields are required.');
      return;
    }

    const maskedKey = apiKeyInput.slice(0, 4) + '••••••••••••••••' + apiKeyInput.slice(-4);

    onLink({
      broker: selectedBroker,
      clientId: clientIdInput,
      apiKey: maskedKey
    });

    setClientIdInput('');
    setApiKeyInput('');
    setApiSecretInput('');
    setApiSuccess(true);
    setTimeout(() => setApiSuccess(false), 4000);
  };

  const isAngelOne = selectedBroker && selectedBroker.toLowerCase().replace(/[\s_-]/g, '') === 'angelone';

  return (
    <div className="glass-panel" style={{ padding: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
        <Plus size={20} style={{ color: 'var(--secondary)' }} />
        <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Link New Broker Credentials</h3>
      </div>

      {apiError && (
        <div style={{ backgroundColor: 'var(--danger-bg)', border: '1px solid rgba(239, 68, 68, 0.3)', color: 'var(--danger)', padding: '10px', borderRadius: '6px', fontSize: '0.85rem', marginBottom: '16px' }}>
          {apiError}
        </div>
      )}

      {apiSuccess && (
        <div style={{ backgroundColor: 'var(--success-bg)', border: '1px solid rgba(16, 185, 129, 0.3)', color: 'var(--success)', padding: '10px', borderRadius: '6px', fontSize: '0.85rem', marginBottom: '16px' }}>
          Credentials validated and stored successfully.
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Broker Selector */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Broker Exchange</label>
          <select
            value={selectedBroker}
            onChange={(e) => setSelectedBroker(e.target.value)}
            className="input-field"
            style={{ padding: '8px 12px', fontSize: '0.85rem', backgroundColor: 'rgba(13, 17, 28, 0.9)' }}
          >
            <option value="Zerodha Kite">Zerodha Kite</option>
            <option value="Dhan">Dhan API</option>
            <option value="Fyers">Fyers API</option>
            <option value="Angel One">Angel One</option>
          </select>
        </div>

        {/* Client ID */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Client ID / UCC ID</label>
          <input
            type="text"
            placeholder="e.g. AB12345"
            value={clientIdInput}
            onChange={(e) => setClientIdInput(e.target.value)}
            className="input-field"
            style={{ padding: '8px 12px', fontSize: '0.85rem' }}
          />
        </div>

        {/* API Key */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>API Key</label>
          <input
            type="text"
            placeholder="Enter API Key provided by broker"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            className="input-field"
            style={{ padding: '8px 12px', fontSize: '0.85rem' }}
          />
        </div>

        {/* API Secret */}
        {!isAngelOne && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>API Secret Key</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showSecret ? 'text' : 'password'}
                placeholder="Enter API Secret Key"
                value={apiSecretInput}
                onChange={(e) => setapiSecretInput(e.target.value)}
                className="input-field"
                style={{ padding: '8px 12px', paddingRight: '44px', fontSize: '0.85rem' }}
              />
              <button
                type="button"
                onClick={() => setShowSecret(!showSecret)}
                style={{
                  position: 'absolute',
                  right: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 0
                }}
              >
                {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        )}

        <button type="submit" className="btn btn-primary" style={{ padding: '10px 16px', fontSize: '0.85rem', width: 'max-content' }}>
          Validate & Connect Broker
        </button>
      </form>
    </div>
  );
}
