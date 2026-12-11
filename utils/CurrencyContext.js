import React, { createContext, useContext, useState, useCallback } from 'react';
import { getSetting, setSetting } from './storage';

export const CURRENCIES = [
  { code: 'PHP', symbol: '₱', label: 'Philippine Peso' },
  { code: 'USD', symbol: '$', label: 'US Dollar' },
  { code: 'EUR', symbol: '€', label: 'Euro' },
  { code: 'GBP', symbol: '£', label: 'British Pound' },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar' },
  { code: 'CAD', symbol: 'C$', label: 'Canadian Dollar' },
  { code: 'SGD', symbol: 'S$', label: 'Singapore Dollar' },
  { code: 'KRW', symbol: '₩', label: 'South Korean Won' },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee' },
];

const CurrencyContext = createContext({
  currency: CURRENCIES[0],
  setCurrency: () => {},
  format: (amount, decimals) => `₱${Number(amount).toFixed(decimals ?? 2)}`,
});

export function CurrencyProvider({ children }) {
  const [currency, setCurrencyState] = useState(() => {
    const saved = getSetting('currency', 'PHP');
    return CURRENCIES.find(c => c.code === saved) || CURRENCIES[0];
  });

  const setCurrency = useCallback((code) => {
    const found = CURRENCIES.find(c => c.code === code);
    if (found) {
      setSetting('currency', code);
      setCurrencyState(found);
    }
  }, []);

  const format = useCallback((amount, decimals = 2) => {
    const num = Number(amount);
    const safe = Number.isFinite(num) ? num : 0;
    return `${currency.symbol}${safe.toFixed(decimals)}`;
  }, [currency]);

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency, format }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
