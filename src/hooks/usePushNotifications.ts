import { useEffect, useState } from 'react';
import { pushNotificationService, PushNotificationToken, PushNotification } from '../utils/pushNotifications';

// Capacitor stub for web builds
const Capacitor = {
  isNativePlatform: () => false,
  getPlatform: () => 'web'
};

export function usePushNotifications() {
  const [token, setToken] = useState<string | null>(null);
  const [notification, setNotification] = useState<PushNotification | null>(null);
  const [isSupported, setIsSupported] = useState(false);

  useEffect(() => {
    // Check if running on native platform
    const native = Capacitor.isNativePlatform();
    setIsSupported(native);

    if (!native) {
      return;
    }

    // Initialize push notifications
    pushNotificationService.initialize();

    // Set up listeners
    pushNotificationService.onRegistration((tokenData: PushNotificationToken) => {
      setToken(tokenData.value);
    });

    pushNotificationService.onNotificationReceived((notification: PushNotification) => {
      setNotification(notification);
    });

    // Cleanup
    return () => {
      pushNotificationService.removeAllListeners();
    };
  }, []);

  return {
    token,
    notification,
    isSupported,
    getToken: () => pushNotificationService.getToken(),
  };
}

