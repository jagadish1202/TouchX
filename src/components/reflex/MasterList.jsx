import React, { useState, useEffect } from 'react';
import { api } from '../../utils/api';

export default function MasterList({ brokers, refreshTrigger }) {
    const [masters, setMasters] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const fetchMasters = async () => {
        setLoading(true);
        try {
            const res = await api.get('/api/v1/copy-trading/masters');
            if (res.success && res.masters) {
                setMasters(res.masters);
            }
        } catch (err) {
            setError(err.message || 'Failed to fetch Master Accounts.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMasters();
    }, [brokers, refreshTrigger]);

    const toggleMasterStatus = async (broker) => {
        const existingMaster = masters.find(m => m.broker_id === broker.id);
        setError(null);
        try {
            if (existingMaster) {
                // Delete master designation
                const res = await api.delete(`/api/v1/copy-trading/masters/${existingMaster.id}`);
                if (res.success) {
                    setMasters(prev => prev.filter(m => m.id !== existingMaster.id));
                }
            } else {
                // Create master designation
                const res = await api.post('/api/v1/copy-trading/masters', {
                    broker_id: broker.id,
                    name: broker.accountTag || `${broker.brokerName} (${broker.clientId})`
                });
                if (res.success && res.master) {
                    setMasters(prev => [...prev, res.master]);
                }
            }
        } catch (err) {
            setError(err.message || 'Operation failed.');
        }
    };

    return (
        <div className="card border-0 p-4 shadow-sm" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)' }}>
            <div className="d-flex align-items-center justify-content-between mb-4 pb-3 border-bottom border-light">
                <div className="d-flex align-items-center">
                    <div className="bg-primary bg-opacity-10 text-primary rounded-circle p-2.5 me-3 d-flex align-items-center justify-content-center" style={{ width: '42px', height: '42px' }}>
                        <i className="fa-solid fa-crown fs-5"></i>
                    </div>
                    <div>
                        <h5 className="fw-bold text-dark mb-0 font-space">Reflex Master Registry</h5>
                        <p className="text-secondary small mb-0">Designate which connected broker accounts act as the Reflex trade signal source.</p>
                    </div>
                </div>
                {loading && <span className="spinner-border spinner-border-sm text-primary"></span>}
            </div>

            {error && (
                <div className="alert alert-danger border-0 mb-4 py-2.5 px-3 rounded-3 d-flex align-items-center gap-2">
                    <i className="fa-solid fa-circle-exclamation text-danger fs-5"></i>
                    <span className="small fw-semibold">{error}</span>
                </div>
            )}

            {brokers.length === 0 ? (
                <div className="text-center py-5">
                    <i className="fa-solid fa-building-columns text-muted fs-1 mb-3 opacity-30"></i>
                    <h6 className="text-dark fw-bold mb-1 font-space">No Brokers Connected</h6>
                    <p className="text-secondary small mb-0">Please link a broker connection under the Brokers page before setting up Reflex.</p>
                </div>
            ) : (
                <div className="row g-3">
                    {brokers.map(b => {
                        const isMaster = masters.some(m => m.broker_id === b.id);
                        return (
                            <div key={b.id} className="col-md-6">
                                <div
                                    className={`card border-0 p-3 transition-all ${isMaster ? 'border-primary-glow' : 'hover-scale-subtle'}`}
                                    style={{
                                        backgroundColor: isMaster ? 'rgba(0, 180, 180, 0.04)' : 'var(--bg-light)',
                                        borderRadius: '12px',
                                        border: isMaster ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                                        boxShadow: isMaster ? '0 4px 20px rgba(0, 180, 180, 0.08)' : 'none'
                                    }}
                                >
                                    <div className="d-flex justify-content-between align-items-start mb-3">
                                        <div>
                                            <div className="d-flex align-items-center gap-2">
                                                <span className="fw-bold text-dark font-space fs-6">{b.brokerName}</span>
                                                {isMaster && (
                                                    <span className="badge bg-primary bg-opacity-15 text-primary border border-primary border-opacity-10 px-2 py-0.5 rounded-pill" style={{ fontSize: '10px' }}>
                                                        MASTER ACTIVE
                                                    </span>
                                                )}
                                            </div>
                                            <div className="small text-muted mb-1">{b.accountTag || 'Trading Account'}</div>
                                            <code>{b.clientId}</code>
                                        </div>

                                        <div className="form-check form-switch p-0 m-0">
                                            <input
                                                className="form-check-input"
                                                type="checkbox"
                                                role="switch"
                                                id={`master-toggle-${b.id}`}
                                                checked={isMaster}
                                                onChange={() => toggleMasterStatus(b)}
                                                style={{ cursor: 'pointer', transform: 'scale(1.2)' }}
                                            />
                                        </div>
                                    </div>

                                    <div className="d-flex justify-content-between align-items-center pt-2 border-top border-light-subtle">
                                        <span className="small text-secondary">Token Status</span>
                                        <span className={`badge ${b.status === 'active' ? 'bg-success' : 'bg-danger'} bg-opacity-10 ${b.status === 'active' ? 'text-success' : 'text-danger'} border px-2 py-1 rounded`} style={{ fontSize: '10px' }}>
                                            {b.status === 'active' ? 'Authenticated' : 'Expired'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
