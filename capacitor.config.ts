import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'org.mypilotbook.app',
  appName: 'PILOT BOOK',
  webDir: 'native-web',
  bundledWebRuntime: false,
  backgroundColor: '#f4f7fb',
  ios: {
    contentInset: 'automatic',
    scrollEnabled: true
  },
  android: {
    allowMixedContent: false
  }
};

export default config;
