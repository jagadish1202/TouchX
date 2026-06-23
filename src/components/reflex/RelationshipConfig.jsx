import React, { useState, useEffect } from 'react';
import { api } from '../../utils/api';

export default function RelationshipConfig({ refreshTrigger }) {
    const [relationships, setRelationships] = useState([]);
    const [masters, setMasters] = useState([]);
    const [followers, setFollowers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // Form states
    const [selectedMasterId, setSelectedMasterId] = useState('');
    const [selectedFollowerId, setSelectedFollowerId] = useState('');
    const [copyMode, setCopyMode] = useState('FULL');
    const [allowedSymbols, setAllowedSymbols] = useState('');

    const [editingRel, setEditingRel] = useState(null);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [mastersRes, followersRes, relsRes] = await Promise.all([
                api.get('/api/v1/copy-trading/masters'),
                api.get('/api/v1/copy-trading/followers'),
                api.get('/api/v1/copy-trading/relationships')
            ]);

            if (mastersRes.success) setMasters(mastersRes.masters);
            if (followersRes.success) setFollowers(followersRes.followers);
            if (relsRes.success) setRelationships(relsRes.relationships);
        } catch (err) {
            setError(err.message || 'Failed to fetch Reflex relationship maps.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [refreshTrigger]);

    const handleCreateRelationship = async (e) => {
        e.preventDefault();
        if (!selectedMasterId || !selectedFollowerId) return;
        setError(null);
        try {
            const res = await api.post('/api/v1/copy-trading/relationships', {
                master_account_id: selectedMasterId,
                follower_account_id: selectedFollowerId,
                copy_mode: copyMode,
                allowed_symbols: allowedSymbols
            });
            if (res.success && res.relationship) {
                setRelationships(prev => [...prev, res.relationship]);
                // Reset
                setSelectedMasterId('');
                setSelectedFollowerId('');
                setCopyMode('FULL');
                setAllowedSymbols('');
            }
        } catch (err) {
            setError(err.message || 'Failed to create Reflex relationship mapping.');
        }
    };

    const handleUpdateRelationship = async (e) => {
        e.preventDefault();
        if (!editingRel) return;
        setError(null);
        try {
            const res = await api.put(`/api/v1/copy-trading/relationships/${editingRel.id}`, {
                copy_mode: editingRel.copy_mode,
                allowed_symbols: editingRel.allowed_symbols,
                is_active: editingRel.is_active
            });
            if (res.success && res.relationship) {
                setRelationships(prev => prev.map(r => r.id === editingRel.id ? res.relationship : r));
                setEditingRel(null);
            }
        } catch (err) {
            setError(err.message || 'Failed to update relationship settings.');
        }
    };

    const handleDeleteRelationship = async (id) => {
        if (!window.confirm('Are you sure you want to remove this Reflex route?')) return;
        setError(null);
        try {
            const res = await api.delete(`/api/v1/copy-trading/relationships/${id}`);
            if (res.success) {
                setRelationships(prev => prev.filter(r => r.id !== id));
            }
        } catch (err) {
            setError(err.message || 'Failed to delete relationship.');
        }
    };

    return (
        <div className="d-flex flex-column gap-4">
            {/* Create Map Form */}
            {masters.length > 0 && followers.length > 0 && (
                <div className="card border-0 p-4 shadow-sm" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)' }}>
                    <div className="d-flex align-items-center mb-4 pb-3 border-bottom border-light">
                        <div className="bg-primary bg-opacity-10 text-primary rounded-circle p-2.5 me-3 d-flex align-items-center justify-content-center" style={{ width: '42px', height: '42px' }}>
                            <i className="fa-solid fa-route fs-5"></i>
                        </div>
                        <div>
                            <h5 className="fw-bold text-dark mb-0 font-space">Establish Reflex Routes</h5>
                            <p className="text-secondary small mb-0">Map a Master signal source to a Follower execution broker via Reflex.</p>
                        </div>
                    </div>

                    <form onSubmit={handleCreateRelationship} className="row g-3">
                        <div className="col-md-3">
                            <label className="form-label small fw-semibold text-secondary">Signal Master Source</label>
                            <select
                                className="form-select border-light-subtle bg-light text-dark"
                                value={selectedMasterId}
                                onChange={e => setSelectedMasterId(e.target.value)}
                                required
                            >
                                <option value="">-- Choose Master --</option>
                                {masters.map(m => (
                                    <option key={m.id} value={m.id}>{m.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="col-md-3">
                            <label className="form-label small fw-semibold text-secondary">Target Follower</label>
                            <select
                                className="form-select border-light-subtle bg-light text-dark"
                                value={selectedFollowerId}
                                onChange={e => setSelectedFollowerId(e.target.value)}
                                required
                            >
                                <option value="">-- Choose Follower --</option>
                                {followers.map(f => (
                                    <option key={f.id} value={f.id}>{f.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="col-md-2">
                            <label className="form-label small fw-semibold text-secondary">Reflex Mode</label>
                            <select
                                className="form-select border-light-subtle bg-light text-dark"
                                value={copyMode}
                                onChange={e => setCopyMode(e.target.value)}
                            >
                                <option value="FULL">Full Copy (Auto)</option>
                                <option value="MANUAL">Manual Approval</option>
                                <option value="SYMBOL">Symbol Based</option>
                            </select>
                        </div>

                        <div className="col-md-2">
                            <label className="form-label small fw-semibold text-secondary">Allowed Symbols</label>
                            <input
                                type="text"
                                className="form-control border-light-subtle bg-light text-dark"
                                placeholder="e.g. NIFTY, INFY (leave empty for all)"
                                value={allowedSymbols}
                                onChange={e => setAllowedSymbols(e.target.value)}
                                disabled={copyMode !== 'SYMBOL'}
                            />
                        </div>

                        <div className="col-md-2 d-flex align-items-end">
                            <button type="submit" className="btn btn-primary w-100 py-2 fw-semibold shadow-sm font-space">
                                Link Route
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Relationships Map Directory */}
            <div className="card border-0 p-4 shadow-sm" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)' }}>
                <div className="d-flex align-items-center mb-4 pb-3 border-bottom border-light">
                    <div className="bg-teal bg-opacity-10 text-teal rounded-circle p-2.5 me-3 d-flex align-items-center justify-content-center" style={{ width: '42px', height: '42px' }}>
                        <i className="fa-solid fa-map-location-dot fs-5"></i>
                    </div>
                    <div>
                        <h5 className="fw-bold text-dark mb-0 font-space">Active Reflex Routes Map</h5>
                        <p className="text-secondary small mb-0">Monitor active links between Masters and Followers.</p>
                    </div>
                </div>

                {error && (
                    <div className="alert alert-danger border-0 mb-4 py-2.5 px-3 rounded-3 d-flex align-items-center gap-2">
                        <i className="fa-solid fa-circle-exclamation text-danger fs-5"></i>
                        <span className="small fw-semibold">{error}</span>
                    </div>
                )}

                {relationships.length === 0 ? (
                    <div className="text-center py-5">
                        <i className="fa-solid fa-shuffle text-muted fs-1 mb-3 opacity-30"></i>
                        <h6 className="text-dark fw-bold mb-1 font-space">No Active Reflex Routes</h6>
                        <p className="text-secondary small mb-0">Link a Master account and Follower above to set up trade flows.</p>
                    </div>
                ) : (
                    <div className="table-responsive">
                        <table className="table align-middle mb-0">
                            <thead>
                                <tr className="border-bottom text-muted" style={{ fontSize: '12px' }}>
                                    <th className="fw-semibold pb-3">Route Mapping</th>
                                    <th className="fw-semibold pb-3">Reflex Execution Mode</th>
                                    <th className="fw-semibold pb-3">Symbol Bounds</th>
                                    <th className="fw-semibold pb-3">Route Link Status</th>
                                    <th className="fw-semibold pb-3">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {relationships.map(r => {
                                    const masterObj = masters.find(m => m.id === r.master_account_id) || {};
                                    const followerObj = followers.find(f => f.id === r.follower_account_id) || {};

                                    return (
                                        <tr key={r.id} className="border-bottom border-light-subtle">
                                            <td>
                                                <div className="d-flex align-items-center gap-3">
                                                    <div>
                                                        <span className="fw-bold text-dark font-space">{masterObj.name || 'Unknown Master'}</span>
                                                        <div className="small text-muted font-monospace" style={{ fontSize: '10px' }}>Master ID: {r.master_account_id.substring(0, 8)}...</div>
                                                    </div>
                                                    <i className="fa-solid fa-circle-arrow-right text-primary fs-5"></i>
                                                    <div>
                                                        <span className="fw-semibold text-dark font-space">{followerObj.name || 'Unknown Follower'}</span>
                                                        <div className="small text-muted font-monospace" style={{ fontSize: '10px' }}>Follower ID: {r.follower_account_id.substring(0, 8)}...</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <span className={`badge ${r.copy_mode === 'FULL' ? 'bg-success' : r.copy_mode === 'MANUAL' ? 'bg-warning' : 'bg-info'} bg-opacity-10 ${r.copy_mode === 'FULL' ? 'text-success' : r.copy_mode === 'MANUAL' ? 'text-warning' : 'text-info'} border px-2.5 py-1 rounded`} style={{ fontSize: '11px' }}>
                                                    {r.copy_mode}
                                                </span>
                                            </td>
                                            <td>
                                                <span className="text-secondary small font-monospace">
                                                    {r.allowed_symbols || 'ALL SYMBOLS'}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`badge ${r.is_active ? 'bg-success' : 'bg-danger'} bg-opacity-10 ${r.is_active ? 'text-success' : 'text-danger'} border px-2 py-0.5 rounded-pill`} style={{ fontSize: '10px' }}>
                                                    {r.is_active ? 'CONNECTED' : 'DISCONNECTED'}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="d-flex gap-2">
                                                    <button
                                                        onClick={() => setEditingRel(r)}
                                                        className="btn btn-outline-secondary btn-sm py-1 px-2.5"
                                                        style={{ borderRadius: '6px' }}
                                                    >
                                                        <i className="fa-solid fa-pen-to-square"></i>
                                                    </button>

                                                    <button
                                                        onClick={() => handleDeleteRelationship(r.id)}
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

            {/* Editing Rel Modal */}
            {editingRel && (
                <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content border-0 p-3 shadow-lg" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px' }}>
                            <div className="modal-header border-0 pb-0">
                                <h5 className="modal-title fw-bold text-dark font-space">Edit Route Config</h5>
                                <button type="button" className="btn-close" onClick={() => setEditingRel(null)}></button>
                            </div>
                            <form onSubmit={handleUpdateRelationship}>
                                <div className="modal-body py-3">
                                    <div className="mb-3">
                                        <label className="form-label small fw-semibold text-secondary">Reflex Mode</label>
                                        <select
                                            className="form-select bg-light text-dark border-light-subtle"
                                            value={editingRel.copy_mode}
                                            onChange={e => setEditingRel({ ...editingRel, copy_mode: e.target.value })}
                                        >
                                            <option value="FULL">Full Copy (Auto)</option>
                                            <option value="MANUAL">Manual Approval</option>
                                            <option value="SYMBOL">Symbol Based</option>
                                        </select>
                                    </div>

                                    <div className="mb-3">
                                        <label className="form-label small fw-semibold text-secondary">Allowed Symbols</label>
                                        <input
                                            type="text"
                                            className="form-control bg-light text-dark border-light-subtle"
                                            value={editingRel.allowed_symbols || ''}
                                            onChange={e => setEditingRel({ ...editingRel, allowed_symbols: e.target.value })}
                                            disabled={editingRel.copy_mode !== 'SYMBOL'}
                                            placeholder="e.g. NIFTY, RELIANCE"
                                        />
                                    </div>

                                    <div className="mb-3 form-check form-switch">
                                        <input
                                            className="form-check-input"
                                            type="checkbox"
                                            role="switch"
                                            id="edit-rel-active-switch"
                                            checked={editingRel.is_active}
                                            onChange={e => setEditingRel({ ...editingRel, is_active: e.target.checked })}
                                        />
                                        <label className="form-check-label small fw-semibold text-secondary" htmlFor="edit-rel-active-switch">Route Active</label>
                                    </div>
                                </div>
                                <div className="modal-footer border-0 pt-0 d-flex gap-2">
                                    <button type="button" className="btn btn-outline-secondary px-4 py-2 font-space" onClick={() => setEditingRel(null)}>Cancel</button>
                                    <button type="submit" className="btn btn-primary px-4 py-2 font-space">Save Route</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
