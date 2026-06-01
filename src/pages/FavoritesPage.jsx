import React, { useState, useEffect } from 'react';

export default function FavoritesPage() {
  const [watchlist, setWatchlist] = useState(() => {
    const saved = localStorage.getItem('favorites_watchlist');
    return saved ? JSON.parse(saved) : [
      { id: '1', symbol: 'RELIANCE', exchange: 'NSE', ltp: 2452.15, change: 1.25 },
      { id: '2', symbol: 'INFOSYS', exchange: 'NSE', ltp: 1420.40, change: -0.85 },
      { id: '3', symbol: 'TATASTEEL', exchange: 'NSE', ltp: 122.95, change: 2.10 },
      { id: '4', symbol: 'NIFTY 50', exchange: 'NSE', ltp: 22482.15, change: 1.20 }
    ];
  });

  const [symbolInput, setSymbolInput] = useState('');
  const [exchangeInput, setExchangeInput] = useState('NSE');
  
  // Custom user settings
  const [defaultQty, setDefaultQty] = useState(() => localStorage.getItem('pref_default_qty') || '10');
  const [defaultType, setDefaultType] = useState(() => localStorage.getItem('pref_default_type') || 'MARKET');
  const [askConfirmation, setAskConfirmation] = useState(() => {
    const saved = localStorage.getItem('pref_ask_confirm');
    return saved !== 'false';
  });

  const [message, setMessage] = useState(null);

  useEffect(() => {
    localStorage.setItem('favorites_watchlist', JSON.stringify(watchlist));
  }, [watchlist]);

  const handleAddSymbol = (e) => {
    e.preventDefault();
    if (!symbolInput) return;

    const newSymbol = {
      id: Math.random().toString(),
      symbol: symbolInput.toUpperCase().trim(),
      exchange: exchangeInput,
      ltp: Math.floor(Math.random() * 2000) + 50,
      change: parseFloat((Math.random() * 6 - 3).toFixed(2))
    };

    setWatchlist([...watchlist, newSymbol]);
    setSymbolInput('');
  };

  const handleRemoveSymbol = (id) => {
    setWatchlist(watchlist.filter(item => item.id !== id));
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    localStorage.setItem('pref_default_qty', defaultQty);
    localStorage.setItem('pref_default_type', defaultType);
    localStorage.setItem('pref_ask_confirm', askConfirmation.toString());

    setMessage('Trading configurations saved successfully.');
    setTimeout(() => setMessage(null), 3000);
  };

  return (
    <div className="container-fluid">
      <div className="mb-4">
        <h2 className="fw-bold text-white">Trading Preferences & Personalization</h2>
        <p className="text-secondary">Save watchlists, hotkeys, and order configuration properties.</p>
      </div>

      {message && (
        <div className="alert alert-success border-success bg-dark-slate text-success mb-4 p-3">
          <span>{message}</span>
        </div>
      )}

      <div className="row g-4">
        {/* Watchlist management */}
        <div className="col-lg-7">
          <div className="card-premium h-100">
            <div className="card-header-premium d-flex justify-content-between align-items-center">
              <span>Watchlist Instrument Registry</span>
              <form onSubmit={handleAddSymbol} className="d-flex gap-2">
                <select 
                  className="form-select bg-dark border-secondary text-white btn-sm py-0" 
                  style={{ width: '80px', fontSize: '12px' }}
                  value={exchangeInput}
                  onChange={(e) => setExchangeInput(e.target.value)}
                >
                  <option value="NSE">NSE</option>
                  <option value="BSE">BSE</option>
                  <option value="MCX">MCX</option>
                </select>
                <input 
                  type="text" 
                  className="form-control bg-dark border-secondary text-white btn-sm py-0" 
                  style={{ width: '120px', fontSize: '12px' }}
                  placeholder="e.g. SBIN" 
                  value={symbolInput}
                  onChange={(e) => setSymbolInput(e.target.value)}
                />
                <button type="submit" className="btn btn-teal btn-sm py-1">Add</button>
              </form>
            </div>
            <div className="p-3">
              {watchlist.length === 0 ? (
                <div className="text-center py-5">
                  <i className="fa-solid fa-star text-muted fs-1 mb-3"></i>
                  <p className="text-secondary small">Your custom watchlist is empty. Add a symbol above.</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-premium align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Exchange</th>
                        <th>Symbol</th>
                        <th className="text-end">Last Price</th>
                        <th className="text-end">24h Change</th>
                        <th className="text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {watchlist.map(item => (
                        <tr key={item.id}>
                          <td><span className="badge bg-secondary">{item.exchange}</span></td>
                          <td><strong className="text-white">{item.symbol}</strong></td>
                          <td className="text-end fw-semibold text-white">₹{item.ltp.toFixed(2)}</td>
                          <td className={`text-end fw-semibold ${item.change >= 0 ? 'text-success' : 'text-danger'}`}>
                            {item.change >= 0 ? `+${item.change}%` : `${item.change}%`}
                          </td>
                          <td className="text-center">
                            <button 
                              onClick={() => handleRemoveSymbol(item.id)}
                              className="btn btn-outline-danger btn-sm p-1.5"
                              title="Delete symbol"
                            >
                              <i className="fa-solid fa-trash-can"></i>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Global Trading Preferences settings */}
        <div className="col-lg-5">
          <div className="card-premium h-100">
            <div className="card-header-premium">
              <i className="fa-solid fa-gears text-primary me-2"></i>Global Execution Defaults
            </div>
            <div className="p-3">
              <form onSubmit={handleSaveSettings}>
                <div className="mb-3">
                  <label className="form-label small text-muted fw-semibold">Default Order Quantity</label>
                  <input 
                    type="number" 
                    className="form-control bg-dark border-secondary text-white" 
                    min="1" 
                    value={defaultQty}
                    onChange={(e) => setDefaultQty(e.target.value)}
                    required
                  />
                  <div className="form-text text-secondary" style={{ fontSize: '11px' }}>
                    Auto-populates inside the dynamic order panels when swapping active instrument tabs.
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label small text-muted fw-semibold">Default Transaction Type</label>
                  <select 
                    className="form-select bg-dark border-secondary text-white"
                    value={defaultType}
                    onChange={(e) => setDefaultType(e.target.value)}
                  >
                    <option value="MARKET">Market Execution</option>
                    <option value="LIMIT">Limit Placement</option>
                  </select>
                </div>

                <div className="form-check mb-4">
                  <input 
                    className="form-check-input bg-dark border-secondary" 
                    type="checkbox" 
                    id="askConfirmation"
                    checked={askConfirmation}
                    onChange={(e) => setAskConfirmation(e.target.checked)}
                  />
                  <label className="form-check-label text-white small" htmlFor="askConfirmation">
                    Ask for order confirmation prompts before routing trades to broker APIs.
                  </label>
                </div>

                <button type="submit" className="btn btn-teal w-100 py-2">
                  <i className="fa-solid fa-floppy-disk me-2"></i>Save Preferences
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
