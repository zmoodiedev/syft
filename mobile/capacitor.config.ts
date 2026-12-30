import type { CapacitorConfig } from '@capacitor/cli';
import { existsSync, readFileSync } from 'node:fs';

// Settings come from the environment or mobile/.env.local (git-ignored):
//   SYFT_APP_URL   where the app loads Syft from. Default: the local dev server, reached
//                  through `adb reverse tcp:3000 tcp:3000`.
//   VERCEL_BYPASS  Vercel's "Protection Bypass for Automation" secret, for a protected
//                  staging deployment. Builds made with it carry it, so don't ship those.
// Run `npx cap sync android` after changing either.
// Store builds (`npm run release`) ignore both and always load the live site.
const release = process.env.SYFT_RELEASE === '1';
const local: Record<string, string> = {};
if (existsSync('.env.local')) {
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2]) local[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const setting = (name: string) => process.env[name] || local[name] || undefined;

const url = (release ? 'https://www.syft.cooking' : setting('SYFT_APP_URL') ?? 'http://localhost:3000').replace(/\/+$/, '');
const bypass = release ? undefined : setting('VERCEL_BYPASS');

const config: CapacitorConfig = {
  appId: 'syft.cooking.app',
  appName: 'Syft',
  webDir: 'www',
  // Mint, so there's no white flash between the launch screen and the first page.
  backgroundColor: '#F7F3E9',
  // Lets the site tell it's inside the app (see app/hooks/useInApp.ts).
  appendUserAgent: 'SyftApp/1',
  server: {
    url,
    cleartext: url.startsWith('http://'),
    errorPath: 'offline.html',
    // The first page load hands Vercel the secret; it answers with a cookie that covers the rest.
    ...(bypass && {
      appStartPath: `/?x-vercel-protection-bypass=${encodeURIComponent(bypass)}&x-vercel-set-bypass-cookie=true`,
    }),
  },
  android: {
    allowMixedContent: false,
  },
  // Read by MainActivity, for the pages and requests it makes itself.
  plugins: bypass ? { SyftApp: { vercelBypass: bypass } } : {},
};

export default config;
