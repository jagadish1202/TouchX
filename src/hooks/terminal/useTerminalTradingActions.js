import { useState, useCallback } from 'react';
import { api as baseApi } from '../../utils/api';

// Helper to parse option symbol components (underlying, optionType, strike) for matching
const parseSymbolComponents = (sym) => {
  if (!sym) return null;
  const upper = sym.toUpperCase().trim();

  let optionType = null;
  if (upper.endsWith('CE') || upper.includes(' CE ') || upper.includes('-CE') || upper.includes(' CE')) {
    optionType = 'CE';
  } else if (upper.endsWith('PE') || upper.includes(' PE ') || upper.includes('-PE') || upper.includes(' PE')) {
    optionType = 'PE';
  }

  let underlying = null;
  const underlyings = ['BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTY', 'SENSEX', 'BANKEX', 'CRUDEOIL', 'GOLD'];
  for (const u of underlyings) {
    if (upper.includes(u)) {
      underlying = u;
      break;
    }
  }
  if (!underlying) {
    underlying = upper.split(/[- ]/)[0];
  }

  let strike = null;
  if (optionType) {
    const parts = upper.replace(/-/g, ' ').split(/\s+/);
    const cePeIdx = parts.findIndex(p => p === optionType || p.endsWith(optionType));
    if (cePeIdx > 0) {
      const potentialStrikeStr = parts[cePeIdx - 1].replace(/[^0-9.]/g, '');
      const potentialStrike = parseFloat(potentialStrikeStr);
      if (!isNaN(potentialStrike)) {
        strike = potentialStrike;
      }
    }

    if (strike === null) {
      const numbers = upper.match(/\d+(\.\d+)?/g);
      if (numbers) {
        for (let i = numbers.length - 1; i >= 0; i--) {
          const num = parseFloat(numbers[i]);
          if (num >= 100) {
            strike = num;
            break;
          }
        }
      }
    }
  }

  return { underlying, optionType, strike };
};

const matchSymbols = (sym1, sym2) => {
  if (!sym1 || !sym2) return false;
  const p1 = parseSymbolComponents(sym1);
  const p2 = parseSymbolComponents(sym2);
  if (!p1 || !p2) return false;

  if (p1.optionType && p2.optionType) {
    return p1.underlying === p2.underlying &&
      p1.optionType === p2.optionType &&
      Math.abs(p1.strike - p2.strike) < 0.1;
  }

  const clean1 = sym1.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const clean2 = sym2.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return clean1 === clean2;
};

export function useTerminalTradingActions({
  selectedBrokerId,
  selectedBroker,
  exchange,
  orderType,
  entryZone,
  qty,
  subscription,
  symbol,
  expiry,
  optionChainData,
  fetchTerminalData,
  oneTouch,
  isKillSwitchActive,
  setIsKillSwitchActive,
  product,
  positions,
  setPositions,
  orders = [],
  setOrders,
  triggerToast,
  setBasketOrders,
  pendingRatProtectionsRef,
  isPaper = false,
  segment = 'OPTIONS',
  resolvedFuturesContract = null
}) {
  // Local wrapper to intercept API requests and inject paper trading flags transparently
  const api = {
    ...baseApi,
    post: async (url, payload, ...args) => {
      let finalUrl = url;
      let finalPayload = payload;
      if (isPaper && url.startsWith('/api/v1/trading/')) {
        if (!finalUrl.includes('is_paper=')) {
          finalUrl = `${url}${url.includes('?') ? '&' : '?'}is_paper=true`;
        }
        if (payload && typeof payload === 'object') {
          finalPayload = { ...payload, is_paper: true };
        } else if (!payload) {
          finalPayload = { is_paper: true };
        }
      }
      return baseApi.post(finalUrl, finalPayload, ...args);
    },
    get: async (url, ...args) => {
      let finalUrl = url;
      if (isPaper && url.startsWith('/api/v1/trading/')) {
        if (!finalUrl.includes('is_paper=')) {
          finalUrl = `${url}${url.includes('?') ? '&' : '?'}is_paper=true`;
        }
      }
      return baseApi.get(finalUrl, ...args);
    },
    delete: async (url, ...args) => {
      let finalUrl = url;
      if (isPaper && url.startsWith('/api/v1/trading/')) {
        if (!finalUrl.includes('is_paper=')) {
          finalUrl = `${url}${url.includes('?') ? '&' : '?'}is_paper=true`;
        }
      }
      return baseApi.delete(finalUrl, ...args);
    },
    put: async (url, payload, ...args) => {
      let finalUrl = url;
      let finalPayload = payload;
      if (isPaper && url.startsWith('/api/v1/trading/')) {
        if (!finalUrl.includes('is_paper=')) {
          finalUrl = `${url}${url.includes('?') ? '&' : '?'}is_paper=true`;
        }
        if (payload && typeof payload === 'object') {
          finalPayload = { ...payload, is_paper: true };
        } else if (!payload) {
          finalPayload = { is_paper: true };
        }
      }
      return baseApi.put(finalUrl, finalPayload, ...args);
    }
  };

  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
  const [limitModalData, setLimitModalData] = useState(null);
  const [isKillSwitchModalOpen, setIsKillSwitchModalOpen] = useState(false);

  const handleCreateBasket = useCallback(async (basketPayload) => {
    try {
      const res = await api.post('/api/v1/trading/basket-orders', basketPayload);
      if (res && res.success) {
        triggerToast(`Basket "${basketPayload.name}" saved successfully.`, 'success');
        const basketRes = await api.get('/api/v1/trading/basket-orders');
        if (basketRes && basketRes.success) {
          setBasketOrders(basketRes.baskets);
        }
        return true;
      }
      return false;
    } catch (err) {
      console.error("Error creating basket:", err);
      triggerToast(err.message || 'Error saving basket order', 'danger');
      return false;
    }
  }, [setBasketOrders, triggerToast]);

  const handleLimitModalConfirm = useCallback(async (modalPayload) => {
    if (isKillSwitchActive) {
      triggerToast('Order rejected: Kill Switch is active. Trading is disabled for the rest of the day.', 'danger');
      return;
    }
    if (!modalPayload.keepOpen) {
      setIsLimitModalOpen(false);
    }
    if (!selectedBrokerId || !limitModalData) return;

    const brokerLabel = selectedBroker ? selectedBroker.brokerName : 'UPSTOX';

    try {
      const payload = {
        broker_id: selectedBrokerId,
        trading_symbol: limitModalData.tradingSymbol || `${limitModalData.symbol} ${limitModalData.strikeName}`,
        exchange: exchange,
        transaction_type: modalPayload.transactionType,
        order_type: modalPayload.orderType,
        quantity: modalPayload.quantity,
        price: modalPayload.price,
        trigger_price: modalPayload.triggerPrice,
        entry_zone: modalPayload.entryZone,
        product: modalPayload.productType || product,
        security_id: limitModalData.securityId || null,
        expiry: limitModalData.expiry || null
      };

      console.log('Placing order from limit modal with payload:', JSON.stringify(payload, null, 2));
      const res = await api.post('/api/v1/trading/order', payload);
      if (res && res.success) {
        triggerToast(`Order submitted: ${modalPayload.transactionType} ${modalPayload.quantity} of ${limitModalData.tradingSymbol || `${limitModalData.symbol} ${limitModalData.strikeName}`} via ${brokerLabel}`, 'success');
        await fetchTerminalData({ orders: true });
      } else {
        const failMsg = (res && typeof res === 'object')
          ? (res.detail || res.message || res.msg || 'Failed to place order')
          : 'Failed to place order';
        triggerToast(typeof failMsg === 'string' ? failMsg : JSON.stringify(failMsg), 'danger');
      }
    } catch (err) {
      console.error("Error placing order from modal:", err);
      let errMsg = 'Error executing order';
      if (err instanceof Error) {
        errMsg = err.message || errMsg;
      } else if (typeof err === 'string') {
        errMsg = err;
      } else if (err && typeof err === 'object') {
        errMsg = err.detail || err.message || err.msg || JSON.stringify(err);
      }
      triggerToast(typeof errMsg === 'string' ? errMsg : String(errMsg), 'danger');
      await fetchTerminalData({ orders: true });
    }
  }, [selectedBrokerId, limitModalData, selectedBroker, exchange, fetchTerminalData, isKillSwitchActive, product, triggerToast]);

  const handlePlaceOrder = useCallback(async (strikeName, type, strikePrice, options = {}) => {
    if (!selectedBrokerId || !selectedBroker) {
      triggerToast('Please select broker first', 'warning');
      return;
    }
    if (!strikeName || typeof strikeName !== 'string') {
      triggerToast('Order rejected: Invalid strike name.', 'danger');
      return;
    }
    if (isKillSwitchActive) {
      triggerToast('Order rejected: Kill Switch is active. Trading is disabled for the rest of the day.', 'danger');
      return;
    }
    console.log('=== HANDLEPLACEORDER CALLED ===');
    console.log('Parameters:', { strikeName, type, strikePrice, options });
    console.log('Context:', {
      selectedBrokerId,
      symbol,
      exchange,
      orderType,
      qty: parseInt(qty),
      timestamp: new Date().toISOString(),
      subscriptionActive: subscription?.active
    });

    if (!subscription?.active) {
      triggerToast('Order rejected: Please buy an active TouchX subscription package first.', 'danger');
      return;
    }

    const isRatOrder = options.sl !== undefined;
    if (isRatOrder) {
      const ratOrdersToday = orders.filter(o => (o.is_rat || (o.product && o.product.includes('(RAT)'))) && o.status !== 'CANCELLED' && o.status !== 'REJECTED');
      if (ratOrdersToday.length >= 2) {
        triggerToast('Order rejected: RAT limit reached. Maximum 2 RAT trades allowed per day.', 'danger');
        return;
      }
    }
    const brokerLabel = selectedBroker ? selectedBroker.brokerName : 'UPSTOX';
    const orderQty = options.qty !== undefined ? parseInt(options.qty) : parseInt(qty);

    let finalTxType = 'BUY';
    let finalOrderType = options.orderType !== undefined ? options.orderType : orderType;

    let resolvedSymbol = `${symbol} ${strikeName}`;
    let matchedSecurityId = null;
    if (segment === 'FUTURES') {
      resolvedSymbol = resolvedFuturesContract?.symbol || symbol;
      matchedSecurityId = resolvedFuturesContract?.security_id || null;
      if (!resolvedSymbol) {
        triggerToast('Order rejected: Invalid futures contract selected.', 'danger');
        return;
      }
    } else {
      let strikePriceNum = NaN;
      try {
        if (strikeName) {
          if (strikeName.includes(' ')) {
            strikePriceNum = parseFloat(strikeName.split(' ')[0]);
          }
          if (isNaN(strikePriceNum) && strikeName.includes('-')) {
            const parts = strikeName.split('-');
            if (parts.length >= 3) {
              strikePriceNum = parseFloat(parts[parts.length - 2]);
            }
          }
          if (isNaN(strikePriceNum)) {
            const match = strikeName.match(/(\d+)(CE|PE)$/i);
            if (match) {
              strikePriceNum = parseFloat(match[1]);
            }
          }
          if (isNaN(strikePriceNum)) {
            strikePriceNum = parseFloat(strikeName);
          }
        }

        const optType = strikeName.toLowerCase().includes('ce') ? 'CE' : 'PE';
        const matched = optionChainData?.oc?.find(item => item.strike_price === strikePriceNum);
        const optData = optType === 'CE' ? matched?.ce : matched?.pe;
        if (optData && optData.trading_symbol) {
          resolvedSymbol = optData.trading_symbol;
          matchedSecurityId = optData.security_id || null;
        } else if (expiry) {
          try {
            const parts = expiry.split('-');
            if (parts.length === 3) {
              let mon = parts[1];
              let yr = parts[2];
              if (parts[0].length === 4) {
                // ISO format YYYY-MM-DD
                const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                const monthIdx = parseInt(parts[1], 10) - 1;
                mon = months[monthIdx] || parts[1];
                yr = parts[0];
              } else {
                mon = mon.charAt(0).toUpperCase() + mon.slice(1).toLowerCase();
              }
              const yrFull = yr.length === 2 ? '20' + yr : yr;
              const strikeDisplay = Number.isInteger(strikePriceNum) ? strikePriceNum : strikePriceNum;
              resolvedSymbol = `${symbol.toUpperCase()}-${mon}${yrFull}-${strikeDisplay}-${optType}`;
            }
          } catch (expiryErr) {
            console.warn('Failed to parse expiry for symbol format:', expiryErr);
          }
        }
      } catch (err) {
        console.warn('Failed to resolve hyphenated trading symbol from option chain:', err);
      }

      if (!resolvedSymbol || resolvedSymbol.includes('NaN')) {
        triggerToast('Order rejected: Invalid option strike selected. Please select a valid strike from the Call/Put panels.', 'danger');
        return;
      }
    }

    if (type === 'BUY-LIMIT') {
      finalTxType = 'BUY';
      finalOrderType = 'LIMIT';
    } else if (type === 'SELL-LIMIT') {
      finalTxType = 'SELL';
      finalOrderType = 'LIMIT';
    } else if (type === 'BUY-BASKET') {
      const basketName = prompt('Enter a name for the new Basket Order:', `Basket - ${resolvedSymbol}`);
      if (!basketName) {
        console.log('Basket creation cancelled by user.');
        return;
      }

      try {
        const basketPayload = {
          name: basketName.trim(),
          orders: [
            {
              symbol: resolvedSymbol,
              qty: orderQty,
              type: 'BUY'
            }
          ]
        };
        const success = await handleCreateBasket(basketPayload);
        if (success) {
          triggerToast(`Added ${resolvedSymbol} to Basket "${basketPayload.name}"`, 'success');
        }
      } catch (basketErr) {
        console.error('Error creating basket from dropdown:', basketErr);
        triggerToast('Failed to save basket order', 'danger');
      }
      return;
    } else {
      finalTxType = type;
    }

    if (finalOrderType === 'ENTRY-ZONE') {
      if (!entryZone || entryZone === '%') {
        triggerToast('Please select a valid Entry Zone.', 'danger');
        return;
      }

      try {
        const payload = {
          broker_id: selectedBrokerId,
          trading_symbol: resolvedSymbol,
          exchange: exchange,
          transaction_type: finalTxType,
          order_type: 'ENTRY-ZONE',
          quantity: orderQty,
          price: parseFloat(strikePrice) || 100.0,
          trigger_price: 0.0,
          entry_zone: entryZone,
          product: product,
          security_id: matchedSecurityId,
          expiry: expiry
        };

        console.log('Placing ENTRY-ZONE order directly with payload:', JSON.stringify(payload, null, 2));
        const res = await api.post('/api/v1/trading/order', payload);
        if (res && res.success) {
          triggerToast(`Order submitted: ${finalTxType} ${orderQty} of ${resolvedSymbol} via ${brokerLabel}`, 'success');
          await fetchTerminalData({ orders: true, positions: true });
        } else {
          const failMsg = (res && typeof res === 'object') ? (res.message || 'Failed to place order') : 'Failed to place order';
          triggerToast(failMsg, 'danger');
        }
      } catch (err) {
        console.error("Error placing ENTRY-ZONE order:", err);
        triggerToast(err.message || 'Error executing order', 'danger');
        await fetchTerminalData({ orders: true, positions: true });
      }
      return;
    }

    if (!isRatOrder && (finalOrderType === 'LIMIT' || finalOrderType === 'LIMIT-LTP' || finalOrderType === 'SL')) {
      if (oneTouch && finalOrderType !== 'LIMIT') {
        try {
          const payload = {
            broker_id: selectedBrokerId,
            trading_symbol: resolvedSymbol,
            exchange: exchange,
            transaction_type: finalTxType,
            order_type: finalOrderType === 'LIMIT-LTP' ? 'LIMIT' : finalOrderType,
            quantity: orderQty,
            price: parseFloat(strikePrice) || 100.0,
            trigger_price: finalOrderType === 'SL' ? parseFloat(strikePrice) || 100.0 : 0.0,
            entry_zone: null,
            product: product,
            security_id: matchedSecurityId,
            expiry: expiry
          };

          console.log('Placing order directly (One Touch enabled) with payload:', JSON.stringify(payload, null, 2));
          const res = await api.post('/api/v1/trading/order', payload);
          if (res && res.success) {
            triggerToast(`Order submitted: ${finalTxType} ${orderQty} of ${resolvedSymbol} via ${brokerLabel}`, 'success');
            await fetchTerminalData({ orders: true, positions: true });
          } else {
            triggerToast('Failed to place order', 'danger');
          }
        } catch (err) {
          console.error("Error placing One Touch order:", err);
          triggerToast(err.message || 'Error executing order', 'danger');
          await fetchTerminalData({ orders: true, positions: true });
        }
        return;
      }

      setLimitModalData({
        symbol,
        strikeName,
        tradingSymbol: resolvedSymbol,
        securityId: matchedSecurityId,
        expiry,
        ltp: parseFloat(strikePrice) || 0.0,
        qty: orderQty,
        transactionType: finalTxType,
        orderType: finalOrderType,
        entryZone: null
      });
      setIsLimitModalOpen(true);
      return;
    }

    try {
      const payload = {
        broker_id: selectedBrokerId,
        trading_symbol: resolvedSymbol,
        exchange: exchange,
        transaction_type: finalTxType,
        order_type: finalOrderType === 'LIMIT-LTP' ? 'LIMIT' : finalOrderType,
        quantity: orderQty,
        price: parseFloat(strikePrice) || 100.0,
        trigger_price: finalOrderType === 'SL' ? parseFloat(options.slTrigger || strikePrice) : 0.0,
        entry_zone: isRatOrder ? null : entryZone,
        product: product,
        security_id: matchedSecurityId,
        expiry: expiry,
        is_rat: isRatOrder,
        sl: options.sl || 0.0,
        target: options.target || 0.0,
        tsl: options.tsl || 0.0,
        sl_limit: options.slLimit || 0.0,
        sl_value: options.slValue || 0.0
      };

      console.log('Placing order with payload:', JSON.stringify(payload, null, 2));
      const res = await api.post('/api/v1/trading/order', payload);
      if (res && res.success) {
        if (isRatOrder && pendingRatProtectionsRef) {
          pendingRatProtectionsRef.current.push({
            symbol: resolvedSymbol,
            sl: options.sl,
            target: options.target,
            timestamp: Date.now()
          });
          console.log(`[RAT PROTECTION STASHED] ${resolvedSymbol} -> SL: ${options.sl}, Target: ${options.target}`);
        }
        triggerToast(`Order submitted: ${finalTxType} ${orderQty} of ${resolvedSymbol} via ${brokerLabel}`, 'success');
        await fetchTerminalData({ orders: true, positions: true });
      } else {
        const failMsg = (res && typeof res === 'object') ? (res.message || 'Failed to place order') : 'Failed to place order';
        triggerToast(failMsg, 'danger');
      }
    } catch (err) {
      console.error("Error placing order:", err);
      triggerToast(err.message || 'Error executing order', 'danger');
      await fetchTerminalData({ orders: true, positions: true });
    }
  }, [selectedBrokerId, selectedBroker, exchange, orderType, qty, expiry, optionChainData, fetchTerminalData, oneTouch, entryZone, product, subscription, triggerToast, handleCreateBasket, pendingRatProtectionsRef]);

  const handleAddMoreQuantity = useCallback(async (positionId) => {
    if (isKillSwitchActive) {
      triggerToast('Order rejected: Kill Switch is active. Trading is disabled for the rest of the day.', 'danger');
      return;
    }
    const targetPos = positions.find(p => p.id === positionId);
    if (!targetPos) return;

    if (!selectedBrokerId || !selectedBroker) {
      triggerToast('Please select broker first', 'warning');
      return;
    }
    if (orderType === 'ENTRY-ZONE' && (!entryZone || entryZone === '%')) {
      triggerToast('Action rejected: Please select a valid Entry Zone.', 'danger');
      return;
    }
    const brokerLabel = selectedBroker ? selectedBroker.brokerName : 'UPSTOX';
    const orderQty = parseInt(qty);

    try {
      const payload = {
        broker_id: selectedBrokerId,
        trading_symbol: targetPos.symbol,
        exchange: targetPos.exchange || 'NSE',
        transaction_type: targetPos.type || 'BUY',
        order_type: orderType,
        quantity: orderQty,
        price: targetPos.currentPrice || 100.0,
        trigger_price: 0.0,
        entry_zone: entryZone,
        product: targetPos.product || product
      };

      const res = await api.post('/api/v1/trading/order', payload);
      if (res && res.success) {
        triggerToast(`Added ${orderQty} Qty to ${targetPos.symbol} position via ${brokerLabel}`, 'success');
        await fetchTerminalData({ orders: true, positions: true });
      } else {
        const failMsg = (res && typeof res === 'object') ? (res.message || 'Failed to add quantity') : 'Failed to add quantity';
        triggerToast(failMsg, 'danger');
      }
    } catch (err) {
      console.error("Error adding quantity:", err);
      triggerToast(err.message || 'Error executing order', 'danger');
    }
  }, [positions, selectedBrokerId, selectedBroker, qty, orderType, entryZone, fetchTerminalData, isKillSwitchActive, product, triggerToast]);

  const handlePlaceCustomOrder = useCallback(async (customSymbol, transactionType, orderQty, limitPrice) => {
    if (!selectedBrokerId || !selectedBroker) {
      triggerToast('Please select broker first', 'warning');
      return;
    }
    if (isKillSwitchActive) {
      triggerToast('Order rejected: Kill Switch is active. Trading is disabled for the rest of the day.', 'danger');
      return;
    }
    if (!subscription?.active) {
      triggerToast('Order rejected: Please buy an active TouchX subscription package first.', 'danger');
      return;
    }

    const brokerLabel = selectedBroker ? selectedBroker.brokerName : 'UPSTOX';
    const parsedQty = parseInt(orderQty) || 1;

    try {
      const payload = {
        broker_id: selectedBrokerId,
        trading_symbol: customSymbol,
        exchange: exchange,
        transaction_type: transactionType,
        order_type: orderType === 'MARKET' ? 'MARKET' : 'LIMIT',
        quantity: parsedQty,
        price: parseFloat(limitPrice) || 100.0,
        trigger_price: 0.0,
        product: product
      };

      console.log('Placing custom order with payload:', JSON.stringify(payload, null, 2));
      const res = await api.post('/api/v1/trading/order', payload);
      if (res && res.success) {
        triggerToast(`Order submitted: ${transactionType} ${parsedQty} of ${customSymbol} via ${brokerLabel}`, 'success');
        await fetchTerminalData();
      } else {
        const failMsg = (res && typeof res === 'object') ? (res.message || 'Failed to place custom order') : 'Failed to place custom order';
        triggerToast(failMsg, 'danger');
      }
    } catch (err) {
      console.error("Error placing custom order:", err);
      triggerToast(err.message || 'Error executing order', 'danger');
      await fetchTerminalData();
    }
  }, [subscription, selectedBrokerId, selectedBroker, exchange, orderType, fetchTerminalData, isKillSwitchActive, product, triggerToast]);

  const handleExitPosition = useCallback(async (positionId, positionSymbol, percentage = 100) => {
    if (setPositions && percentage >= 100) {
      setPositions(prev => prev.map(p => p.id === positionId ? {
        ...p,
        qty: 0,
        unrealizedPnl: 0.0,
        pnl: parseFloat(p.realizedPnl) || 0.0,
        dayPnl: parseFloat(p.realizedPnl) || 0.0,
        currentMTM: parseFloat(p.realizedPnl) || 0.0
      } : p));
    }
    triggerToast(`Exiting position (${percentage}%): ${positionSymbol}...`, 'info');
    api.delete(`/api/v1/trading/positions/${positionId}?exit_percentage=${percentage}`)
      .then(async (res) => {
        if (res && res.success) {
          triggerToast(`Position exit order sent: ${positionSymbol}`, 'success');
        } else {
          triggerToast(`Failed to square off position: ${positionSymbol}`, 'danger');
        }
        await fetchTerminalData({ positions: true, orders: true });
      })
      .catch((err) => {
        console.error("Error exiting position:", err);
        triggerToast(err.message || `Error squaring off position: ${positionSymbol}`, 'danger');
        fetchTerminalData({ positions: true, orders: true }).catch(console.error);
      });
  }, [setPositions, fetchTerminalData, triggerToast]);

  const handleCloseAllPositions = useCallback(async (isRiskProtect = false) => {
    const isRiskTriggered = isRiskProtect === true;
    if (positions.length === 0) {
      if (!isRiskTriggered) {
        triggerToast('No active positions to exit.', 'info');
      }
      return;
    }
    if (!selectedBrokerId || !selectedBroker) {
      if (!isRiskTriggered) {
        triggerToast('Please select broker first', 'warning');
      }
      return;
    }

    if (setPositions) {
      setPositions(prev => prev.map(p => ({
        ...p,
        qty: 0,
        unrealizedPnl: 0.0,
        pnl: parseFloat(p.realizedPnl) || 0.0,
        dayPnl: parseFloat(p.realizedPnl) || 0.0,
        currentMTM: parseFloat(p.realizedPnl) || 0.0
      })));
    }
    if (isRiskTriggered) {
      triggerToast('Risk Protection triggered! Squaring off all positions...', 'danger');
    } else {
      triggerToast('Exiting all positions...', 'info');
    }

    api.post(`/api/v1/trading/positions/exit-all?broker_id=${selectedBrokerId}`)
      .then(async (res) => {
        if (res && res.success) {
          if (isRiskTriggered) {
            triggerToast('Risk Protection: All positions squared off successfully.', 'danger');
          } else {
            triggerToast('All open positions squared off successfully.', 'success');
          }
        } else {
          triggerToast('Failed to exit all positions', 'danger');
        }
        await fetchTerminalData({ positions: true, orders: true });
      })
      .catch((err) => {
        console.error("Error exiting all positions:", err);
        triggerToast(err.message || 'Error squaring off positions', 'danger');
        fetchTerminalData({ positions: true, orders: true }).catch(console.error);
      });
  }, [positions, selectedBrokerId, selectedBroker, setPositions, fetchTerminalData, triggerToast]);

  const handleCancelAllOrders = useCallback(async () => {
    if (!selectedBrokerId || !selectedBroker) {
      triggerToast('Please select broker first', 'warning');
      return;
    }

    if (setOrders) {
      setOrders(prev => prev.map(o => o.status === 'PENDING' ? { ...o, status: 'CANCELLED' } : o));
    }
    triggerToast('Cancelling all open orders...', 'info');

    api.post(`/api/v1/trading/orders/cancel-all?broker_id=${selectedBrokerId}`)
      .then(async (res) => {
        if (res && res.success) {
          triggerToast('All pending open orders cancelled.', 'success');
        } else {
          triggerToast('Failed to cancel orders', 'danger');
        }
        await fetchTerminalData({ orders: true });
      })
      .catch((err) => {
        console.error("Error cancelling orders:", err);
        triggerToast(err.message || 'Error cancelling orders', 'danger');
        fetchTerminalData({ orders: true }).catch(console.error);
      });
  }, [selectedBrokerId, selectedBroker, setOrders, fetchTerminalData, triggerToast]);

  const handleCancelOrder = useCallback(async (orderId) => {
    if (!selectedBrokerId || !selectedBroker) {
      triggerToast('Please select broker first', 'warning');
      return;
    }

    if (setOrders) {
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: 'CANCELLED' } : o));
    }
    triggerToast('Cancelling order...', 'info');

    api.post(`/api/v1/trading/orders/${orderId}/cancel?broker_id=${selectedBrokerId}`)
      .then(async (res) => {
        if (res && res.success) {
          triggerToast('Order cancelled successfully.', 'success');
        } else {
          triggerToast('Failed to cancel order', 'danger');
        }
        await fetchTerminalData({ orders: true });
      })
      .catch((err) => {
        console.error("Error cancelling order:", err);
        triggerToast(err.message || 'Error cancelling order', 'danger');
        fetchTerminalData({ orders: true }).catch(console.error);
      });
  }, [selectedBrokerId, selectedBroker, setOrders, fetchTerminalData, triggerToast]);

  const handleKillSwitch = useCallback(() => {
    if (!selectedBrokerId || !selectedBroker) {
      triggerToast('Please select broker first', 'warning');
      return;
    }
    setIsKillSwitchModalOpen(true);
  }, [selectedBrokerId, selectedBroker, triggerToast]);

  const handleConfirmKillSwitch = useCallback(async () => {
    setIsKillSwitchModalOpen(false);
    if (!selectedBrokerId) return;

    try {
      triggerToast('Activating Kill Switch...', 'warning');
      const cancelRes = await api.post(`/api/v1/trading/orders/cancel-all?broker_id=${selectedBrokerId}`);
      const exitRes = await api.post(`/api/v1/trading/positions/exit-all?broker_id=${selectedBrokerId}`);

      localStorage.setItem('touchx_kill_switch_active_date', new Date().toDateString());
      setIsKillSwitchActive(true);

      if ((cancelRes && cancelRes.success) || (exitRes && exitRes.success)) {
        triggerToast('KILL SWITCH executed! All orders cancelled, positions closed, and trading is disabled for today.', 'danger');
      } else {
        triggerToast('Kill Switch execution had issues. Trading is still disabled for today.', 'warning');
      }
      await fetchTerminalData({ orders: true, positions: true });
    } catch (err) {
      console.error("Error executing Kill Switch:", err);
      triggerToast(err.message || 'Error executing Kill Switch', 'danger');
      await fetchTerminalData({ orders: true, positions: true });
    }
  }, [selectedBrokerId, fetchTerminalData, setIsKillSwitchActive, triggerToast]);

  const handleDeleteBasket = useCallback(async (basketId) => {
    try {
      const res = await api.delete(`/api/v1/trading/basket-orders/${basketId}`);
      if (res && res.success) {
        triggerToast('Basket order template deleted.', 'info');
        const basketRes = await api.get('/api/v1/trading/basket-orders');
        if (basketRes && basketRes.success) {
          setBasketOrders(basketRes.baskets);
        }
      }
    } catch (err) {
      console.error("Error deleting basket:", err);
      triggerToast(err.message || 'Error deleting basket order', 'danger');
    }
  }, [setBasketOrders, triggerToast]);

  const handleExecuteBasket = useCallback(async (basketId) => {
    if (!selectedBrokerId && !isPaper) {
      triggerToast('Execution failed: No active broker selected.', 'danger');
      return;
    }
    try {
      const url = isPaper
        ? `/api/v1/paper/basket-orders/${basketId}/execute`
        : `/api/v1/trading/basket-orders/${basketId}/execute`;
      const res = await api.post(url, {
        broker_id: selectedBrokerId || 'SANDBOX',
        is_paper: isPaper
      });
      if (res && res.success) {
        triggerToast(res.message || 'Basket executed successfully!', 'success');
        await fetchTerminalData();
      }
    } catch (err) {
      console.error("Error executing basket:", err);
      triggerToast(err.message || 'Error executing basket order', 'danger');
    }
  }, [selectedBrokerId, fetchTerminalData, triggerToast, isPaper]);

  return {
    isLimitModalOpen, setIsLimitModalOpen,
    limitModalData, setLimitModalData,
    isKillSwitchModalOpen, setIsKillSwitchModalOpen,
    handleCreateBasket,
    handleLimitModalConfirm,
    handlePlaceOrder,
    handleAddMoreQuantity,
    handlePlaceCustomOrder,
    handleExitPosition,
    handleCloseAllPositions,
    handleCancelAllOrders,
    handleCancelOrder,
    handleKillSwitch,
    handleConfirmKillSwitch,
    handleDeleteBasket,
    handleExecuteBasket
  };
}
