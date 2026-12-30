/**
 * @jest-environment node
 *
 * Getting Pro releases friend requests that were held back on Free. It must never accept them.
 */
import { fakeDb } from '../helpers/fakeDb';

let mockDb: ReturnType<typeof fakeDb>;
const mockEvent = jest.fn();

jest.mock('@/lib/firebase-admin', () => ({ get db() { return mockDb; } }));
jest.mock('firebase-admin/firestore', () => ({ FieldValue: { delete: () => undefined, serverTimestamp: () => 'now' } }));
jest.mock('@/lib/stripe', () => ({
  stripe: {
    webhooks: { constructEvent: () => mockEvent() },
    subscriptions: { retrieve: async () => ({ items: { data: [{ plan: { interval: 'month' } }] } }) },
  },
}));
jest.mock('@/lib/analytics-server', () => ({ logEvent: jest.fn() }));
jest.mock('@/lib/error-log', () => ({ reportError: jest.fn() }));

import { POST } from '@/app/api/stripe/webhook/route';

const checkout = { type: 'checkout.session.completed', data: { object: { mode: 'subscription', metadata: { userId: 'me' }, subscription: 's' } } };
const reactivated = { type: 'customer.subscription.updated', data: { object: { status: 'active', metadata: { userId: 'me' }, items: { data: [{ plan: { interval: 'month' } }] } } } };

const run = (event: unknown) => {
  mockEvent.mockReturnValue(event);
  return POST(new Request('http://localhost/', { method: 'POST', headers: { 'stripe-signature': 's' }, body: '{}' }));
};

beforeEach(() => {
  mockDb = fakeDb({
    users: { me: { tier: 'Free' }, bob: { displayName: 'Bob', photoURL: 'bob.jpg' }, mal: { displayName: 'Mal' } },
    friendRequests: {
      q1: { senderId: 'bob', senderName: 'Not Bob', receiverId: 'me', status: 'pending', blockedByTier: true },
      q2: { senderId: 'mal', receiverId: 'me', status: 'pending', blockedByTier: true },
      other: { senderId: 'bob', receiverId: 'zoe', status: 'pending', blockedByTier: true },
    },
    notifications: {
      n1: { userId: 'me', type: 'friend_request_gated', fromUserId: 'bob' },
      n2: { userId: 'zoe', type: 'friend_request_gated', fromUserId: 'bob' },
      n3: { userId: 'me', type: 'recipe_share', fromUserId: 'bob' },
    },
  });
});

describe.each([['new Pro', checkout], ['returning to Pro', reactivated]])('%s', (_, event) => {
  it('makes no friends', async () => {
    expect((await run(event)).status).toBe(200);
    expect(mockDb.all('friendships')).toEqual({});
    expect(Object.values(mockDb.all('notifications')).some(n => n.type === 'friend_accept')).toBe(false);
  });

  it('keeps the requests, no longer held back', async () => {
    await run(event);
    const { q1, q2, other } = mockDb.all('friendRequests');
    expect([q1.status, q1.blockedByTier, q2.blockedByTier]).toEqual(['pending', undefined, undefined]);
    expect(other.blockedByTier).toBe(true);
  });

  it('swaps the “get Pro” note for one with Accept and Decline', async () => {
    await run(event);
    const notes = mockDb.all('notifications');
    expect(notes.n1).toBeUndefined();
    expect(notes.n2).toBeDefined();
    expect(notes.n3).toBeDefined();
    const asks = Object.values(notes).filter(n => n.type === 'friend_request');
    expect(asks).toHaveLength(2);
    // The name comes from Bob's profile, not from what the request claims.
    expect(asks[0]).toMatchObject({ userId: 'me', fromUserId: 'bob', fromUserName: 'Bob', fromUserPhoto: 'bob.jpg', relatedItemId: 'q1', isRead: false });
  });

  it('does nothing the second time Stripe sends it', async () => {
    await run(event);
    await run(event);
    expect(Object.values(mockDb.all('notifications')).filter(n => n.type === 'friend_request')).toHaveLength(2);
  });
});
