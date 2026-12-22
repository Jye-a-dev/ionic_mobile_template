import 'dotenv/config';
import type { CapacitorConfig } from '@capacitor/cli';

const port = Number(process.env.PORT) || 8000;
const isLiveReload = process.env.CAP_LIVE_RELOAD === '1';
const liveReloadUrl = process.env.CAP_SERVER_URL || `http://localhost:${port}`;

const config: CapacitorConfig = {
  appId: 'com.template.ionicmobile',
  appName: 'Ionic Mobile Template',
  webDir: 'dist',
  plugins: {
    StatusBar: {
      overlaysWebView: false,
    },
  },
  ...(isLiveReload
    ? {
        server: {
          url: liveReloadUrl,
          cleartext: true,
        },
      }
    : {}),
};

export default config;
