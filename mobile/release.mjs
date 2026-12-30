// Builds the signed app for Google Play: npm run release
// Needs JAVA_HOME (JDK 21), ANDROID_HOME, and android/keystore.properties (git-ignored):
//   storeFile=C:/path/to/syft-upload.jks
//   storePassword=...
//   keyAlias=syft
//   keyPassword=...
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, SYFT_RELEASE: '1' } });
const fail = (why) => { console.error(`\n${why}`); process.exit(1); };

if (!existsSync('android/keystore.properties')) fail('android/keystore.properties is missing. See the top of release.mjs.');

run('node node_modules/@capacitor/cli/bin/capacitor copy android', '.');

// Last check before it's packed: the live site, and nothing from staging.
const config = JSON.parse(readFileSync('android/app/src/main/assets/capacitor.config.json', 'utf8'));
if (config.server?.url !== 'https://www.syft.cooking') fail(`The app would load ${config.server?.url}, not the live site.`);
if (config.server.appStartPath || config.plugins?.SyftApp) fail('The staging secret is still in the app settings.');

run(`${process.platform === 'win32' ? 'gradlew.bat' : './gradlew'} bundleRelease --console=plain`, 'android');
console.log('\nUpload this to Google Play: mobile/android/app/build/outputs/bundle/release/app-release.aab');
