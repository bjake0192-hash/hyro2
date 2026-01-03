/**
 * Utility functions for vendor profile URLs
 * Uses vendor name (business_name or company_name) to generate URLs
 */

/**
 * Slugify a string for use in URLs
 */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '') // Remove special characters
    .replace(/[\s_-]+/g, '-') // Replace spaces, underscores, and multiple hyphens with single hyphen
    .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
}

/**
 * Get the vendor name for URL generation
 */
function getVendorName(vendor: { business_name?: string | null; company_name?: string | null; full_name?: string | null }): string | null {
  return vendor.business_name || vendor.company_name || vendor.full_name || null;
}

/**
 * Get the vendor profile URL
 * Uses slugified vendor name (business_name or company_name)
 * Format: /vendor/Vendorname
 */
export function getVendorProfileUrl(vendor: { 
  id: string; 
  business_name?: string | null; 
  company_name?: string | null;
  full_name?: string | null;
}): string {
  const vendorName = getVendorName(vendor);
  if (vendorName) {
    return `/vendor/${slugify(vendorName)}`;
  }
  // Fallback to ID if no name available
  return `/vendor/${vendor.id}`;
}

/**
 * Mask Supabase URLs in email content
 * Replaces Supabase storage/function URLs with usehyro.com equivalents
 */
export function maskSupabaseUrl(url: string): string {
  if (!url) return url;
  
  // Replace Supabase storage URLs with masked URLs
  // Pattern: https://{project}.supabase.co/storage/v1/object/{bucket}/{path}
  // Replace with: https://usehyro.com/api/storage/{bucket}/{path}
  const storagePattern = /https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/([^/]+)\/(.+)/;
  if (storagePattern.test(url)) {
    return url.replace(storagePattern, 'https://usehyro.com/api/storage/$1/$2');
  }
  
  // Replace Supabase function URLs
  // Pattern: https://{project}.supabase.co/functions/v1/{function}
  // Replace with: https://usehyro.com/api/functions/{function}
  const functionPattern = /https:\/\/[^/]+\.supabase\.co\/functions\/v1\/(.+)/;
  if (functionPattern.test(url)) {
    return url.replace(functionPattern, 'https://usehyro.com/api/functions/$1');
  }
  
  return url;
}

