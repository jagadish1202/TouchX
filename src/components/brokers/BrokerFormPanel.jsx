import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function BrokerFormPanel({
  brokerName,
  setBrokerName,
  brokerClientId,
  setBrokerClientId,
  apiKey,
  setApiKey,
  apiSecret,
  setApiSecret,
  dataAccessToken,
  setDataAccessToken,
  dhanPin,
  setDhanPin,
  accountTag,
  setAccountTag,
  isLoading,
  onSubmit
}) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  // Broker specific Redirect URLs & Dashboards
  const baseRedirect = `${window.location.protocol}//${window.location.host}`;
  const brokerMeta = {
    Upstox: {
      redirect: `${baseRedirect}/upstox/callback`,
      dashboard: "https://developer.upstox.com/"
    },
    Zerodha: {
      redirect: `${baseRedirect}/zerodha/callback`,
      dashboard: "https://developers.kite.trade/apps"
    },
    Dhan: {
      redirect: `${baseRedirect}/dhan/callback`,
      dashboard: "https://web.dhan.co/index/profile"
    },
    AngelOne: {
      redirect: `${baseRedirect}/angelone/callback`,
      dashboard: "https://smartapi.angelone.in/"
    },
    Fyers: {
      redirect: `${baseRedirect}/fyers/callback`,
      dashboard: "https://fyers.in/web/api-dashboard/user-apps"
    },
    ALICE_BLUE: {
      redirect: `${baseRedirect}/aliceblue/callback`,
      dashboard: "https://ant.aliceblueonline.com/apps"
    },
    Groww: {
      redirect: `${baseRedirect}/groww/callback`,
      dashboard: "https://groww.in/trade-api/api-keys"
    },
    Zebu: {
      redirect: `${baseRedirect}/zebu/callback`,
      dashboard: "https://mynt.zebuetrade.com/"
    },
    FivePaisa: {
      redirect: `${baseRedirect}/fivepaisa/callback`,
      dashboard: "https://xstream.5paisa.com/dashboard"
    },
    MotilalOswal: {
      redirect: baseRedirect,
      dashboard: "https://developer.motilaloswal.com/"
    },
    KotakNeo: {
      redirect: `${baseRedirect}/kotakneo/callback`,
      dashboard: "https://neo.kotaksecurities.com/Login"
    }
  };

  const activeMeta = brokerMeta[brokerName] || { redirect: "", dashboard: "" };

  const handleCopy = () => {
    if (!activeMeta.redirect) return;
    navigator.clipboard.writeText(activeMeta.redirect);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="card border-0 p-4 h-100"
      style={{
        backgroundColor: 'var(--bg-white)',
        borderRadius: '16px',
        boxShadow: '0 4px 15px rgba(0,0,0,0.02)',
        border: '1px solid var(--border)'
      }}
    >
      <h4
        className="fw-bold mb-3"
        style={{ color: 'var(--text-dark)', fontFamily: 'Space Grotesk, sans-serif' }}
      >
        Add Broker API Details
      </h4>

      {/* Warning Alert */}
      <div
        className="alert d-flex align-items-center gap-2 mb-4"
        style={{
          backgroundColor: '#FFF8E1',
          border: '1px solid #FFE082',
          color: '#F57F17',
          borderRadius: '10px',
          padding: '12px'
        }}
      >
        <i className="fa-solid fa-triangle-exclamation fs-5"></i>
        <span className="small">
          <strong>Important:</strong> Please DO NOT enter your account password in the form below.
        </span>
      </div>

      <form onSubmit={onSubmit} className="needs-validation">
        {/* Select Broker */}
        <div className="mb-3">
          <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>Select Broker</label>
          <select
            id="brokerName"
            className="form-select"
            value={brokerName}
            onChange={(e) => setBrokerName(e.target.value)}
            style={{
              borderRadius: '8px',
              border: '1.5px solid var(--border)',
              padding: '10px',
              fontSize: '14px'
            }}
            required
            disabled={isLoading}
          >
            <option value="" disabled>Select broker</option>
            <option value="Upstox">Upstox</option>
            <option value="Zerodha">Zerodha (Kite Connect)</option>
            <option value="Dhan">Dhan HQ API</option>
            <option value="AngelOne">Angel One</option>
            <option value="Fyers">Fyers</option>
            <option value="ALICE_BLUE">Alice Blue</option>
            <option value="Groww">Groww</option>
            <option value="Zebu">Zebu (MYNT)</option>
            <option value="FivePaisa">5Paisa</option>
            <option value="MotilalOswal">Motilal Oswal</option>
            <option value="KotakNeo">Kotak Neo</option>
          </select>

          {/* Broker Dashboard Link */}
          {activeMeta.dashboard && (
            <div
              className="mt-2 p-2"
              style={{
                backgroundColor: 'var(--bg-light)',
                borderRadius: '8px',
                borderLeft: '4px solid var(--primary)'
              }}
            >
              <a
                href={activeMeta.dashboard}
                target="_blank"
                rel="noopener noreferrer"
                className="text-decoration-none fw-semibold d-flex align-items-center gap-1 small"
                style={{ color: 'var(--text-dark)' }}
              >
                <i className="fa-solid fa-arrow-up-right-from-square"></i>
                Click to open broker's API dashboard
              </a>
            </div>
          )}
        </div>

        {/* ---- Kotak Neo Custom Fields ---- */}
        {brokerName === 'KotakNeo' ? (
          <>
            {/* UCC */}
            <div className="mb-3">
              <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>UCC</label>
              <input
                type="text"
                className="form-control"
                placeholder="UCC"
                value={brokerClientId}
                onChange={(e) => setBrokerClientId(e.target.value)}
                style={{ borderRadius: '8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '14px' }}
                required
                disabled={isLoading}
              />
            </div>

            {/* Mobile Number */}
            <div className="mb-3">
              <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>Mobile Number</label>
              <input
                type="text"
                className={`form-control${dataAccessToken && !dataAccessToken.startsWith('+91') ? ' is-invalid' : ''}`}
                placeholder="Mobile Number with +91 (Ex. +91XXXXXXXXXXX)"
                value={dataAccessToken}
                onChange={(e) => setDataAccessToken(e.target.value)}
                style={{ borderRadius: '8px', border: `1.5px solid ${dataAccessToken && !dataAccessToken.startsWith('+91') ? '#dc3545' : 'var(--border)'}`, padding: '10px', fontSize: '14px' }}
                required
                disabled={isLoading}
              />
              {dataAccessToken && !dataAccessToken.startsWith('+91') && (
                <div className="small mt-1 d-flex align-items-center gap-1" style={{ color: '#dc3545' }}>
                  <i className="fa-solid fa-circle-exclamation"></i>
                  Mobile number must start with +91
                </div>
              )}
            </div>

            {/* Token (Consumer Key) */}
            <div className="mb-3">
              <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>Token</label>
              <input
                type="text"
                className="form-control"
                placeholder="Token"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                style={{ borderRadius: '8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '14px' }}
                required
                disabled={isLoading}
              />
            </div>

            {/* Account Tag */}
            <div className="mb-3">
              <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>Account Tag Name</label>
              <input
                type="text"
                className="form-control"
                placeholder="Name tag for account (Ex. XYZ's account)"
                value={accountTag}
                onChange={(e) => setAccountTag(e.target.value)}
                style={{ borderRadius: '8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '14px' }}
                required
                disabled={isLoading}
              />
            </div>
          </>
        ) : (
          <>
            {/* Broker Login ID */}
            <div className="mb-3">
              <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>
                {brokerName === 'FivePaisa' ? 'User ID' : 'Broker Login ID'}
              </label>
              <input
                type="text"
                className="form-control"
                placeholder={brokerName === 'FivePaisa' ? 'Enter User ID' : 'Please enter broker login ID'}
                value={brokerClientId}
                onChange={(e) => setBrokerClientId(e.target.value)}
                style={{ borderRadius: '8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '14px' }}
                required
                disabled={isLoading}
              />
            </div>

            {/* Vendor Code (Only for Zebu) */}
            {brokerName === 'Zebu' && (
              <div className="mb-3">
                <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>Vendor Code</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Enter Vendor Code"
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  style={{ borderRadius: '8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '14px' }}
                  required={brokerName === 'Zebu'}
                  disabled={isLoading}
                />
              </div>
            )}

            {/* API Key */}
            <div className="mb-3">
              <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>
                {brokerName === 'Fyers' ? 'App ID' : brokerName === 'FivePaisa' ? 'API Key' : 'API Key'}
              </label>
              <input
                type="text"
                className="form-control"
                placeholder={brokerName === 'Fyers' ? 'Enter App ID' : brokerName === 'FivePaisa' ? 'Enter API Key' : 'Enter API Key'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                style={{ borderRadius: '8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '14px' }}
                required
                disabled={isLoading}
              />
            </div>

            {/* API Secret */}
            {!(brokerName && ['angelone', 'zebu', 'kotakneo'].includes(brokerName.toLowerCase().replace(/[\s_-]/g, ''))) && (
              <div className="mb-3">
                <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>
                  {brokerName === 'Fyers' ? 'Secret ID' : brokerName === 'FivePaisa' ? 'Encryption Key' : 'API Secret Key'}
                </label>
                <input
                  type="password"
                  className="form-control"
                  placeholder={brokerName === 'Fyers' ? 'Enter Secret ID' : brokerName === 'FivePaisa' ? 'Enter Encryption Key' : 'Enter API Secret'}
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  style={{ borderRadius: '8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '14px' }}
                  required={!(brokerName && ['angelone', 'zebu'].includes(brokerName.toLowerCase().replace(/[\s_-]/g, '')))}
                  disabled={isLoading}
                />
              </div>
            )}

            {/* Account Tag Name */}
            <div className="mb-3">
              <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>Account Tag Name</label>
              <input
                type="text"
                className="form-control"
                placeholder="Ex. XYZ's Account"
                value={accountTag}
                onChange={(e) => setAccountTag(e.target.value)}
                style={{ borderRadius: '8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '14px' }}
                required
                disabled={isLoading}
              />
            </div>
          </>
        )}

        {/* Redirect URL */}
        <div className="mb-4">
          <label className="form-label small fw-semibold" style={{ color: 'var(--text-dark)' }}>Redirect URL</label>
          <div className="input-group">
            <input
              type="text"
              className="form-control bg-light"
              value={activeMeta.redirect}
              readOnly
              style={{ borderRadius: '8px 0 0 8px', border: '1.5px solid var(--border)', padding: '10px', fontSize: '13px' }}
            />
            <button
              className="btn btn-outline-teal d-flex align-items-center gap-1"
              type="button"
              onClick={handleCopy}
              style={{ borderRadius: '0 8px 8px 0', border: '1.5px solid var(--primary)', borderLeft: 'none' }}
              disabled={!activeMeta.redirect}
            >
              {copied ? (
                <>
                  <i className="fa-solid fa-check"></i>
                  Copied!
                </>
              ) : (
                <>
                  <i className="fa-solid fa-copy"></i>
                  Copy
                </>
              )}
            </button>
          </div>
          <div className="form-text small" style={{ color: 'var(--text-light)', fontSize: '12px' }}>
            Copy this URL and paste it in your broker's API settings as the redirect/callback URL.
          </div>
        </div>

        {/* Submit / Cancel Action Buttons */}
        <div className="d-flex justify-content-between gap-3 mt-4">
          <button
            type="submit"
            className="btn btn-teal px-4 py-2.5 fw-bold flex-grow-1"
            style={{ borderRadius: '8px' }}
            disabled={isLoading}
          >
            {isLoading ? (
              <span className="spinner-border spinner-border-sm" role="status"></span>
            ) : (
              <>
                <i className="fa-solid fa-plus me-2"></i>
                Add Broker
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="btn btn-secondary px-4 py-2.5 fw-bold flex-grow-1"
            style={{ borderRadius: '8px' }}
            disabled={isLoading}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
