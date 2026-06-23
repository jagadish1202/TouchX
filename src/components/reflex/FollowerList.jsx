import React, { useState, useEffect } from 'react';
import { api } from '../../utils/api';

export default function FollowerList({ brokers, refreshTrigger }) {
    const [followers, setFollowers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // Form states for adding follower
    const [selectedBrokerId, setSelectedBrokerId] = useState('');
    const [name, setName] = useState('');
    const [qtyMode, setQtyMode] = useState('MULTIPLIER');
    const [multiplier, setMultiplier] = useState(1.0);
    const [fixedQty, setFixedQty] = useState(25);
    const [capitalAllocation, setCapitalAllocation] = useState(100000);
    const [capitalPercentage, setCapitalPercentage] = useState(50);

    const [editingFollower, setEditingFollower] = useState(null);

    const fetchFollowers = async () => {
        setLoading(true);
        try {
            const res = await api.get('/api/v1/copy-trading/followers');
            if (res.success && res.followers) {
                setFollowers(res.followers);
            }
        } catch (err) {
            setError(err.message || 'Failed to fetch Follower Accounts.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchFollowers();
    }, [brokers, refreshTrigger]);

    const handleAddFollower = async (e) => {
        e.preventDefault();
        if (!selectedBrokerId) return;
        setError(null);
        try {
            const broker = brokers.find(b => b.id === selectedBrokerId);
            const res = await api.post('/api/v1/copy-trading/followers', {
                broker_id: selectedBrokerId,
                name: name || `${broker.brokerName} Follower`,
                multiplier: parseFloat(multiplier),
                qty_mode: qtyMode,
                fixed_qty: parseInt(fixedQty),
                capital_allocation: parseFloat(capitalAllocation),
                capital_percentage: parseFloat(capitalPercentage)
            });
            if (res.success && res.follower) {
                setFollowers(prev => [...prev, res.follower]);
                // Reset
                setSelectedBrokerId('');
                setName('');
                setMultiplier(1.0);
                setFixedQty(25);
                setCapitalAllocation(100000);
                setCapitalPercentage(50);
            }
        } catch (err) {
            setError(err.message || 'Failed to add Follower Account.');
        }
    };

    const toggleFollowerActive = async (follower) => {
        setError(null);
        const newActive = !follower.is_active;
        try {
            const res = await api.put(`/api/v1/copy-trading/followers/${follower.id}`, {
                is_active: newActive,
                status: newActive ? 'active' : 'paused'
            });
            if (res.success && res.follower) {
                setFollowers(prev => prev.map(f => f.id === follower.id ? res.follower : f));
            }
        } catch (err) {
            setError(err.message || 'Failed to update follower status.');
        }
    };

    const handleUpdateFollower = async (e) => {
        e.preventDefault();
        if (!editingFollower) return;
        setError(null);
        try {
            const res = await api.put(`/api/v1/copy-trading/followers/${editingFollower.id}`, {
                name: editingFollower.name,
                qty_mode: editingFollower.qty_mode,
                multiplier: parseFloat(editingFollower.multiplier),
                fixed_qty: parseInt(editingFollower.fixed_qty),
                capital_allocation: parseFloat(editingFollower.capital_allocation),
                capital_percentage: parseFloat(editingFollower.capital_percentage)
            });
            if (res.success && res.follower) {
                setFollowers(prev => prev.map(f => f.id === editingFollower.id ? res.follower : f));
                setEditingFollower(null);
            }
        } catch (err) {
            setError(err.message || 'Failed to update Follower settings.');
        }
    };

    const handleDeleteFollower = async (id) => {
        if (!window.confirm('Are you sure you want to remove this follower?')) return;
        setError(null);
        try {
            const res = await api.delete(`/api/v1/copy-trading/followers/${id}`);
            if (res.success) {
                setFollowers(prev => prev.filter(f => f.id !== id));
            }
        } catch (err) {
            setError(err.message || 'Failed to remove follower.');
        }
    };

    // Find remaining brokers that are not yet added as followers
    const availableBrokers = brokers.filter(b => !followers.some(f => f.broker_id === b.id));

    return (
        <div className="d-flex flex-column gap-4">
            {/* Configuration Form */}
            {availableBrokers.length > 0 && (
                <div className="card border-0 p-4 shadow-sm" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)' }}>
                    <div className="d-flex align-items-center mb-4 pb-3 border-bottom border-light">
                        <div className="bg-success bg-opacity-10 text-success rounded-circle p-2.5 me-3 d-flex align-items-center justify-content-center" style={{ width: '42px', height: '42px' }}>
                            <i className="fa-solid fa-plus fs-5"></i>
                        </div>
                        <div>
                            <h5 className="fw-bold text-dark mb-0 font-space">Add Reflex Follower</h5>
                            <p className="text-secondary small mb-0">Link a follower broker account and set trade replication multipliers.</p>
                        </div>
                    </div>

                    <form onSubmit={handleAddFollower} className="row g-3">
                        <div className="col-md-3">
                            <label className="form-label small fw-semibold text-secondary">Select Broker Connection</label>
                            <select
                                className="form-select border-light-subtle bg-light text-dark"
                                value={selectedBrokerId}
                                onChange={e => setSelectedBrokerId(e.target.value)}
                                required
                            >
                                <option value="">-- Choose Broker --</option>
                                {availableBrokers.map(b => (
                                    <option key={b.id} value={b.id}>{b.brokerName} ({b.clientId})</option>
                                ))}
                            </select>
                        </div>

                        <div className="col-md-3">
                            <label className="form-label small fw-semibold text-secondary">Custom Label/Tag</label>
                            <input
                                type="text"
                                className="form-control border-light-subtle bg-light text-dark"
                                placeholder="e.g. Zerodha Slave 1"
                                value={name}
                                onChange={e => setName(e.target.value)}
                            />
                        </div>

                        <div className="col-md-2">
                            <label className="form-label small fw-semibold text-secondary">Quantity Mode</label>
                            <select
                                className="form-select border-light-subtle bg-light text-dark"
                                value={qtyMode}
                                onChange={e => setQtyMode(e.target.value)}
                            >
                                <option value="MULTIPLIER">Multiplier (Scale)</option>
                                <option value="FIXED">Fixed Qty</option>
                                <option value="CAPITAL">Capital-Based</option>
                            </select>
                        </div>

                        {qtyMode === 'MULTIPLIER' && (
                            <div className="col-md-2">
                                <label className="form-label small fw-semibold text-secondary">Multiplier Factor</label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0.1"
                                    className="form-control border-light-subtle bg-light text-dark"
                                    value={multiplier}
                                    onChange={e => setMultiplier(e.target.value)}
                                    required
                                />
                            </div>
                        )}

                        {qtyMode === 'FIXED' && (
                            <div className="col-md-2">
                                <label className="form-label small fw-semibold text-secondary">Fixed Qty Size</label>
                                <input
                                    type="number"
                                    min="1"
                                    className="form-control border-light-subtle bg-light text-dark"
                                    value={fixedQty}
                                    onChange={e => setFixedQty(e.target.value)}
                                    required
                                />
                            </div>
                        )}

                        {qtyMode === 'CAPITAL' && (
                            <>
                                <div className="col-md-2">
                                    <label className="form-label small fw-semibold text-secondary">Total Capital</label>
                                    <input
                                        type="number"
                                        min="1000"
                                        className="form-control border-light-subtle bg-light text-dark"
                                        value={capitalAllocation}
                                        onChange={e => setCapitalAllocation(e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="col-md-2">
                                    <label className="form-label small fw-semibold text-secondary">Allocated %</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="100"
                                        className="form-control border-light-subtle bg-light text-dark"
                                        value={capitalPercentage}
                                        onChange={e => setCapitalPercentage(e.target.value)}
                                        required
                                    />
                                </div>
                            </>
                        )}

                        <div className="col-md-2 d-flex align-items-end">
                            <button type="submit" className="btn btn-primary w-100 py-2 fw-semibold shadow-sm font-space">
                                Add Follower
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Followers Table list */}
            <div className="card border-0 p-4 shadow-sm" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)' }}>
                <div className="d-flex align-items-center mb-4 pb-3 border-bottom border-light">
                    <div className="bg-teal bg-opacity-10 text-teal rounded-circle p-2.5 me-3 d-flex align-items-center justify-content-center" style={{ width: '42px', height: '42px' }}>
                        <i className="fa-solid fa-people-group fs-5"></i>
                    </div>
                    <div>
                        <h5 className="fw-bold text-dark mb-0 font-space">Reflex Follower Directory</h5>
                        <p className="text-secondary small mb-0">Review settings, scale ratios, and individual trade multipliers.</p>
                    </div>
                </div>

                {error && (
                    <div className="alert alert-danger border-0 mb-4 py-2.5 px-3 rounded-3 d-flex align-items-center gap-2">
                        <i className="fa-solid fa-circle-exclamation text-danger fs-5"></i>
                        <span className="small fw-semibold">{error}</span>
                    </div>
                )}

                {followers.length === 0 ? (
                    <div className="text-center py-5">
                        <i className="fa-solid fa-users-slash text-muted fs-1 mb-3 opacity-30"></i>
                        <h6 className="text-dark fw-bold mb-1 font-space">No Followers Connected</h6>
                        <p className="text-secondary small mb-0">Add a follower account connection above to replicate Reflex signals.</p>
                    </div>
                ) : (
                    <div className="table-responsive">
                        <table className="table align-middle mb-0">
                            <thead>
                                <tr className="border-bottom text-muted" style={{ fontSize: '12px' }}>
                                    <th className="fw-semibold pb-3">Follower Label</th>
                                    <th className="fw-semibold pb-3">Replication Config</th>
                                    <th className="fw-semibold pb-3">Status</th>
                                    <th className="fw-semibold pb-3">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {followers.map(f => {
                                    const broker = brokers.find(b => b.id === f.broker_id) || {};
                                    return (
                                        <tr key={f.id} className="border-bottom border-light-subtle">
                                            <td>
                                                <strong className="text-dark font-space">{f.name}</strong>
                                                <div className="small text-secondary" style={{ fontSize: '11px' }}>
                                                    {broker.brokerName} / <code>{broker.clientId}</code>
                                                </div>
                                            </td>
                                            <td>
                                                {f.qty_mode === 'MULTIPLIER' && (
                                                    <span className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-10 px-2 py-1">
                                                        Multiplier: {f.multiplier}x
                                                    </span>
                                                )}
                                                {f.qty_mode === 'FIXED' && (
                                                    <span className="badge bg-purple bg-opacity-10 text-purple border border-purple border-opacity-10 px-2 py-1">
                                                        Fixed Qty: {f.fixed_qty}
                                                    </span>
                                                )}
                                                {f.qty_mode === 'CAPITAL' && (
                                                    <span className="badge bg-orange bg-opacity-10 text-orange border border-orange border-opacity-10 px-2 py-1">
                                                        Capital: ₹{f.capital_allocation} ({f.capital_percentage}%)
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <span className={`badge ${f.is_active && f.status === 'active' ? 'bg-success' : 'bg-warning'} bg-opacity-10 ${f.is_active && f.status === 'active' ? 'text-success' : 'text-warning'} border px-2.5 py-1 rounded-pill`} style={{ fontSize: '11px' }}>
                                                    {f.is_active && f.status === 'active' ? 'ACTIVE & LISTEN' : 'PAUSED'}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="d-flex gap-2">
                                                    <button
                                                        onClick={() => toggleFollowerActive(f)}
                                                        className="btn btn-outline-secondary btn-sm py-1 px-2.5 d-flex align-items-center gap-1"
                                                        style={{ borderRadius: '6px' }}
                                                    >
                                                        <i className={`fa-solid ${f.is_active && f.status === 'active' ? 'fa-pause text-warning' : 'fa-play text-success'}`}></i>
                                                        <span>{f.is_active && f.status === 'active' ? 'Pause' : 'Resume'}</span>
                                                    </button>

                                                    <button
                                                        onClick={() => setEditingFollower(f)}
                                                        className="btn btn-outline-secondary btn-sm py-1 px-2.5"
                                                        style={{ borderRadius: '6px' }}
                                                    >
                                                        <i className="fa-solid fa-pen-to-square"></i>
                                                    </button>

                                                    <button
                                                        onClick={() => handleDeleteFollower(f.id)}
                                                        className="btn btn-outline-danger btn-sm py-1 px-2.5"
                                                        style={{ borderRadius: '6px' }}
                                                    >
                                                        <i className="fa-solid fa-trash-can"></i>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Editing Follower Modal */}
            {editingFollower && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content border-0 p-3 shadow-lg" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px' }}>
                            <div className="modal-header border-0 pb-0">
                                <h5 className="modal-title fw-bold text-dark font-space">Edit Follower Config</h5>
                                <button type="button" className="btn-close" onClick={() => setEditingFollower(null)}></button>
                            </div>
                            <form onSubmit={handleUpdateFollower}>
                                <div className="modal-body py-3">
                                    <div className="mb-3">
                                        <label className="form-label small fw-semibold text-secondary">Follower Name</label>
                                        <input
                                            type="text"
                                            className="form-control bg-light text-dark border-light-subtle"
                                            value={editingFollower.name}
                                            onChange={e => setEditingFollower({ ...editingFollower, name: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="mb-3">
                                        <label className="form-label small fw-semibold text-secondary">Quantity Mode</label>
                                        <select
                                            className="form-select bg-light text-dark border-light-subtle"
                                            value={editingFollower.qty_mode}
                                            onChange={e => setEditingFollower({ ...editingFollower, qty_mode: e.target.value })}
                                        >
                                            <option value="MULTIPLIER">Multiplier (Scale)</option>
                                            <option value="FIXED">Fixed Qty</option>
                                            <option value="CAPITAL">Capital-Based</option>
                                        </select>
                                    </div>

                                    {editingFollower.qty_mode === 'MULTIPLIER' && (
                                        <div className="mb-3">
                                            <label className="form-label small fw-semibold text-secondary">Multiplier Factor</label>
                                            <input
                                                type="number"
                                                step="0.1"
                                                min="0.1"
                                                className="form-control bg-light text-dark border-light-subtle"
                                                value={editingFollower.multiplier}
                                                onChange={e => setEditingFollower({ ...editingFollower, multiplier: e.target.value })}
                                                required
                                            />
                                        </div>
                                    )}

                                    {editingFollower.qty_mode === 'FIXED' && (
                                        <div className="mb-3">
                                            <label className="form-label small fw-semibold text-secondary">Fixed Qty Size</label>
                                            <input
                                                type="number"
                                                min="1"
                                                className="form-control bg-light text-dark border-light-subtle"
                                                value={editingFollower.fixed_qty}
                                                onChange={e => setEditingFollower({ ...editingFollower, fixed_qty: e.target.value })}
                                                required
                                            />
                                        </div>
                                    )}

                                    {editingFollower.qty_mode === 'CAPITAL' && (
                                        <div className="row g-2">
                                            <div className="col-6 mb-3">
                                                <label className="form-label small fw-semibold text-secondary">Total Capital</label>
                                                <input
                                                    type="number"
                                                    min="1000"
                                                    className="form-control bg-light text-dark border-light-subtle"
                                                    value={editingFollower.capital_allocation}
                                                    onChange={e => setEditingFollower({ ...editingFollower, capital_allocation: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div className="col-6 mb-3">
                                                <label className="form-label small fw-semibold text-secondary">Allocated %</label>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max="100"
                                                    className="form-control bg-light text-dark border-light-subtle"
                                                    value={editingFollower.capital_percentage}
                                                    onChange={e => setEditingFollower({ ...editingFollower, capital_percentage: e.target.value })}
                                                    required
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="modal-footer border-0 pt-0 d-flex gap-2">
                                    <button type="button" className="btn btn-outline-secondary px-4 py-2 font-space" onClick={() => setEditingFollower(null)}>Cancel</button>
                                    <button type="submit" className="btn btn-primary px-4 py-2 font-space">Save Settings</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
