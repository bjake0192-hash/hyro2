import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

type VatPreference = 'incl' | 'excl';

type VatContextType = {
  vatPreference: VatPreference;
  setVatPreference: (preference: VatPreference) => void;
  calculatePrice: (priceInclVat: number) => number;
  getVatLabel: () => string;
  getVatAmount: (priceInclVat: number) => number;
};

const VatContext = createContext<VatContextType | undefined>(undefined);

const VAT_RATE = 0.20; // 20% VAT

export function VatProvider({ children }: { children: ReactNode }) {
  // Load preference from localStorage, default to 'incl'
  const [vatPreference, setVatPreferenceState] = useState<VatPreference>(() => {
    const saved = localStorage.getItem('vatPreference');
    return (saved === 'incl' || saved === 'excl') ? saved : 'incl';
  });

  // Save to localStorage whenever preference changes
  useEffect(() => {
    localStorage.setItem('vatPreference', vatPreference);
  }, [vatPreference]);

  const setVatPreference = (preference: VatPreference) => {
    setVatPreferenceState(preference);
  };

  // Calculate the price to display based on preference
  // priceInclVat is the stored price (which is VAT-inclusive)
  const calculatePrice = (priceInclVat: number): number => {
    if (vatPreference === 'excl') {
      // Extract VAT from inclusive price
      return priceInclVat / (1 + VAT_RATE);
    }
    // Return inclusive price
    return priceInclVat;
  };

  // Get the VAT amount for a given inclusive price
  const getVatAmount = (priceInclVat: number): number => {
    return priceInclVat * (VAT_RATE / (1 + VAT_RATE));
  };

  // Get the label to display (incl. VAT or excl. VAT)
  const getVatLabel = (): string => {
    return vatPreference === 'incl' ? 'incl. VAT' : 'excl. VAT';
  };

  return (
    <VatContext.Provider
      value={{
        vatPreference,
        setVatPreference,
        calculatePrice,
        getVatLabel,
        getVatAmount,
      }}
    >
      {children}
    </VatContext.Provider>
  );
}

export function useVat() {
  const context = useContext(VatContext);
  if (context === undefined) {
    throw new Error('useVat must be used within a VatProvider');
  }
  return context;
}

