import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useAuth } from './AuthContext';

type VatPreference = 'incl' | 'excl';

type VatContextType = {
  vatPreference: VatPreference;
  setVatPreference: (preference: VatPreference) => void;
  calculatePrice: (priceInclVat: number) => number;
  getVatLabel: () => string;
  getVatAmount: (priceInclVat: number) => number;
  isVatRegistered: boolean; // Whether the vendor is VAT registered
  showVatToggle: boolean; // Whether to show VAT toggle (only for VAT registered vendors)
};

const VatContext = createContext<VatContextType | undefined>(undefined);

const VAT_RATE = 0.20; // 20% VAT

export function VatProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  
  // Check if vendor or corporate account is VAT registered (profile might be null during initial load)
  const isVatRegistered = (profile?.account_type === 'vendor' || profile?.account_type === 'corporate' || profile?.is_corporate_account) && profile?.is_vat_registered === true;
  const showVatToggle = isVatRegistered; // Only show toggle for VAT registered vendors/corporate accounts
  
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
  // priceInclVat is the stored price (which is VAT-inclusive for VAT registered vendors)
  const calculatePrice = (priceInclVat: number): number => {
    // If vendor is not VAT registered, always return price as-is (no VAT)
    if (!isVatRegistered) {
      return priceInclVat;
    }
    
    // For VAT registered vendors, apply preference
    if (vatPreference === 'excl') {
      // Extract VAT from inclusive price
      return priceInclVat / (1 + VAT_RATE);
    }
    // Return inclusive price
    return priceInclVat;
  };

  // Get the VAT amount for a given inclusive price
  const getVatAmount = (priceInclVat: number): number => {
    // If vendor is not VAT registered, return 0
    if (!isVatRegistered) {
      return 0;
    }
    return priceInclVat * (VAT_RATE / (1 + VAT_RATE));
  };

  // Get the label to display (incl. VAT, excl. VAT, or no VAT)
  const getVatLabel = (): string => {
    // If vendor is not VAT registered, show "no VAT"
    if (!isVatRegistered) {
      return 'no VAT';
    }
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
        isVatRegistered,
        showVatToggle,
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

