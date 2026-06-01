import React from 'react';

export default function BrokerConnectorForm({
  brokerName,
  setBrokerName,
  accountLabel,
  setAccountLabel,
  brokerClientId,
  setBrokerClientId,
  apiKey,
  setApiKey,
  apiSecret,
  setApiSecret,
  isLoading,
  onSubmit
}) {
  return (
    <div className="card border-0 p-4" style={{ backgroundColor: '#ffffff', borderRadius: '16px', boxShadow: '0 4px 15px rgba(0,0,0,0.02)', border: '1px solid #f1f5f9' }}>
      <div className="d-flex align-items-center mb-3 pb-3 border-bottom border-light">
        <i className="fa-solid fa-plus-circle me-2 text-primary"></i>
        <span className="fw-bold text-dark fs-6" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Link New Broker Account</span>
      </div>

      <div className="alert alert-secondary bg-light border-0 text-secondary small p-3 mb-4 d-flex gap-2" style={{ borderRadius: '10px' }}>
        <i className="fa-solid fa-shield-halved text-success fs-4"></i>
        <span style={{ fontSize: '0.85rem' }}>
          <strong>Client-Side Encryption Active:</strong> Credentials are encrypted locally using AES-256-GCM before writing to the secure database cluster.
        </span>
      </div>

      <form onSubmit={onSubmit}>
        <div className="mb-3">
          <label className="form-label small text-secondary fw-semibold">Select Broker Provider</label>
          <select 
            className="form-select"
            style={{ backgroundColor: '#f8fafc', color: '#0f172a', border: '1.5px solid #cbd5e1' }}
            value={brokerName}
            onChange={(e) => setBrokerName(e.target.value)}
            disabled={isLoading}
          >
            <option value="ZERODHA">Zerodha (Kite Connect)</option>
            <option value="UPSTOX">Upstox API v2</option>
            <option value="DHAN">Dhan HQ API</option>
          </select>
        </div>

        <div className="mb-3">
          <label className="form-label small text-secondary fw-semibold">Custom Account Label</label>
          <input 
            type="text" 
            className="form-control" 
            style={{ backgroundColor: '#f8fafc', color: '#0f172a', border: '1.5px solid #cbd5e1' }}
            placeholder="e.g. My Primary Trading Account"
            value={accountLabel}
            onChange={(e) => setAccountLabel(e.target.value)}
            required
            disabled={isLoading}
          />
        </div>

        <div className="mb-3">
          <label className="form-label small text-secondary fw-semibold">Broker Client ID</label>
          <input 
            type="text" 
            className="form-control" 
            style={{ backgroundColor: '#f8fafc', color: '#0f172a', border: '1.5px solid #cbd5e1' }}
            placeholder="e.g. AB1234 or Client Ref ID"
            value={brokerClientId}
            onChange={(e) => setBrokerClientId(e.target.value)}
            required
            disabled={isLoading}
          />
        </div>

        <div className="mb-3">
          <label className="form-label small text-secondary fw-semibold">API Key</label>
          <input 
            type="text" 
            className="form-control" 
            style={{ backgroundColor: '#f8fafc', color: '#0f172a', border: '1.5px solid #cbd5e1' }}
            placeholder="Enter broker API key"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            required
            disabled={isLoading}
          />
        </div>

        <div className="mb-4">
          <label className="form-label small text-secondary fw-semibold">API Secret Key</label>
          <input 
            type="password" 
            className="form-control" 
            style={{ backgroundColor: '#f8fafc', color: '#0f172a', border: '1.5px solid #cbd5e1' }}
            placeholder="Enter broker secret key"
            value={apiSecret}
            onChange={(e) => setApiSecret(e.target.value)}
            required
            disabled={isLoading}
          />
        </div>

        <button 
          type="submit" 
          className="btn btn-teal w-100 py-3 d-flex align-items-center justify-content-center gap-2"
          disabled={isLoading}
          style={{ borderRadius: '10px' }}
        >
          {isLoading ? (
            <span className="spinner-border spinner-border-sm" role="status"></span>
          ) : (
            <i className="fa-solid fa-cloud-arrow-up"></i>
          )}
          <span>Connect & Encrypt Credentials</span>
        </button>
      </form>
    </div>
  );
}
