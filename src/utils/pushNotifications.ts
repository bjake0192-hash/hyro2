// Capacitor imports removed for web builds to prevent deployment failures
// This file is stubbed out for web deployment - push notifications only work in native apps
// No Capacitor imports here to prevent build errors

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
   * Stubbed for web builds - push notifications only work in native apps
   */
  async initialize() {
    // No-op for web builds - prevents build errors
    console.log('Push notifications only work on native platforms');
    return;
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
   * Stubbed for web builds
   */
  removeAllListeners() {
    this.listeners = {};
  }

  /**
   * Get delivered notifications
   * Stubbed for web builds
   */
  async getDeliveredNotifications() {
    return [];
  }

  /**
   * Remove all delivered notifications
   * Stubbed for web builds
   */
  async removeAllDeliveredNotifications() {
    return;
  }
}

// Export singleton instance
export const pushNotificationService = new PushNotificationService();

