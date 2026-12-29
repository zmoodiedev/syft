/** @jest-environment jsdom */
import type { User } from 'firebase/auth';
import { disableNativePush, enableNativePush, forgetNativePush, hasNativePush, nativePushChoice, syncNativePush } from '@/app/lib/nativePush';

const user = { getIdToken: async () => 'id-token' } as unknown as User;
const fetchMock = jest.fn();
let phone: { state: string; token?: string };

const installApp = (plugins: string[]) => {
  (window as unknown as { Capacitor?: unknown }).Capacitor = {
    PluginHeaders: plugins.map(name => ({ name })),
    nativePromise: async () => phone,
  };
};
const calls = () => fetchMock.mock.calls.map(([url, o]) => `${o.method} ${url} ${JSON.parse(o.body).token}`);

beforeEach(() => {
  localStorage.clear();
  fetchMock.mockReset().mockResolvedValue({ ok: true });
  global.fetch = fetchMock as unknown as typeof fetch;
  phone = { state: 'granted', token: 'phone-1' };
  installApp(['Push']);
});

describe('notifications in the app', () => {
  it('is only there in app builds that have it', () => {
    expect(hasNativePush()).toBe(true);
    installApp(['GoogleSignIn']);
    expect(hasNativePush()).toBe(false);
    delete (window as unknown as { Capacitor?: unknown }).Capacitor;
    expect(hasNativePush()).toBe(false);
  });

  it('registers the phone when turned on', async () => {
    expect(await enableNativePush(user)).toBe(true);
    expect(calls()).toEqual(['POST /api/push/device phone-1']);
    expect(nativePushChoice()).toBe('on');
  });

  it('stays off when permission is refused or the server fails', async () => {
    phone = { state: 'denied' };
    expect(await enableNativePush(user)).toBe(false);
    phone = { state: 'granted', token: 'phone-1' };
    fetchMock.mockResolvedValue({ ok: false });
    expect(await enableNativePush(user)).toBe(false);
    expect(nativePushChoice()).toBeNull();
  });

  it('stays on if the server could not be told to stop', async () => {
    await enableNativePush(user);
    fetchMock.mockResolvedValue({ ok: false });
    expect(await disableNativePush(user)).toBe(false);
    expect(nativePushChoice()).toBe('on');
  });

  it('re-registers when the app opens, but not after being turned off', async () => {
    await syncNativePush(user);
    expect(calls()).toEqual([]);
    await enableNativePush(user);
    await syncNativePush(user);
    await disableNativePush(user);
    fetchMock.mockClear();
    await syncNativePush(user);
    expect(calls()).toEqual([]);
  });

  it('removes the phone when signing out, and never blocks it', async () => {
    await enableNativePush(user);
    fetchMock.mockClear();
    await forgetNativePush(user);
    expect(calls()).toEqual(['DELETE /api/push/device phone-1']);
    fetchMock.mockRejectedValue(new Error('offline'));
    await expect(forgetNativePush(user)).resolves.toBeUndefined();
  });
});
