import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../utils/api';
import {
  getClosingOptionLtp,
  getClosingStrikesList,
  getDeterministicValue,
  getClosingTimeValues
} from '../../utils/market';

function OptionChain({
  symbol = 'SENSEX',
  activeBroker = null,
  parentExpiry = null,
  parentExpiries = []
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [optionChainData, setOptionChainData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const [expiries, setExpiries] = useState(parentExpiries && parentExpiries.length > 0 ? parentExpiries : []);
  const [selectedExpiry, setSelectedExpiry] = useState(parentExpiry || ''); // Default expiry

  // Synchronize expiries and selectedExpiry state when parent props change
  useEffect(() => {
    if (parentExpiry) {
      setSelectedExpiry(parentExpiry);
    }
    if (parentExpiries && parentExpiries.length > 0) {
      setExpiries(parentExpiries);
    }
  }, [parentExpiry, parentExpiries]);

  const isDhanActive = activeBroker &&
    (activeBroker.brokerName?.toLowerCase() === 'dhan' ||
      activeBroker.brokerName?.toLowerCase() === 'mock' ||
      activeBroker.access_token === 'mock' ||
      !activeBroker.access_token ||
      activeBroker.access_token.length < 10) &&
    activeBroker.status === 'active';

  // Fetch expiries list dynamically from backend if Dhan is connected (and parent list is empty)
  useEffect(() => {
    const loadExpiries = async () => {
      if (parentExpiries && parentExpiries.length > 0) {
        return; // Prioritize parent expiries list
      }
      if (!isDhanActive) {
        setExpiries([]);
        setSelectedExpiry('');
        return;
      }
      try {
        const response = await api.get(`/api/v1/brokers/${activeBroker.id}/option-chain/${symbol.replace(' ', '')}/expiries`);
        if (response.success && response.data && response.data.length > 0) {
          setExpiries(response.data);
          setSelectedExpiry(response.data[0]);
        } else {
          setExpiries([]);
          setSelectedExpiry('');
        }
      } catch (err) {
        console.warn('Could not fetch expiries:', err);
        setExpiries([]);
        setSelectedExpiry('');
      }
    };

    if (isOpen) {
      loadExpiries();
    }
  }, [symbol, isOpen, isDhanActive, activeBroker?.id, parentExpiries]);

  // Fetch option chain data from Dhan API or generate fallback data
  useEffect(() => {
    const fetchOptionChain = async () => {
      if (!isDhanActive) {
        setOptionChainData(null);
        setError('Please connect an active Dhan broker to view option chain details.');
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        // Get option chain for the symbol and selected expiry
        const response = await api.get(`/api/v1/brokers/${activeBroker.id}/option-chain/${symbol.replace(' ', '')}/${selectedExpiry}`);

        if (response.success) {
          setOptionChainData(response.data);
        } else {
          throw new Error(response.message || 'Failed to fetch option chain');
        }
      } catch (err) {
        console.error('Error fetching option chain:', err);
        setError(err.message || 'Failed to load option chain data');
      } finally {
        setIsLoading(false);
      }
    };

    // Fetch data when symbol changes, expiry changes, or when opening the chain
    if (isOpen) {
      fetchOptionChain();
    }
  }, [symbol, isOpen, isDhanActive, activeBroker?.id, selectedExpiry]);

  // Process the option chain data for display
  const processedData = optionChainData ? processOptionChainData(optionChainData) : null;

  return (
    <div className="d-inline-block">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="btn d-inline-flex align-items-center gap-2 px-3 py-1.5 fw-semibold transition-all"
        style={{
          color: 'var(--text)',
          border: 'none',
          fontSize: '12px',
          fontWeight: '700',
          letterSpacing: '0.5px'
        }}
      >
        {isLoading ? (
          <span className="spinner-border spinner-border-sm me-1"></span>
        ) : (
          <i className="fa-solid fa-list-ul"></i>
        )}
        OPTION CHAIN
      </button>

      {/* Popover overlay modal displaying option chain grid */}
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            top: '0',
            left: '0',
            width: '100vw',
            height: '100vh',
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(3px)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          onClick={() => setIsOpen(false)}
        >
          <div
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderRadius: '8px',
              border: '1px solid var(--border)',
              boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
              width: '90%',
              maxWidth: '800px',
              padding: '20px',
              color: 'var(--text)',
              animation: 'fadeIn 0.2s ease'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="d-flex justify-content-between align-items-center mb-3 border-bottom pb-2" style={{ borderColor: 'var(--border)' }}>
              <div className="d-flex align-items-center">
                <h5 className="fw-bold mb-0" style={{ color: 'var(--text)' }}>{symbol} Options Chain</h5>
                <select
                  value={selectedExpiry}
                  onChange={(e) => {
                    setSelectedExpiry(e.target.value);
                  }}
                  className="form-select form-select-sm ms-2"
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: '4px',
                    backgroundColor: 'var(--bg-soft)',
                    color: 'var(--text)',
                    fontSize: '12px',
                    padding: '2px 6px'
                  }}
                >
                  {expiries.map(exp => (
                    <option key={exp} value={exp}>{exp}</option>
                  ))}
                </select>
              </div>
              <button
                className="btn btn-link text-secondary p-0 border-0"
                onClick={() => setIsOpen(false)}
                style={{ color: 'var(--text-muted)' }}
              >
                <i className="fa-solid fa-xmark fs-5" style={{ color: 'var(--text-muted)' }}></i>
              </button>
            </div>

            {/* Loading/Error states */}
            {isLoading && !optionChainData && (
              <div className="text-center py-4">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
                <p className="mt-2">Loading option chain data...</p>
              </div>
            )}

            {error && !optionChainData && (
              <div className="alert alert-danger">
                <i className="fa-solid fa-triangle-exclamation me-2"></i>
                <strong>Error:</strong> {error}
              </div>
            )}

            {/* Grid Table */}
            {optionChainData && !isLoading && (
              <div className="table-responsive" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                <table className="table table-sm table-bordered text-center align-middle mb-0" style={{ fontSize: '12px' }}>
                  <thead style={{ backgroundColor: 'var(--bg-soft)', color: 'var(--text)', fontWeight: '700' }}>
                    <tr>
                      <th colSpan="2" className="border-bottom-0">CALLS (CE)</th>
                      <th rowSpan="2" className="align-middle border-bottom-0" style={{ backgroundColor: 'var(--bg-soft)' }}>STRIKE</th>
                      <th colSpan="2" className="border-bottom-0">PUTS (PE)</th>
                    </tr>
                    <tr>
                      <th>OI (lakhs)</th>
                      <th>LTP</th>
                      <th>LTP</th>
                      <th>OI (lakhs)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {processedData && processedData.rows && processedData.rows.length > 0 ? (
                      processedData.rows.map((row, index) => (
                        <tr
                          key={index}
                          style={{
                            backgroundColor: row.strike === processedData.atMoneyStrike ? 'rgba(12, 169, 117, 0.08)' : 'transparent'
                          }}
                        >
                          <td style={{
                            color: row.ceOi > 0 ? 'var(--green)' : 'var(--red)',
                            fontWeight: row.ceOi > 0 ? '600' : 'normal'
                          }}>
                            {(row.ceOi / 100000).toFixed(1)}
                          </td>
                          <td className="fw-semibold">
                            ₹{row.ceLtp?.toFixed(2) || '0.00'}
                          </td>
                          <td className="fw-bold"
                            style={{
                              backgroundColor: row.strike === processedData.atMoneyStrike ? 'rgba(12, 169, 117, 0.2)' : 'var(--bg-soft)',
                              color: 'var(--text)'
                            }}
                          >
                            {row.strike}
                          </td>
                          <td className="fw-semibold">
                            ₹{row.peLtp?.toFixed(2) || '0.00'}
                          </td>
                          <td style={{
                            color: row.peOi > 0 ? 'var(--green)' : 'var(--red)',
                            fontWeight: row.peOi > 0 ? '600' : 'normal'
                          }}>
                            {(row.peOi / 100000).toFixed(1)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="5" className="text-center py-4 text-muted">
                          No option chain data available for the selected contract.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-3 text-end">
              <button
                className="btn py-1.5 px-4 fw-bold"
                style={{ backgroundColor: 'var(--green)', color: '#ffffff', border: 'none', borderRadius: '4px' }}
                onClick={() => setIsOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Helper function to process option chain data from Dhan API
function processOptionChainData(data) {
  try {
    // Process Dhan option chain API response
    // Expected format: { data: { oc: [{ strike_price, ce: { oi, ltp }, pe: { oi, ltp } }] }, ... }

    const ocData = data.oc || [];
    if (!ocData || ocData.length === 0) {
      return null;
    }

    // Find ATM strike (closest to underlying value)
    const underlyingValue = data.underlying_value || 0;
    const atmStrike = ocData.reduce((prev, curr) => {
      return Math.abs(curr.strike_price - underlyingValue) < Math.abs(prev.strike_price - underlyingValue) ? curr : prev;
    }).strike_price;

    // Process rows
    const rows = ocData.map(item => ({
      strike: item.strike_price,
      ceOi: item.ce?.oi || 0,
      ceLtp: item.ce?.ltp || 0,
      peOi: item.pe?.oi || 0,
      peLtp: item.pe?.ltp || 0
    }));

    return {
      rows,
      atMoneyStrike: atmStrike,
      underlyingValue
    };
  } catch (err) {
    console.error('Error processing option chain data:', err);
    return null;
  }
}

export default React.memo(OptionChain);

