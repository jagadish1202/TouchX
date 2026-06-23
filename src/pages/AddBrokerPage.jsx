import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrokerLeftPanel from '../components/brokers/BrokerLeftPanel';
import BrokerFormPanel from '../components/brokers/BrokerFormPanel';
import BrokerConnectionModal from '../components/brokers/BrokerConnectionModal';

export default function AddBrokerPage() {
  const { brokers, addBroker, deleteBroker, generateDailyToken, generateDhanConsent, generateZerodhaLoginUrl, subscription } = useAuth();

  // Parse query parameter to prefill broker selection
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);

  const normalizeQueryParam = (name) => {
    if (!name) return '';
    const n = name.trim().toLowerCase();
    if (n === 'angel one' || n === 'angelone') return 'AngelOne';
    if (n === 'alice blue' || n === 'alice_blue') return 'ALICE_BLUE';
    if (n === '5paisa' || n === 'fivepaisa') return 'FivePaisa';
    if (n === 'motilal oswal' || n === 'motilaloswal') return 'MotilalOswal';
    if (n === 'upstox') return 'Upstox';
    if (n === 'zerodha') return 'Zerodha';
    if (n === 'dhan') return 'Dhan';
    if (n === 'fyers') return 'Fyers';
    if (n === 'groww') return 'Groww';
    if (n === 'zebu' || n === 'mynt') return 'Zebu';
    if (n === 'kotak neo' || n === 'kotakneo') return 'KotakNeo';
    return name;
  };

  const initialBroker = normalizeQueryParam(queryParams.get('broker'));
  const [brokerName, setBrokerName] = useState(initialBroker);
  const [brokerClientId, setBrokerClientId] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [dataAccessToken, setDataAccessToken] = useState('');
  const [dhanPin, setDhanPin] = useState('');
  const [accountTag, setAccountTag] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  const [connectionModal, setConnectionModal] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAlert(null);
    setConnectionModal(null);

    if (!brokerName) {
      const errorMsg = 'Please select a stock broker first.';
      setAlert({ type: 'danger', message: errorMsg });
      return;
    }

    if (brokerName === 'KotakNeo' && (!dataAccessToken || !dataAccessToken.startsWith('+91'))) {
      const errorMsg = 'Mobile number must start with +91 (Ex. +91XXXXXXXXXXX).';
      setAlert({ type: 'danger', message: errorMsg });
      return;
    }

    if (!subscription?.active) {
      const errorMsg = 'You must have an active subscription to connect stock brokers.';
      setAlert({ type: 'danger', message: errorMsg });
      setConnectionModal({ status: 'danger', message: errorMsg });
      return;
    }

    const baseRedirect = `${window.location.protocol}//${window.location.host}`;
    let redirectUrl = null;
    if (brokerName === 'Upstox') {
      redirectUrl = `${baseRedirect}/upstox/callback`;
    } else if (brokerName === 'Zerodha') {
      redirectUrl = `${baseRedirect}/zerodha/callback`;
    } else if (brokerName === 'Dhan') {
      redirectUrl = `${baseRedirect}/dhan/callback`;
    } else if (brokerName === 'AngelOne') {
      redirectUrl = `${baseRedirect}/angelone/callback`;
    } else if (brokerName === 'ALICE_BLUE') {
      redirectUrl = `${baseRedirect}/aliceblue/callback`;
    } else if (brokerName === 'Fyers') {
      redirectUrl = `${baseRedirect}/fyers/callback`;
    } else if (brokerName === 'Groww') {
      redirectUrl = `${baseRedirect}/groww/callback`;
    } else if (brokerName === 'Zebu') {
      redirectUrl = `${baseRedirect}/zebu/callback`;
    } else if (brokerName === 'FivePaisa') {
      redirectUrl = `${baseRedirect}/fivepaisa/callback`;
    } else if (brokerName === 'KotakNeo') {
      redirectUrl = `${baseRedirect}/kotakneo/callback`;
    }

    setIsLoading(true);
    try {
      await addBroker({
        brokerName,
        clientId: brokerClientId,
        apiKey,
        apiSecret,
        accountTag: accountTag || `${brokerName} Account`,
        dataAccessToken: (brokerName === 'Dhan' || brokerName === 'KotakNeo') ? dataAccessToken : null,
        dhanPin: brokerName === 'Dhan' ? dhanPin : null,
        redirectUrl: redirectUrl
      });

      const successMsg = `${brokerName} account connected successfully! All API keys have been encrypted using AES-256.`;
      setAlert({ type: 'success', message: successMsg });
      setConnectionModal({ status: 'success', message: successMsg });

      // Reset forms
      setBrokerClientId('');
      setApiKey('');
      setApiSecret('');
      setDataAccessToken('');
      setDhanPin('');
      setAccountTag('');
    } catch (err) {
      const errorMsg = err.message || 'Failed to secure and save broker configuration details.';
      setAlert({ type: 'danger', message: errorMsg });
      setConnectionModal({ status: 'danger', message: errorMsg });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAuthorize = (brokerId) => {
    generateDailyToken(brokerId);
  };

  return (
    <div className="container-fluid py-2 px-3">
      {/* Page Header */}
      <div className="mb-4">
        <h2 className="fw-bold text-dark mb-1" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
          Stock Broker Configurations
        </h2>
        <p className="text-secondary mb-0">
          Link and manage stock broker API credentials securely.
        </p>
      </div>

      {/* Dynamic Alerts */}
      {alert && (
        <div
          className={`alert alert-${alert.type} border-0 mb-4 p-3 d-flex align-items-center gap-2`}
          style={{ borderRadius: '10px' }}
        >
          {alert.type === 'success' ? (
            <i className="fa-solid fa-circle-check fs-5 text-success"></i>
          ) : (
            <i className="fa-solid fa-circle-exclamation fs-5 text-danger"></i>
          )}
          <span className="fw-medium">{alert.message}</span>
        </div>
      )}

      {/* 50-50 Split Screen Form Layout */}
      <div className="row g-4 mb-5">
        {/* Left Side: Instructions & Tutorials Panel */}
        <div className="col-lg-6">
          <BrokerLeftPanel selectedBroker={brokerName} />
        </div>

        {/* Right Side: Configuration Input Fields Form Panel */}
        <div className="col-lg-6">
          <BrokerFormPanel
            brokerName={brokerName}
            setBrokerName={setBrokerName}
            brokerClientId={brokerClientId}
            setBrokerClientId={setBrokerClientId}
            apiKey={apiKey}
            setApiKey={setApiKey}
            apiSecret={apiSecret}
            setApiSecret={setApiSecret}
            dataAccessToken={dataAccessToken}
            setDataAccessToken={setDataAccessToken}
            dhanPin={dhanPin}
            setDhanPin={setDhanPin}
            accountTag={accountTag}
            setAccountTag={setAccountTag}
            isLoading={isLoading}
            onSubmit={handleSubmit}
          />
        </div>
      </div>
      {/* Connection Result Modal */}
      {connectionModal && (
        <BrokerConnectionModal
          status={connectionModal.status}
          message={connectionModal.message}
          onClose={() => setConnectionModal(null)}
        />
      )}
    </div>
  );
}
