import React, { useState, useEffect } from 'react';
import { api } from '../../utils/api';
import CustomDropdown from '../common/CustomDropdown';

const DEFAULT_SYMBOLS = {
  NSE: ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY'],
  BSE: ['SENSEX', 'BANKEX'],
  MCX: ['CRUDEOIL', 'GOLD']
};

export default function BrokerSymbolDropdown({
  value,
  onChange,
  activeBroker,
  exchange,
  segment,
  placeholder = 'Select Symbol...'
}) {
  const [brokerEquities, setBrokerEquities] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (segment === 'EQ') {
      if (activeBroker?.id) {
        setLoading(true);
        api.get(`/api/v1/brokers/instruments/equities?broker_id=${activeBroker.id}&exchange=${exchange}`)
          .then(res => {
            if (active) {
              if (res && res.success && res.equities) {
                setBrokerEquities(res.equities);
                if (res.equities.length > 0 && !res.equities.includes(value)) {
                  onChange(res.equities[0]);
                }
              } else {
                setBrokerEquities([]);
              }
            }
          })
          .catch(err => {
            console.error("Failed to fetch equities:", err);
            if (active) setBrokerEquities([]);
          })
          .finally(() => {
            if (active) setLoading(false);
          });
      } else {
        setBrokerEquities([]);
      }
    } else {
      setBrokerEquities([]);
    }

    return () => {
      active = false;
    };
  }, [segment, activeBroker?.id, exchange]);

  useEffect(() => {
    if (segment !== 'EQ') {
      const activeSymbols = DEFAULT_SYMBOLS[exchange?.toUpperCase().trim()] || DEFAULT_SYMBOLS['NSE'];
      if (activeSymbols.length > 0 && !activeSymbols.includes(value)) {
        onChange(activeSymbols[0]);
      }
    }
  }, [segment, exchange, onChange, value]);

  const options = segment === 'EQ'
    ? brokerEquities
    : (DEFAULT_SYMBOLS[exchange?.toUpperCase().trim()] || DEFAULT_SYMBOLS['NSE']);

  return (
    <CustomDropdown
      value={value}
      options={options}
      onChange={onChange}
      placeholder={loading ? 'Loading...' : placeholder}
      disabled={loading}
    />
  );
}
