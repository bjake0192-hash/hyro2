import { useEffect } from 'react';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

// Capacitor stub for web builds
const Capacitor = {
  getPlatform: () => 'web'
};

/**
 * Component to handle push notification registration and token management
 * Add this component to your App.tsx or main layout
 */
export default function PushNotificationHandler() {
  const { token, isSupported } = usePushNotifications();
  const { user } = useAuth();

  useEffect(() => {
    if (!isSupported || !token || !user) {
      return;
    }

    // Save the push token to your backend/database
    // This example saves it to Supabase
    const saveToken = async () => {
      try {
        const { error } = await supabase
          .from('user_push_tokens')
          .upsert({
            user_id: user.id,
            token: token,
            platform: Capacitor.getPlatform(),
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'user_id,platform'
          });

        if (error) {
          console.error('Error saving push token:', error);
        } else {
          console.log('Push token saved successfully');
        }
      } catch (error) {
        console.error('Error saving push token:', error);
      }
    };

    saveToken();
  }, [token, user, isSupported]);

  // This component doesn't render anything
  return null;
}

