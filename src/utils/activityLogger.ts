import { supabase } from '../lib/supabase';

/**
 * Log user activity to the database
 * @param userId - The user ID performing the activity
 * @param activityType - Type of activity (e.g., 'login', 'logout', 'profile_updated', 'booking_created')
 * @param details - Additional details about the activity (optional)
 */
export async function logUserActivity(
  userId: string,
  activityType: string,
  details?: Record<string, any>
): Promise<void> {
  try {
    // Get IP address and user agent from browser
    const ipAddress = await getClientIP();
    const userAgent = navigator.userAgent;

    // Call the database function to log the activity
    const { error } = await supabase.rpc('log_user_activity', {
      p_user_id: userId,
      p_activity_type: activityType,
      p_details: details || {},
      p_ip_address: ipAddress,
      p_user_agent: userAgent,
    });

    if (error) {
      // Don't throw - logging failures shouldn't break the app
      console.warn('Failed to log user activity:', error);
    }
  } catch (error) {
    // Silently fail - activity logging should never break the app
    console.warn('Error logging user activity:', error);
  }
}

/**
 * Get client IP address (best effort)
 * This is a simplified version - in production you might want to use a service
 */
async function getClientIP(): Promise<string | null> {
  try {
    // Try to get IP from a public API (with timeout)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000); // 2 second timeout

    const response = await fetch('https://api.ipify.org?format=json', {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      return data.ip || null;
    }
  } catch (error) {
    // Silently fail - IP detection is optional
  }

  return null;
}

