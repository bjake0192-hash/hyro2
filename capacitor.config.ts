import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.hyro.app',
  appName: 'Hyro',
  webDir: 'dist',
  server: {
    url: 'https://usehyro.com',
    cleartext: false
  }
};

export default config;

