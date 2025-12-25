/**
 * VAT utility functions based on listing owner's VAT registration status
 */

const VAT_RATE = 0.20; // 20% VAT

type OwnerProfile = {
  account_type?: 'vendor' | 'corporate' | 'client' | 'child' | 'master';
  is_vat_registered?: boolean;
  is_corporate_account?: boolean;
};

/**
 * Check if the listing owner is VAT registered
 */
export function isOwnerVatRegistered(owner?: OwnerProfile | null): boolean {
  if (!owner) return false;
  
  const isVendorOrCorporate = 
    owner.account_type === 'vendor' || 
    owner.account_type === 'corporate' || 
    owner.is_corporate_account === true;
  
  return isVendorOrCorporate && owner.is_vat_registered === true;
}

/**
 * Calculate price based on owner VAT status and user preference
 * @param priceExclVat - The stored price (EXCLUDING VAT for VAT registered owners)
 * @param owner - The listing owner's profile
 * @param vatPreference - User's VAT preference ('incl' or 'excl')
 */
export function calculatePriceForListing(
  priceExclVat: number,
  owner?: OwnerProfile | null,
  vatPreference: 'incl' | 'excl' = 'incl'
): number {
  const ownerIsVatRegistered = isOwnerVatRegistered(owner);
  
  // If owner is not VAT registered, always return price as-is (no VAT)
  if (!ownerIsVatRegistered) {
    return priceExclVat;
  }
  
  // For VAT registered owners, the stored price is EXCLUDING VAT
  if (vatPreference === 'excl') {
    // User wants to see excl VAT, return as-is
    return priceExclVat;
  }
  
  // User wants to see incl VAT, add VAT to the excl VAT price
  return priceExclVat * (1 + VAT_RATE);
}

/**
 * Get VAT amount for a given price
 * @param priceExclVat - The stored price (EXCLUDING VAT for VAT registered owners)
 * @param owner - The listing owner's profile
 */
export function getVatAmountForListing(
  priceExclVat: number,
  owner?: OwnerProfile | null
): number {
  const ownerIsVatRegistered = isOwnerVatRegistered(owner);
  
  // If owner is not VAT registered, return 0
  if (!ownerIsVatRegistered) {
    return 0;
  }
  
  // For VAT registered owners, stored price is excl VAT, so VAT = price * VAT_RATE
  return priceExclVat * VAT_RATE;
}

/**
 * Get the VAT label to display based on owner VAT status and user preference
 */
export function getVatLabelForListing(
  owner?: OwnerProfile | null,
  vatPreference: 'incl' | 'excl' = 'incl'
): string {
  const ownerIsVatRegistered = isOwnerVatRegistered(owner);
  
  // If owner is not VAT registered, show "no VAT"
  if (!ownerIsVatRegistered) {
    return 'no VAT';
  }
  
  return vatPreference === 'incl' ? 'incl. VAT' : 'excl. VAT';
}

