import { Profile } from '../lib/supabase';

/**
 * Get the correct dashboard path based on user's account type
 * Corporate accounts always go to corporate dashboard
 */
export function getDashboardPath(profile: Profile | null | undefined): string {
  if (!profile) return '/dashboard';
  
  // Master admin goes to admin CRM
  if (profile.is_master_admin) {
    return '/admin/crm';
  }
  
  // Admin account type goes to admin CRM (not dashboard)
  if (profile.account_type === 'admin') {
    return '/admin/crm';
  }
  
  // Corporate accounts always go to corporate dashboard
  if (profile.account_type === 'corporate' || profile.is_corporate_account) {
    return '/corporate/dashboard';
  }
  
  // Other account types
  switch (profile.account_type) {
    case 'client':
      return '/client/dashboard';
    case 'vendor':
      return '/vendor/dashboard';
    case 'child':
      return '/child/dashboard';
    default:
      return '/dashboard';
  }
}

