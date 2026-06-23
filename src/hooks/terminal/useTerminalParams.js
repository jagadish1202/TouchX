import { useState, useEffect } from 'react';
import { api } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';

export function useTerminalParams(selectedBrokerId) {
  const { brokers } = useAuth();
  const activeBroker = brokers.find(b => b.id === selectedBrokerId);
  const isZerodha = activeBroker && (
    activeBroker.brokerName?.toLowerCase() === 'zerodha' ||
    activeBroker.broker_name?.toLowerCase() === 'zerodha'
  );

  const [exchange, setExchange] = useState(() => localStorage.getItem('touchx_exchange') || 'NSE');
  const [symbol, setSymbol] = useState(() => localStorage.getItem('touchx_symbol') || 'NIFTY');
  const [expiry, setExpiry] = useState(() => localStorage.getItem('touchx_expiry') || '');
  const [qty, setQty] = useState(() => localStorage.getItem('touchx_qty') || '20');
  const [segment, setSegment] = useState(() => localStorage.getItem('touchx_segment') || 'OPTIONS');
  const [product, setProduct] = useState(() => localStorage.getItem('touchx_product') || 'MARGIN');
  const [orderType, setOrderType] = useState(() => localStorage.getItem('touchx_order_type') || 'ENTRY-ZONE');
  const [riskProtect, setRiskProtect] = useState(() => localStorage.getItem('touchx_risk_protect') || '%');
  const [riskProtectEnabled, setRiskProtectEnabled] = useState(() => localStorage.getItem('touchx_risk_protect_enabled') === 'true');
  const [entryZone, setEntryZone] = useState(() => localStorage.getItem('touchx_entry_zone') || '%');

  // Selected symbol lot size state
  const [lotSize, setLotSize] = useState(() => {
    const savedSymbol = localStorage.getItem('touchx_symbol') || 'NIFTY';
    const baseSymbol = savedSymbol.toUpperCase().split(' ')[0];
    const ZERODHA_LOT_SIZES = {
      NIFTY: 65,
      BANKNIFTY: 30,
      FINNIFTY: 60,
      MIDCPNIFTY: 120,
      SENSEX: 20,
      BANKEX: 30,
      CRUDEOIL: 100,
      GOLD: 100
    };
    const LOCAL_LOT_SIZES = {
      NIFTY: 65,
      BANKNIFTY: 30,
      FINNIFTY: 60,
      MIDCPNIFTY: 120,
      SENSEX: 20,
      BANKEX: 30,
      CRUDEOIL: 100,
      GOLD: 100
    };
    const savedBrokerId = localStorage.getItem('touchx_selected_broker_id');
    const savedBroker = brokers.find(b => b.id === savedBrokerId);
    const savedIsZerodha = savedBroker && (
      savedBroker.brokerName?.toLowerCase() === 'zerodha' ||
      savedBroker.broker_name?.toLowerCase() === 'zerodha'
    );
    const activeMap = savedIsZerodha ? ZERODHA_LOT_SIZES : LOCAL_LOT_SIZES;
    return activeMap[baseSymbol] || 65;
  });

  // Save parameters to localStorage on changes
  useEffect(() => { localStorage.setItem('touchx_exchange', exchange); }, [exchange]);
  useEffect(() => { localStorage.setItem('touchx_symbol', symbol); }, [symbol]);
  useEffect(() => { localStorage.setItem('touchx_expiry', expiry); }, [expiry]);
  useEffect(() => { localStorage.setItem('touchx_qty', qty); }, [qty]);
  useEffect(() => { localStorage.setItem('touchx_segment', segment); }, [segment]);
  useEffect(() => { localStorage.setItem('touchx_product', product); }, [product]);
  useEffect(() => { localStorage.setItem('touchx_order_type', orderType); }, [orderType]);
  useEffect(() => { localStorage.setItem('touchx_risk_protect', riskProtect); }, [riskProtect]);
  useEffect(() => { localStorage.setItem('touchx_risk_protect_enabled', String(riskProtectEnabled)); }, [riskProtectEnabled]);
  useEffect(() => { localStorage.setItem('touchx_entry_zone', entryZone); }, [entryZone]);

  // Turn off risk protect enabled if riskProtect is set to '%'
  useEffect(() => {
    if (riskProtect === '%') {
      setRiskProtectEnabled(false);
    }
  }, [riskProtect]);

  // Synchronize lot size when symbol, exchange or selectedBrokerId changes
  useEffect(() => {
    let active = true;
    const ZERODHA_LOT_SIZES = {
      NIFTY: 65,
      BANKNIFTY: 30,
      FINNIFTY: 60,
      MIDCPNIFTY: 120,
      SENSEX: 20,
      BANKEX: 30,
      CRUDEOIL: 100,
      GOLD: 100
    };
    const LOCAL_LOT_SIZES = {
      NIFTY: 65,
      BANKNIFTY: 30,
      FINNIFTY: 60,
      MIDCPNIFTY: 120,
      SENSEX: 20,
      BANKEX: 30,
      CRUDEOIL: 100,
      GOLD: 100
    };

    const fetchLotSize = async () => {
      const baseSymbol = symbol.toUpperCase().split(' ')[0];
      const activeMap = isZerodha ? ZERODHA_LOT_SIZES : LOCAL_LOT_SIZES;

      if (activeMap[baseSymbol]) {
        setLotSize(activeMap[baseSymbol]);
        return;
      }

      try {
        const brokerIdParam = selectedBrokerId ? `&broker_id=${encodeURIComponent(selectedBrokerId)}` : '';
        const res = await api.get(`/api/v1/brokers/instruments/qty-options?exchange=${exchange}&symbol=${symbol}${brokerIdParam}`);
        if (active && res.success && res.lot_size) {
          setLotSize(res.lot_size);
        } else {
          setLotSize(1);
        }
      } catch (err) {
        console.warn('Failed to fetch dynamic lot size:', err);
        setLotSize(1);
      }
    };

    if (symbol) {
      fetchLotSize();
    }
    return () => { active = false; };
  }, [exchange, symbol, selectedBrokerId, isZerodha]);

  return {
    exchange, setExchange,
    symbol, setSymbol,
    expiry, setExpiry,
    qty, setQty,
    segment, setSegment,
    product, setProduct,
    orderType, setOrderType,
    riskProtect, setRiskProtect,
    riskProtectEnabled, setRiskProtectEnabled,
    entryZone, setEntryZone,
    lotSize, setLotSize
  };
}
