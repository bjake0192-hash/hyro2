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
 * @param priceInclVat - The stored price (VAT-inclusive for VAT registered owners)
 * @param owner - The listing owner's profile
 * @param vatPreference - User's VAT preference ('incl' or 'excl')
 */
export function calculatePriceForListing(
  priceInclVat: number,
  owner?: OwnerProfile | null,
  vatPreference: 'incl' | 'excl' = 'incl'
): number {
  const ownerIsVatRegistered = isOwnerVatRegistered(owner);
  
  // If owner is not VAT registered, always return price as-is (no VAT)
  if (!ownerIsVatRegistered) {
    return priceInclVat;
  }
  
  // For VAT registered owners, apply user preference
  if (vatPreference === 'excl') {
    // Extract VAT from inclusive price
    return priceInclVat / (1 + VAT_RATE);
  }
  
  // Return inclusive price
  return priceInclVat;
}

/**
 * Get VAT amount for a given inclusive price
 */
export function getVatAmountForListing(
  priceInclVat: number,
  owner?: OwnerProfile | null
): number {
  const ownerIsVatRegistered = isOwnerVatRegistered(owner);
  
  // If owner is not VAT registered, return 0
  if (!ownerIsVatRegistered) {
    return 0;
  }
  
  return priceInclVat * (VAT_RATE / (1 + VAT_RATE));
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

