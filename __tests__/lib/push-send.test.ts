/** @jest-environment node */
const mockApp = jest.fn();
const mockWeb = jest.fn();
let userData: Record<string, unknown> | undefined;
let pending = true;
jest.mock('server-only', () => ({}), { virtual: true });
jest.mock('@/lib/firebase-admin', () => ({
  auth: { verifyIdToken: async () => ({ uid: 'marie' }) },
  db: { collection: () => ({ doc: () => ({ get: async () => ({ data: () => userData }), update: jest.fn() }) }) },
}));
jest.mock('@/lib/relations', () => ({
  pendingRequest: async () => pending,
  friendShare: async () => (pending ? { recipeName: 'Soup' } : null),
  publicIdentity: async () => ({ name: 'Marie' }),
}));
jest.mock('@/lib/rate-limit', () => ({ checkRateLimit: async () => null, notifyLimit: {} }));
jest.mock('@/lib/app-push', () => ({ sendToApp: (...a: unknown[]) => mockApp(...a) }));
jest.mock('firebase-admin/firestore', () => ({ FieldValue: { delete: () => null } }));
jest.mock('web-push', () => ({ __esModule: true, default: { setVapidDetails: jest.fn(), sendNotification: (...a: unknown[]) => mockWeb(...a) } }));

import { POST } from '@/app/api/push/send/route';

const send = (type: string) => POST(new Request('http://x/api/push/send', {
  method: 'POST',
  headers: { Authorization: 'Bearer t' },
  body: JSON.stringify({ toUserId: 'me', type }),
}) as never);

describe('/api/push/send', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    pending = true;
    userData = {};
    process.env.VAPID_SUBJECT = 'mailto:x@example.com';
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'pub';
    process.env.VAPID_PRIVATE_KEY = 'priv';
  });

  it('reaches the app even if the person never turned on browser notifications', async () => {
    expect((await send('recipe_share')).status).toBe(200);
    expect(mockWeb).not.toHaveBeenCalled();
    expect(mockApp).toHaveBeenCalledWith('me', { title: 'Recipe shared with you', body: 'Marie shared "Soup" with you.', url: '/profile/me?tab=notifications' });
  });

  it('sends the same message to a browser that has them on', async () => {
    userData = { pushNotificationsEnabled: true, pushSubscription: '{"endpoint":"e"}' };
    await send('friend_request');
    expect(JSON.parse(mockWeb.mock.calls[0][1])).toEqual(mockApp.mock.calls[0][1]);
  });

  it('sends nothing without a real request or share', async () => {
    pending = false;
    expect((await send('friend_request')).status).toBe(403);
    expect((await send('recipe_share')).status).toBe(403);
    expect((await send('other')).status).toBe(400);
    expect(mockApp).not.toHaveBeenCalled();
  });
});
