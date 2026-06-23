import React, { useState, useEffect } from 'react';
import { api } from '../../utils/api';

export default function RiskControls({ refreshTrigger }) {
    const [followers, setFollowers] = useState([]);
    const [selectedFollowerId, setSelectedFollowerId] = useState('');
    const [riskRules, setRiskRules] = useState(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);

    // Form states matching backend schema
    const [maxDailyLoss, setMaxDailyLoss] = useState(5000);
    const [maxPositionSize, setMaxPositionSize] = useState(1000);
    const [maxOrderQty, setMaxOrderQty] = useState(500);
    const [maxCapitalUsage, setMaxCapitalUsage] = useState(100000);
    const [allowedSymbols, setAllowedSymbols] = useState('');
    const [allowedSegments, setAllowedSegments] = useState('EQUITY,OPTIONS');
    const [maxOpenPositions, setMaxOpenPositions] = useState(5);
    const [actionOnBreach, setActionOnBreach] = useState('SQUARE_OFF');

    const fetchFollowers = async () => {
        try {
            const res = await api.get('/api/v1/copy-trading/followers');
            if (res.success && res.followers) {
                setFollowers(res.followers);
                if (res.followers.length > 0 && !selectedFollowerId) {
                    setSelectedFollowerId(res.followers[0].id);
                }
            }
        } catch (err) {
            setError(err.message || 'Failed to load follower list.');
        }
    };

    const fetchRiskRules = async (followerId) => {
        if (!followerId) return;
        setLoading(true);
        setError(null);
        setSuccess(null);
        try {
            const res = await api.get(`/api/v1/copy-trading/risk-rules/${followerId}`);
            if (res.success && res.risk_rules) {
                setRiskRules(res.risk_rules);
                setMaxDailyLoss(res.risk_rules.max_daily_loss);
                setMaxPositionSize(res.risk_rules.max_position_size);
                setMaxOrderQty(res.risk_rules.max_order_qty);
                setMaxCapitalUsage(res.risk_rules.max_capital_usage);
                setAllowedSymbols(res.risk_rules.allowed_symbols || '');
                setAllowedSegments(res.risk_rules.allowed_segments || 'EQUITY,OPTIONS');
                setMaxOpenPositions(res.risk_rules.max_open_positions || 5);
                setActionOnBreach(res.risk_rules.action_on_breach || 'SQUARE_OFF');
            } else {
                setRiskRules(null);
            }
        } catch (err) {
            setError(err.message || 'Failed to fetch risk parameters.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchFollowers();
    }, [refreshTrigger]);

    useEffect(() => {
        fetchRiskRules(selectedFollowerId);
    }, [selectedFollowerId]);

    const handleSaveRiskRules = async (e) => {
        e.preventDefault();
        if (!selectedFollowerId) return;
        setSaving(true);
        setError(null);
        setSuccess(null);
        try {
            const res = await api.put(`/api/v1/copy-trading/risk-rules/${selectedFollowerId}`, {
                max_daily_loss: parseFloat(maxDailyLoss),
                max_position_size: parseInt(maxPositionSize),
                max_order_qty: parseInt(maxOrderQty),
                max_capital_usage: parseFloat(maxCapitalUsage),
                allowed_symbols: allowedSymbols,
                allowed_segments: allowedSegments,
                max_open_positions: parseInt(maxOpenPositions),
                action_on_breach: actionOnBreach
            });
            if (res.success && res.risk_rules) {
                setSuccess('Reflex risk management policies updated successfully.');
                setRiskRules(res.risk_rules);
            }
        } catch (err) {
            setError(err.message || 'Failed to save risk guidelines.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="card border-0 p-4 shadow-sm" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)' }}>
            <div className="d-flex align-items-center justify-content-between mb-4 pb-3 border-bottom border-light">
                <div className="d-flex align-items-center">
                    <div className="bg-danger bg-opacity-10 text-danger rounded-circle p-2.5 me-3 d-flex align-items-center justify-content-center" style={{ width: '42px', height: '42px' }}>
                        <i className="fa-solid fa-shield-halved fs-5"></i>
                    </div>
                    <div>
                        <h5 className="fw-bold text-dark mb-0 font-space">Reflex Risk Management</h5>
                        <p className="text-secondary small mb-0">Specify Reflex limits, daily drawdowns, and automated sq-off parameters.</p>
                    </div>
                </div>

                {followers.length > 0 && (
                    <div className="d-flex align-items-center gap-2">
                        <span className="small text-secondary fw-semibold">Target Follower:</span>
                        <select
                            className="form-select form-select-sm border-light-subtle bg-light text-dark font-space"
                            style={{ minWidth: '160px' }}
                            value={selectedFollowerId}
                            onChange={e => setSelectedFollowerId(e.target.value)}
                        >
                            {followers.map(f => (
                                <option key={f.id} value={f.id}>{f.name}</option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            {error && (
                <div className="alert alert-danger border-0 mb-4 py-2.5 px-3 rounded-3 d-flex align-items-center gap-2">
                    <i className="fa-solid fa-circle-exclamation text-danger fs-5"></i>
                    <span className="small fw-semibold">{error}</span>
                </div>
            )}

            {success && (
                <div className="alert alert-success border-0 mb-4 py-2.5 px-3 rounded-3 d-flex align-items-center gap-2">
                    <i className="fa-solid fa-circle-check text-success fs-5"></i>
                    <span className="small fw-semibold">{success}</span>
                </div>
            )}

            {loading ? (
                <div className="text-center py-5">
                    <span className="spinner-border text-primary mb-3"></span>
                    <p className="text-secondary small mb-0">Loading Reflex risk guidelines...</p>
                </div>
            ) : !selectedFollowerId ? (
                <div className="text-center py-5">
                    <i className="fa-solid fa-shield text-muted fs-1 mb-3 opacity-30"></i>
                    <h6 className="text-dark fw-bold mb-1 font-space">No Follower Selected</h6>
                    <p className="text-secondary small mb-0">Add a follower account connection first to set up Reflex risk management.</p>
                </div>
            ) : (
                <form onSubmit={handleSaveRiskRules}>
                    <div className="row g-4 mb-4">
                        <div className="col-md-4">
                            <label className="form-label small fw-semibold text-secondary">Max Daily Loss (₹)</label>
                            <div className="input-group">
                                <span className="input-group-text bg-light text-secondary border-light-subtle">₹</span>
                                <input
                                    type="number"
                                    className="form-control border-light-subtle bg-light text-dark font-monospace"
                                    value={maxDailyLoss}
                                    onChange={e => setMaxDailyLoss(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="text-muted small mt-1" style={{ fontSize: '11px' }}>Rejects Reflex orders once day's realized loss crosses this limit.</div>
                        </div>

                        <div className="col-md-4">
                            <label className="form-label small fw-semibold text-secondary">Max Capital per Order (₹)</label>
                            <div className="input-group">
                                <span className="input-group-text bg-light text-secondary border-light-subtle">₹</span>
                                <input
                                    type="number"
                                    className="form-control border-light-subtle bg-light text-dark font-monospace"
                                    value={maxCapitalUsage}
                                    onChange={e => setMaxCapitalUsage(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="text-muted small mt-1" style={{ fontSize: '11px' }}>Upper bound on a single replicated Reflex order's value.</div>
                        </div>

                        <div className="col-md-4">
                            <label className="form-label small fw-semibold text-secondary">Max Single Order Qty</label>
                            <input
                                type="number"
                                className="form-control border-light-subtle bg-light text-dark font-monospace"
                                value={maxOrderQty}
                                onChange={e => setMaxOrderQty(e.target.value)}
                                required
                            />
                            <div className="text-muted small mt-1" style={{ fontSize: '11px' }}>Maximum shares/contracts copied in a single leg execution.</div>
                        </div>

                        <div className="col-md-4">
                            <label className="form-label small fw-semibold text-secondary">Max Total Position Size</label>
                            <input
                                type="number"
                                className="form-control border-light-subtle bg-light text-dark font-monospace"
                                value={maxPositionSize}
                                onChange={e => setMaxPositionSize(e.target.value)}
                                required
                            />
                            <div className="text-muted small mt-1" style={{ fontSize: '11px' }}>Aggregated quantity limit held across open positions.</div>
                        </div>

                        <div className="col-md-4">
                            <label className="form-label small fw-semibold text-secondary">Max Open Positions</label>
                            <input
                                type="number"
                                className="form-control border-light-subtle bg-light text-dark font-monospace"
                                value={maxOpenPositions}
                                onChange={e => setMaxOpenPositions(e.target.value)}
                                required
                            />
                            <div className="text-muted small mt-1" style={{ fontSize: '11px' }}>Max active trading tabs open simultaneously.</div>
                        </div>

                        <div className="col-md-4">
                            <label className="form-label small fw-semibold text-secondary">Breach Action Response</label>
                            <select
                                className="form-select border-light-subtle bg-light text-dark font-space"
                                value={actionOnBreach}
                                onChange={e => setActionOnBreach(e.target.value)}
                                required
                            >
                                <option value="BLOCK_ONLY">Block Next Order only (Keep Open)</option>
                                <option value="SQUARE_OFF">Auto Square Off all and Disable</option>
                            </select>
                            <div className="text-muted small mt-1" style={{ fontSize: '11px' }}>Protocol triggered when a safety parameter is exceeded.</div>
                        </div>

                        <div className="col-md-6">
                            <label className="form-label small fw-semibold text-secondary">Allowed Segment Scope</label>
                            <input
                                type="text"
                                className="form-control border-light-subtle bg-light text-dark"
                                placeholder="EQUITY, OPTIONS, CURRENCY"
                                value={allowedSegments}
                                onChange={e => setAllowedSegments(e.target.value)}
                                required
                            />
                            <div className="text-muted small mt-1" style={{ fontSize: '11px' }}>Comma separated whitelist (e.g. EQUITY, OPTIONS).</div>
                        </div>

                        <div className="col-md-6">
                            <label className="form-label small fw-semibold text-secondary">Strict Whitelisted Symbols</label>
                            <input
                                type="text"
                                className="form-control border-light-subtle bg-light text-dark"
                                placeholder="INFY, TCS, NIFTY 23400 CE"
                                value={allowedSymbols}
                                onChange={e => setAllowedSymbols(e.target.value)}
                            />
                            <div className="text-muted small mt-1" style={{ fontSize: '11px' }}>Explicit symbol restrictions (leave blank to allow all symbol tags).</div>
                        </div>
                    </div>

                    <div className="d-flex justify-content-end pt-3 border-top border-light">
                        <button
                            type="submit"
                            className="btn btn-danger py-2.5 px-4 fw-semibold font-space shadow-sm d-flex align-items-center gap-2"
                            disabled={saving}
                        >
                            {saving ? (
                                <>
                                    <span className="spinner-border spinner-border-sm"></span>
                                    <span>Saving...</span>
                                </>
                            ) : (
                                <>
                                    <i className="fa-solid fa-floppy-disk"></i>
                                    <span>Commit Risk Guidelines</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
}
