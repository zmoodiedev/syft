import type { CapacitorConfig } from '@capacitor/cli';

// Dev builds load the local Next.js server through `adb reverse tcp:3000 tcp:3000`.
// Set SYFT_APP_URL to point the shell somewhere else (staging, production).
const url = process.env.SYFT_APP_URL ?? 'http://localhost:3000';

const config: CapacitorConfig = {
  appId: 'syft.cooking.app',
  appName: 'Syft',
  webDir: 'www',
  // Lets the site tell it's inside the app (see app/hooks/useInApp.ts).
  appendUserAgent: 'SyftApp/1',
  server: {
    url,
    cleartext: url.startsWith('http://'),
    errorPath: 'offline.html',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
