import React, { useState, useEffect } from 'react';
import { api } from '../../utils/api';

export default function SyncMonitor({ refreshTrigger }) {
    const [syncLogs, setSyncLogs] = useState([]);
    const [loading, setLoading] = useState(false);
    const [checking, setChecking] = useState(false);
    const [error, setError] = useState(null);

    const fetchSyncLogs = async () => {
        setLoading(true);
        try {
            const res = await api.get('/api/v1/copy-trading/sync-status');
            if (res.success && res.sync_logs) {
                setSyncLogs(res.sync_logs);
            }
        } catch (err) {
            setError(err.message || 'Failed to fetch position synchronization logs.');
        } finally {
            setLoading(false);
        }
    };

    const triggerAuditCheck = async () => {
        setChecking(true);
        setError(null);
        try {
            const res = await api.post('/api/v1/copy-trading/sync-check', {});
            if (res.success) {
                await fetchSyncLogs();
            }
        } catch (err) {
            setError(err.message || 'Failed to run manual Reflex reconciliation check.');
        } finally {
            setChecking(false);
        }
    };

    useEffect(() => {
        fetchSyncLogs();
    }, [refreshTrigger]);

    return (
        <div className="card border-0 p-4 shadow-sm" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)' }}>
            <div className="d-flex align-items-center justify-content-between mb-4 pb-3 border-bottom border-light">
                <div className="d-flex align-items-center">
                    <div className="bg-warning bg-opacity-10 text-warning rounded-circle p-2.5 me-3 d-flex align-items-center justify-content-center" style={{ width: '42px', height: '42px' }}>
                        <i className="fa-solid fa-arrows-rotate fs-5"></i>
                    </div>
                    <div>
                        <h5 className="fw-bold text-dark mb-0 font-space">Reflex Sync Monitor</h5>
                        <p className="text-secondary small mb-0">Audits positions across Master and Followers in real-time, detecting mismatches.</p>
                    </div>
                </div>

                <button
                    onClick={triggerAuditCheck}
                    className="btn btn-teal py-2 px-3 fw-semibold font-space shadow-sm d-flex align-items-center gap-2"
                    disabled={checking}
                >
                    {checking ? (
                        <>
                            <span className="spinner-border spinner-border-sm"></span>
                            <span>Auditing...</span>
                        </>
                    ) : (
                        <>
                            <i className="fa-solid fa-magnifying-glass-chart"></i>
                            <span>Reconcile Now</span>
                        </>
                    )}
                </button>
            </div>

            {error && (
                <div className="alert alert-danger border-0 mb-4 py-2.5 px-3 rounded-3 d-flex align-items-center gap-2">
                    <i className="fa-solid fa-circle-exclamation text-danger fs-5"></i>
                    <span className="small fw-semibold">{error}</span>
                </div>
            )}

            {loading ? (
                <div className="text-center py-5">
                    <span className="spinner-border text-primary mb-3"></span>
                    <p className="text-secondary small mb-0">Analyzing positions alignment...</p>
                </div>
            ) : syncLogs.length === 0 ? (
                <div className="text-center py-5 bg-light rounded-3 border border-dashed">
                    <i className="fa-solid fa-shield-halved text-success fs-1 mb-3 opacity-30"></i>
                    <h6 className="text-dark fw-bold mb-1 font-space">All Accounts Synchronized</h6>
                    <p className="text-secondary small mb-0">No position mismatches detected in recent safety audits.</p>
                </div>
            ) : (
                <div className="table-responsive">
                    <table className="table align-middle mb-0">
                        <thead>
                            <tr className="border-bottom text-muted" style={{ fontSize: '12px' }}>
                                <th className="fw-semibold pb-3">Timestamp</th>
                                <th className="fw-semibold pb-3">Symbol</th>
                                <th className="fw-semibold pb-3">Master Qty</th>
                                <th className="fw-semibold pb-3">Follower Qty</th>
                                <th className="fw-semibold pb-3">Audit Details</th>
                                <th className="fw-semibold pb-3">Result</th>
                            </tr>
                        </thead>
                        <tbody>
                            {syncLogs.map(log => (
                                <tr key={log.id} className="border-bottom border-light-subtle">
                                    <td className="small text-secondary font-monospace" style={{ fontSize: '11px' }}>
                                        {new Date(log.created_at).toLocaleTimeString()}
                                    </td>
                                    <td>
                                        <strong className="text-dark font-space">{log.symbol}</strong>
                                    </td>
                                    <td className="font-monospace text-dark fw-semibold">{log.master_qty}</td>
                                    <td className="font-monospace text-dark fw-semibold">{log.follower_qty}</td>
                                    <td className="small text-secondary" style={{ maxWidth: '300px', fontSize: '12px' }}>
                                        {log.details}
                                    </td>
                                    <td>
                                        {log.status === 'RE_SYNCED' ? (
                                            <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-10 px-2 py-0.5 rounded-pill" style={{ fontSize: '10px' }}>
                                                AUTO RESOLVED
                                            </span>
                                        ) : (
                                            <span className="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-10 px-2 py-0.5 rounded-pill" style={{ fontSize: '10px' }}>
                                                OUT OF SYNC
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
