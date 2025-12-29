import { PushNotifications } from '@capacitor/push-notifications';
import { Capacitor } from '@capacitor/core';

export interface PushNotificationToken {
  value: string;
}

export interface PushNotification {
  id: string;
  title?: string;
  body?: string;
  data?: any;
}

class PushNotificationService {
  private token: string | null = null;
  private listeners: {
    registration?: (token: PushNotificationToken) => void;
    registrationError?: (error: any) => void;
    notificationReceived?: (notification: PushNotification) => void;
    notificationActionPerformed?: (action: any) => void;
  } = {};

  /**
   * Initialize push notifications
   */
  async initialize() {
    if (!Capacitor.isNativePlatform()) {
      console.log('Push notifications only work on native platforms');
      return;
    }

    // Request permission to use push notifications
    let permStatus = await PushNotifications.checkPermissions();

    if (permStatus.receive === 'prompt') {
      permStatus = await PushNotifications.requestPermissions();
    }

    if (permStatus.receive !== 'granted') {
      console.warn('User denied push notification permission');
      return;
    }

    // Register with Apple / Google to receive push via APNS/FCM
    await PushNotifications.register();

    // On success, we should be able to receive notifications
    PushNotifications.addListener('registration', (token: PushNotificationToken) => {
      console.log('Push registration success, token: ' + token.value);
      this.token = token.value;
      if (this.listeners.registration) {
        this.listeners.registration(token);
      }
    });

    PushNotifications.addListener('registrationError', (error: any) => {
      console.error('Error on registration: ' + JSON.stringify(error));
      if (this.listeners.registrationError) {
        this.listeners.registrationError(error);
      }
    });

    PushNotifications.addListener(
      'pushNotificationReceived',
      (notification: PushNotification) => {
        console.log('Push notification received: ' + JSON.stringify(notification));
        if (this.listeners.notificationReceived) {
          this.listeners.notificationReceived(notification);
        }
      }
    );

    PushNotifications.addListener(
      'pushNotificationActionPerformed',
      (action: any) => {
        console.log('Push action performed: ' + JSON.stringify(action));
        if (this.listeners.notificationActionPerformed) {
          this.listeners.notificationActionPerformed(action);
        }
      }
    );
  }

  /**
   * Get the current push notification token
   */
  getToken(): string | null {
    return this.token;
  }

  /**
   * Set listener for registration
   */
  onRegistration(callback: (token: PushNotificationToken) => void) {
    this.listeners.registration = callback;
  }

  /**
   * Set listener for registration errors
   */
  onRegistrationError(callback: (error: any) => void) {
    this.listeners.registrationError = callback;
  }

  /**
   * Set listener for received notifications
   */
  onNotificationReceived(callback: (notification: PushNotification) => void) {
    this.listeners.notificationReceived = callback;
  }

  /**
   * Set listener for notification actions
   */
  onNotificationActionPerformed(callback: (action: any) => void) {
    this.listeners.notificationActionPerformed = callback;
  }

  /**
   * Remove all listeners
   */
  removeAllListeners() {
    PushNotifications.removeAllListeners();
    this.listeners = {};
  }

  /**
   * Get delivered notifications
   */
  async getDeliveredNotifications() {
    const notificationList = await PushNotifications.getDeliveredNotifications();
    return notificationList.notifications;
  }

  /**
   * Remove all delivered notifications
   */
  async removeAllDeliveredNotifications() {
    await PushNotifications.removeAllDeliveredNotifications();
  }
}

// Export singleton instance
export const pushNotificationService = new PushNotificationService();

