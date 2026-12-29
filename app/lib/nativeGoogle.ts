/**
 * Google sign-in inside the Android app. Google won't show its sign-in page in a WebView,
 * so the app's native GoogleSignIn plugin (mobile/android/.../GoogleSignInPlugin.java) asks
 * Android for a Google ID token, and we sign in to Firebase with that instead of a popup.
 */
import { GoogleAuthProvider, type OAuthCredential } from 'firebase/auth';
import { nativePlugin } from './nativeApp';

/** Errors from the app's picker carry this code; their message is safe to show as is. */
export const NATIVE_GOOGLE_ERROR = 'app/native-google';
const fail = (message: string) => Object.assign(new Error(message), { code: NATIVE_GOOGLE_ERROR });

function bridge() {
  return nativePlugin('GoogleSignIn');
}

/** True when this page runs in the Syft app with native Google sign-in available. */
export const hasNativeGoogle = () => bridge() !== null;

/**
 * Shows Android's Google account picker. Resolves to a Firebase credential,
 * or null if the person backed out.
 */
export async function nativeGoogleCredential(): Promise<OAuthCredential | null> {
  const call = bridge();
  if (!call) throw fail('Google sign-in isn’t available here.');
  try {
    const { idToken } = await call<{ idToken: string }>('signIn');
    return GoogleAuthProvider.credential(idToken);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'cancelled') return null;
    if (code === 'no-account') throw fail('Add a Google account to this phone first, then try again.');
    if (code === 'not-configured') throw fail('Google sign-in isn’t set up in the app yet. Use your email and password for now.');
    throw fail('Google sign-in didn’t work. Try again in a moment.');
  }
}

/** Forget the picked account, so the next sign-in asks which one. Never throws. */
export async function nativeGoogleSignOut() {
  try { await bridge()?.('signOut'); } catch {}
}
