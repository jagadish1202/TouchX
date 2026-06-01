import React, { useState } from 'react';

function BasketOrder({
  basketOrders = [],
  onCreateBasket = () => { },
  onDeleteBasket = () => { },
  onExecuteBasket = () => { },
  activeBroker = null
}) {
  const [isCreating, setIsCreating] = useState(false);
  const [basketName, setBasketName] = useState('');
  const [legs, setLegs] = useState([
    { symbol: 'SENSEX 82000 CE', qty: 10, type: 'BUY' }
  ]);
  const [selectedBasketId, setSelectedBasketId] = useState(null);
  const [executingId, setExecutingId] = useState(null);

  const handleAddLeg = () => {
    setLegs([...legs, { symbol: 'SENSEX 82000 CE', qty: 10, type: 'BUY' }]);
  };

  const handleRemoveLeg = (idx) => {
    const updated = legs.filter((_, i) => i !== idx);
    setLegs(updated.length > 0 ? updated : [{ symbol: 'SENSEX 82000 CE', qty: 10, type: 'BUY' }]);
  };

  const handleLegChange = (idx, field, value) => {
    const updated = legs.map((leg, i) => {
      if (i === idx) {
        return { ...leg, [field]: field === 'qty' ? parseInt(value) || 0 : value };
      }
      return leg;
    });
    setLegs(updated);
  };

  const handleSaveBasket = async (e) => {
    e.preventDefault();
    if (!basketName.trim()) return;

    const success = await onCreateBasket({
      name: basketName,
      orders: legs
    });

    if (success) {
      setBasketName('');
      setLegs([{ symbol: 'SENSEX 82000 CE', qty: 10, type: 'BUY' }]);
      setIsCreating(false);
    }
  };

  const triggerExecute = async (basketId) => {
    try {
      setExecutingId(basketId);
      await onExecuteBasket(basketId);
    } finally {
      setExecutingId(null);
    }
  };

  const selectedBasket = basketOrders.find(b => b.id === selectedBasketId);

  return (
    <div className="pt-0 pb-2 animate__animated animate__fadeIn" style={{ minHeight: '180px', color: 'var(--text)' }}>
      <div className="row g-3">
        {/* Left Side: Basket Templates List */}
        <div className="col-12 col-md-5 col-lg-4">
          <div
            className="terminal-card-custom p-3 h-100"
            style={{
              backgroundColor: 'var(--bg-panel)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              minWidth: 0,
              wordWrap: 'break-word',
              backgroundClip: 'border-box'
            }}
          >
            <div className="d-flex align-items-center justify-content-between mb-2 border-bottom pb-2" style={{ borderColor: 'var(--border)' }}>
              <span className="fw-bold fs-6">Basket Templates</span>
              <button
                className="btn btn-xs btn-danger d-flex align-items-center gap-1.5 fw-bold"
                style={{ fontSize: '11px', backgroundColor: 'var(--red)', border: 'none', borderRadius: '4px', padding: '5px 10px' }}
                onClick={() => {
                  setIsCreating(true);
                  setSelectedBasketId(null);
                }}
              >
                <i className="fa-solid fa-plus"></i> New Basket
              </button>
            </div>

            {basketOrders.length === 0 ? (
              <div
                className="d-flex flex-column align-items-center justify-content-center text-center px-2"
                style={{ height: '140px', color: 'var(--text)' }}
              >
                <i className="fa-solid fa-folder-open mb-2 fs-3 text" style={{ opacity: 0.6 }}></i>
                <span className="small fw-semibold">No saved baskets found</span>
                <span className="text mt-1" style={{ fontSize: '10px' }}>Create custom basket triggers to place multi-leg orders instantly.</span>
              </div>
            ) : (
              <div className="d-flex flex-column gap-2" style={{ maxHeight: '350px', overflowY: 'auto' }}>
                {basketOrders.map(b => (
                  <div
                    key={b.id}
                    className="p-2.5 d-flex align-items-center justify-content-between rounded cursor-pointer border"
                    style={{
                      backgroundColor: selectedBasketId === b.id ? 'var(--bg-panel)' : 'transparent',
                      borderColor: selectedBasketId === b.id ? '#EF5350' : 'var(--border)',
                      transition: 'all 0.15s ease'
                    }}
                    onClick={() => {
                      setSelectedBasketId(b.id);
                      setIsCreating(false);
                    }}
                  >
                    <div className="text-start">
                      <span className="fw-bold d-block small">{b.name}</span>
                      <span className="text" style={{ fontSize: '10.5px' }}>{b.orders.length} leg(s) configured</span>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <i className="fa-solid fa-chevron-right text small"></i>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Construction / Details Panel */}
        <div className="col-12 col-md-7 col-lg-8">
          {isCreating ? (
            /* Creation Form */
            <form
              onSubmit={handleSaveBasket}
              className="terminal-card-custom p-3 h-100"
              style={{
                backgroundColor: 'var(--bg-panel)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                minWidth: 0,
                wordWrap: 'break-word',
                backgroundClip: 'border-box'
              }}
            >
              <div className="d-flex align-items-center justify-content-between mb-2 border-bottom pb-2" style={{ borderColor: 'var(--border)' }}>
                <span className="fw-bold fs-6 text-danger">Create Execution Basket</span>
                <button
                  type="button"
                  className="btn btn-link p-0 text border-0 small text-decoration-none"
                  onClick={() => setIsCreating(false)}
                >
                  Cancel
                </button>
              </div>

              {/* Basket Name */}
              <div className="mb-3 text-start">
                <label className="form-label small fw-semibold text mb-1">Basket Name</label>
                <input
                  type="text"
                  className="form-control"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                    fontSize: '13px'
                  }}
                  placeholder="e.g. Bull Call Spread"
                  value={basketName}
                  onChange={(e) => setBasketName(e.target.value)}
                  required
                />
              </div>

              {/* Dynamic Leg Inputs */}
              <div className="mb-3 text-start">
                <div className="d-flex align-items-center justify-content-between mb-1.5">
                  <label className="form-label small fw-semibold text m-0">Leg Configurations</label>
                  <button
                    type="button"
                    className="btn btn-xs btn-outline-secondary py-0.5 px-2 border"
                    style={{ fontSize: '11px', borderColor: 'var(--border)', color: 'var(--text)', borderRadius: '3px' }}
                    onClick={handleAddLeg}
                  >
                    + Add Leg
                  </button>
                </div>

                <div className="d-flex flex-column gap-2" style={{ maxHeight: '200px', overflowY: 'auto' }}>
                  {legs.map((leg, idx) => (
                    <div className="row g-1 align-items-center" key={idx}>
                      {/* Symbol */}
                      <div className="col-5">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)', color: 'var(--text)', fontSize: '12px' }}
                          placeholder="Symbol Name"
                          value={leg.symbol}
                          onChange={(e) => handleLegChange(idx, 'symbol', e.target.value)}
                          required
                        />
                      </div>
                      {/* Qty */}
                      <div className="col-3">
                        <input
                          type="number"
                          className="form-control form-control-sm text-end"
                          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)', color: 'var(--text)', fontSize: '12px' }}
                          placeholder="Qty"
                          value={leg.qty}
                          onChange={(e) => handleLegChange(idx, 'qty', e.target.value)}
                          required
                        />
                      </div>
                      {/* Type (BUY/SELL) */}
                      <div className="col-3">
                        <select
                          className="form-select form-select-sm"
                          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)', color: 'var(--text)', fontSize: '12px' }}
                          value={leg.type}
                          onChange={(e) => handleLegChange(idx, 'type', e.target.value)}
                        >
                          <option value="BUY">BUY</option>
                          <option value="SELL">SELL</option>
                        </select>
                      </div>
                      {/* Remove Button */}
                      <div className="col-1 text-center">
                        <button
                          type="button"
                          className="btn btn-link text-danger p-0 border-0"
                          onClick={() => handleRemoveLeg(idx)}
                        >
                          <i className="fa-solid fa-trash-can small"></i>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-auto d-flex justify-content-end gap-2 pt-2 border-top" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="submit"
                  className="btn btn-sm btn-success fw-semibold"
                  style={{ backgroundColor: 'var(--green)', border: 'none', minWidth: '100px' }}
                >
                  Save Basket
                </button>
              </div>
            </form>
          ) : selectedBasket ? (
            /* Selected Basket Details */
            <div
              className="terminal-card-custom p-3 h-100 text-start"
              style={{
                backgroundColor: 'var(--bg-panel)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                minWidth: 0,
                wordWrap: 'break-word',
                backgroundClip: 'border-box'
              }}
            >
              <div className="d-flex align-items-center justify-content-between mb-2 border-bottom pb-2" style={{ borderColor: 'var(--border)' }}>
                <div>
                  <span className="fw-bold fs-6 d-block">{selectedBasket.name}</span>
                  <span className="text" style={{ fontSize: '10px' }}>Created: {new Date(selectedBasket.created_at).toLocaleString()}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-xs btn-outline-danger px-2 border"
                  style={{ fontSize: '11px', borderColor: 'var(--red)', color: 'var(--red)', borderRadius: '4px' }}
                  onClick={() => onDeleteBasket(selectedBasket.id)}
                >
                  Delete Basket
                </button>
              </div>

              {/* Legs Table */}
              <div className="table-responsive mb-3" style={{ maxHeight: '200px', overflowY: 'auto' }}>
                <table className="table table-hover align-middle mb-0" style={{ fontSize: '12px', color: 'var(--text)' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                      <th className="p-1.5">#</th>
                      <th className="p-1.5">Symbol</th>
                      <th className="p-1.5">Type</th>
                      <th className="p-1.5 text-end">Quantity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedBasket.orders.map((leg, index) => (
                      <tr key={index} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td className="p-1.5 text">{index + 1}</td>
                        <td className="p-1.5 fw-bold">{leg.symbol}</td>
                        <td className="p-1.5">
                          <span className="fw-bold" style={{ color: leg.type === 'BUY' ? 'var(--green)' : 'var(--red)' }}>
                            {leg.type}
                          </span>
                        </td>
                        <td className="p-1.5 text-end fw-semibold">{leg.qty}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Execute Section with Micro-Animations */}
              <div className="mt-auto pt-3 border-top d-flex align-items-center justify-content-between" style={{ borderColor: 'var(--border)' }}>
                <span className="small text">
                  Executing via: <strong style={{ color: 'var(--text)' }}>{activeBroker ? activeBroker.brokerName : 'NONE (Default Gate)'}</strong>
                </span>

                <button
                  className={`btn fw-bold d-flex align-items-center gap-2 justify-content-center ${executingId === selectedBasket.id ? 'btn-secondary' : 'btn-danger'}`}
                  style={{
                    backgroundColor: executingId === selectedBasket.id ? 'var(--border)' : '#EF5350',
                    border: 'none',
                    boxShadow: '0 4px 12px rgba(239, 83, 80, 0.3)',
                    transition: 'all 0.2s ease',
                    minWidth: '150px'
                  }}
                  onClick={() => triggerExecute(selectedBasket.id)}
                  disabled={executingId === selectedBasket.id}
                >
                  {executingId === selectedBasket.id ? (
                    <>
                      <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                      Executing...
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-bolt"></i> Execute Basket
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            /* Empty State Details Panel */
            <div
              className="terminal-card-custom p-3 h-100 d-flex flex-column align-items-center justify-content-center text-center"
              style={{
                backgroundColor: 'var(--bg-panel)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                height: '140px',
                position: 'relative',
                minWidth: 0,
                wordWrap: 'break-word',
                backgroundClip: 'border-box'
              }}
            >
              <i className="fa-solid fa-list-check mb-2 fs-3 text" style={{ opacity: 0.6 }}></i>
              <span className="fw-bold small" style={{ color: 'var(--text)' }}>No Template Selected</span>
              <span className="text mt-1" style={{ fontSize: '11px', maxWidth: '300px' }}>
                Select a basket template from the left panel to review its components and trigger single-click execution.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default React.memo(BasketOrder);

