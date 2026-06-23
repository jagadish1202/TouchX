import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../utils/api';
import tickEngineInstance from '../../services/TickEngine';

export default function ExecutionLogs({ refreshTrigger }) {
    const [logs, setLogs] = useState([]);
    const [copyOrders, setCopyOrders] = useState([]);
    const [copyExecutions, setCopyExecutions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const consoleEndRef = useRef(null);

    const fetchLogs = async () => {
        setLoading(true);
        try {
            const res = await api.get('/api/v1/copy-trading/logs');
            if (res.success) {
                setCopyOrders(res.copy_orders || []);
                setCopyExecutions(res.copy_executions || []);

                // Format initial audit logs
                const initialLogs = (res.audit_logs || []).map(l => ({
                    type: 'AUDIT',
                    category: l.event_type,
                    message: l.message,
                    time: new Date(l.created_at).toLocaleTimeString()
                }));
                setLogs(initialLogs);
            }
        } catch (err) {
            setError(err.message || 'Failed to fetch execution logs.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLogs();
    }, [refreshTrigger]);

    // Hook into WebSocket for live copy updates
    useEffect(() => {
        const unsubscribe = tickEngineInstance.subscribe((msg) => {
            if (msg.type === 'COPY_TRADING_UPDATE') {
                const payload = msg.data;

                if (payload.category === 'AUDIT') {
                    setLogs(prev => [
                        {
                            type: 'AUDIT',
                            category: payload.event_type,
                            message: payload.message,
                            time: payload.time || new Date().toLocaleTimeString()
                        },
                        ...prev
                    ]);
                } else if (payload.category === 'EXECUTION') {
                    // Add to executions list
                    setCopyExecutions(prev => [
                        {
                            id: payload.execution_id,
                            follower_name: payload.follower_name,
                            symbol: payload.symbol,
                            side: payload.side,
                            qty: payload.qty,
                            price: payload.price,
                            status: payload.status,
                            latency_ms: payload.latency_ms,
                            created_at: new Date().toISOString()
                        },
                        ...prev
                    ]);

                    // Also log to console
                    setLogs(prev => [
                        {
                            type: 'EXECUTION',
                            category: 'EXECUTION',
                            message: `[${payload.status}] Replicated ${payload.side} ${payload.symbol} (Qty: ${payload.qty}) for ${payload.follower_name} - Latency: ${payload.latency_ms}ms`,
                            time: payload.time || new Date().toLocaleTimeString()
                        },
                        ...prev
                    ]);
                }
            }
        });

        return () => {
            unsubscribe();
        };
    }, []);

    return (
        <div className="row g-4">
            {/* Real-time terminal log window */}
            <div className="col-lg-7">
                <div className="card border-0 shadow-sm" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)' }}>
                    <div className="card-header bg-transparent border-light py-3 d-flex align-items-center justify-content-between">
                        <div className="d-flex align-items-center">
                            <i className="fa-solid fa-terminal text-teal me-2 fs-5"></i>
                            <span className="fw-bold text-dark font-space">Live Reflex Log Console</span>
                        </div>
                        <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-10 px-2 py-0.5" style={{ fontSize: '10px' }}>
                            LIVE FEED CONNECTED
                        </span>
                    </div>

                    <div className="card-body p-0">
                        <div
                            className="bg-dark p-3 text-light font-monospace overflow-auto d-flex flex-column-reverse"
                            style={{ height: '400px', fontSize: '12px', borderBottomLeftRadius: '16px', borderBottomRightRadius: '16px' }}
                        >
                            <div ref={consoleEndRef} />
                            {logs.length === 0 ? (
                                <div className="text-muted text-center py-5">No activity logs recorded. Trigger a master trade to begin feed.</div>
                            ) : (
                                logs.map((log, idx) => (
                                    <div key={idx} className="mb-2 d-flex align-items-start gap-2">
                                        <span className="text-secondary">[{log.time}]</span>
                                        <span className={log.category === 'RISK_BREACH' || log.category === 'SYNC_ALERT' ? 'text-danger' : log.type === 'EXECUTION' ? 'text-teal' : 'text-primary'}>
                                            {log.category}:
                                        </span>
                                        <span style={{ color: 'rgba(255,255,255,0.85)' }}>{log.message}</span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Latency and Executions Grid */}
            <div className="col-lg-5">
                <div className="card border-0 p-4 shadow-sm" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)', height: '462px' }}>
                    <div className="d-flex align-items-center mb-3 pb-3 border-bottom border-light">
                        <i className="fa-solid fa-gauge-high text-primary me-2 fs-5"></i>
                        <span className="fw-bold text-dark font-space">Follower Latency Analytics</span>
                    </div>

                    {copyExecutions.length === 0 ? (
                        <div className="text-center py-5">
                            <i className="fa-solid fa-bolt text-muted fs-1 mb-2 opacity-30"></i>
                            <p className="text-secondary small mb-0">No Reflex order executions found.</p>
                        </div>
                    ) : (
                        <div className="overflow-auto" style={{ height: '350px' }}>
                            {copyExecutions.slice(0, 10).map(exec => (
                                <div key={exec.id} className="p-2.5 mb-2 rounded bg-light border border-light-subtle d-flex align-items-center justify-content-between">
                                    <div>
                                        <strong className="text-dark small font-space" style={{ fontSize: '13px' }}>{exec.symbol}</strong>
                                        <div className="small text-secondary" style={{ fontSize: '11px' }}>
                                            {exec.follower_name} • {exec.side} Qty {exec.qty}
                                        </div>
                                    </div>
                                    <div className="text-end">
                                        <span className={`badge ${exec.latency_ms < 100 ? 'bg-success' : exec.latency_ms < 250 ? 'bg-warning' : 'bg-danger'} bg-opacity-10 ${exec.latency_ms < 100 ? 'text-success' : exec.latency_ms < 250 ? 'text-warning' : 'text-danger'} border px-2 py-0.5 font-monospace`} style={{ fontSize: '11px' }}>
                                            {exec.latency_ms} ms
                                        </span>
                                        <div className="small text-muted font-monospace" style={{ fontSize: '10px', marginTop: '3px' }}>
                                            {new Date(exec.created_at).toLocaleTimeString()}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
