import React, { createContext, useContext, useCallback } from 'react';

const SYMBOL = '₱';

const CurrencyContext = createContext({
  format: (amount, decimals = 2) => `₱${Number(amount).toFixed(decimals)}`,
});

export function CurrencyProvider({ children }) {
  const format = useCallback((amount, decimals = 2) => {
    const num = Number(amount);
    const safe = Number.isFinite(num) ? num : 0;
    return `${SYMBOL}${safe.toFixed(decimals)}`;
  }, []);

  return (
    <CurrencyContext.Provider value={{ format }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
