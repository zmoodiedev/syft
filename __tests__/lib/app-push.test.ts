/** @jest-environment node */
const mockSend = jest.fn();
const mockReport = jest.fn();
const store = new Map<string, { uid: string; token: string }>();
const ref = (id: string) => ({
  set: async (d: { uid: string; token: string }) => { store.set(id, d); },
  get: async () => ({ get: (k: 'uid') => store.get(id)?.[k] }),
  delete: async () => { store.delete(id); },
});
const query = (uid: string) => {
  const q = {
    limit: () => q,
    get: async () => {
      const docs = [...store].filter(([, d]) => d.uid === uid).map(([id, d]) => ({ ref: ref(id), get: (k: 'token') => d[k] }));
      return { docs, empty: docs.length === 0 };
    },
  };
  return q;
};
jest.mock('server-only', () => ({}), { virtual: true });
jest.mock('@/lib/firebase-admin', () => ({ db: { collection: () => ({ doc: ref, where: (_f: string, _o: string, uid: string) => query(uid) }) } }));
jest.mock('@/lib/error-log', () => ({ reportError: (...a: unknown[]) => mockReport(...a) }));
jest.mock('firebase-admin/firestore', () => ({ FieldValue: { serverTimestamp: () => 'now' } }));
jest.mock('firebase-admin/messaging', () => ({ getMessaging: () => ({ sendEachForMulticast: mockSend }) }));

import { removeAllDevices, removeDevice, saveDevice, sendToApp } from '@/lib/app-push';

const message = { title: 'New friend request', body: 'Marie wants to be your friend on Syft.', url: '/profile/me?tab=notifications' };
const owners = () => [...store.values()].map(d => `${d.uid}:${d.token}`);

describe('app notifications', () => {
  const env = process.env.VERCEL_ENV;
  beforeEach(() => { store.clear(); jest.clearAllMocks(); process.env.VERCEL_ENV = 'production'; });
  afterAll(() => { process.env.VERCEL_ENV = env; });

  it('gives a phone to whoever signed in on it last', async () => {
    await saveDevice('me', 'phone-1');
    await saveDevice('you', 'phone-1');
    expect(owners()).toEqual(['you:phone-1']);
  });

  it("doesn't let someone remove another person's phone", async () => {
    await saveDevice('me', 'phone-1');
    await removeDevice('you', 'phone-1');
    expect(owners()).toEqual(['me:phone-1']);
    await removeDevice('me', 'phone-1');
    expect(owners()).toEqual([]);
  });

  it('sends to all of their phones and nobody else’s', async () => {
    await saveDevice('me', 'phone-1');
    await saveDevice('me', 'phone-2');
    await saveDevice('you', 'phone-3');
    mockSend.mockResolvedValue({ responses: [{ success: true }, { success: true }] });
    await sendToApp('me', message);
    expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ tokens: ['phone-1', 'phone-2'], data: { syft_path: message.url } }));
  });

  it.each(['preview', 'development', undefined])('sends nothing when the environment is %s', async (value) => {
    if (value) process.env.VERCEL_ENV = value; else delete process.env.VERCEL_ENV;
    await saveDevice('me', 'phone-1');
    await sendToApp('me', message);
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('forgets a phone that uninstalled the app, and keeps it on other errors', async () => {
    await saveDevice('me', 'gone');
    await saveDevice('me', 'busy');
    mockSend.mockResolvedValue({ responses: [
      { success: false, error: { code: 'messaging/registration-token-not-registered' } },
      { success: false, error: { code: 'messaging/server-unavailable' } },
    ] });
    await sendToApp('me', message);
    expect(owners()).toEqual(['me:busy']);
    expect(mockReport).toHaveBeenCalledTimes(1);
  });

  it('never throws', async () => {
    await saveDevice('me', 'phone-1');
    mockSend.mockRejectedValue(new Error('down'));
    await expect(sendToApp('me', message)).resolves.toBeUndefined();
  });

  it('forgets every phone when the account is deleted', async () => {
    await saveDevice('me', 'phone-1');
    await saveDevice('you', 'phone-2');
    await removeAllDevices('me');
    expect(owners()).toEqual(['you:phone-2']);
  });
});
