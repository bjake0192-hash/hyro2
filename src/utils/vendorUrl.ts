/**
 * Utility functions for vendor profile URLs
 * Supports both slug-based URLs and UUID fallback
 */

/**
 * Get the vendor profile URL
 * Uses slug if available, otherwise falls back to UUID
 */
export function getVendorProfileUrl(vendor: { id: string; slug?: string | null }): string {
  if (vendor.slug) {
    return `/vendor/${vendor.slug}`;
  }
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

