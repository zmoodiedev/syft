import type { User } from 'firebase/auth';
import { nativePlugin } from '@/app/lib/nativeApp';

/** Notifications in the Android app, through its Push plugin (mobile/android/.../PushPlugin.java). */
export type PushState = 'granted' | 'denied' | 'prompt';
type Answer = { state: PushState; token?: string };

// Whether notifications are on for this phone. The app's permission alone doesn't say: older
// Android versions grant it to every app, and you can turn ours off in Syft and keep the permission.
const CHOICE_KEY = 'syft_app_push';

const plugin = () => nativePlugin('Push');
export const hasNativePush = () => plugin() !== null;
export const nativePushChoice = (): string | null => {
  try { return localStorage.getItem(CHOICE_KEY); } catch { return null; }
};
const setChoice = (choice: 'on' | 'off') => { try { localStorage.setItem(CHOICE_KEY, choice); } catch {} };

export async function nativePushState(): Promise<PushState> {
  return (await plugin()?.<Answer>('status'))?.state ?? 'denied';
}

async function tellServer(user: User, method: 'POST' | 'DELETE', token: string): Promise<boolean> {
  const res = await fetch('/api/push/device', {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify({ token }),
  });
  return res.ok;
}

/** Asks for permission if needed, then registers this phone. False if either didn't happen. */
export async function enableNativePush(user: User): Promise<boolean> {
  const answer = await plugin()?.<Answer>('enable');
  if (!answer?.token || !(await tellServer(user, 'POST', answer.token))) return false;
  setChoice('on');
  return true;
}

/** Stops notifications to this phone. False if the server couldn't be told, so it's still on. */
export async function disableNativePush(user: User): Promise<boolean> {
  const answer = await plugin()?.<Answer>('token');
  if (answer?.token && !(await tellServer(user, 'DELETE', answer.token))) return false;
  setChoice('off');
  return true;
}

/** Registers the phone again when the app opens: its token can change, and signing out removes it. */
export async function syncNativePush(user: User): Promise<void> {
  if (nativePushChoice() !== 'on') return;
  const answer = await plugin()?.<Answer>('token');
  if (answer?.state === 'granted' && answer.token) await tellServer(user, 'POST', answer.token);
}

/** Before signing out, so the next person on this phone doesn't get your notifications. */
export async function forgetNativePush(user: User): Promise<void> {
  if (!hasNativePush() || nativePushChoice() !== 'on') return;
  const forget = async () => {
    const answer = await plugin()?.<Answer>('token');
    if (answer?.token) await tellServer(user, 'DELETE', answer.token);
  };
  // Don't hold up signing out for long on a bad connection.
  await Promise.race([forget().catch(() => {}), new Promise(resolve => setTimeout(resolve, 3000))]);
}

/** Opens Syft's notification settings on the phone. */
export const openNativePushSettings = () => plugin()?.('openSettings').catch(() => {});
