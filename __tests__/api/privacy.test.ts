/**
 * @jest-environment node
 *
 * Who can see what about other people, and what's left when a friendship ends.
 * ann and ben are friends, ben and cat are friends. cat's profile is private. dan knows nobody.
 */
import { fakeDb } from '../helpers/fakeDb';

let mockDb: ReturnType<typeof fakeDb>;
let mockCaller: { uid: string; email_verified: boolean } | null;
jest.mock('@/lib/firebase-admin', () => ({
  db: { collection: (n: string) => mockDb.collection(n), batch: () => mockDb.batch() },
  auth: { verifyIdToken: async () => { if (!mockCaller) throw new Error('bad token'); return mockCaller; } },
}));
jest.mock('@/lib/rate-limit', () => ({ checkRateLimit: async () => null }));
jest.mock('@/lib/error-log', () => ({ reportError: jest.fn() }));

import { GET as getProfile } from '@/app/api/users/[id]/route';
import { GET as getFriends } from '@/app/api/users/[id]/friends/route';
import { POST as requestFriend } from '@/app/api/friends/request/route';
import { GET as getShare } from '@/app/api/share/[shareId]/route';
import { POST as makeLink, DELETE as turnOffLink } from '@/app/api/share/route';

const as = (uid: string | null, email_verified = true) => { mockCaller = uid ? { uid, email_verified } : null; };
const req = (method = 'GET', body?: object) =>
  new Request('http://localhost/x', { method, headers: mockCaller ? { Authorization: 'Bearer t' } : {}, body: body && JSON.stringify(body) }) as never;
const profile = async (id: string) => getProfile(req(), { params: Promise.resolve({ id }) });
const friends = async (id: string) => getFriends(req(), { params: Promise.resolve({ id }) });
const share = async (shareId: string) => getShare(req(), { params: Promise.resolve({ shareId }) });

beforeEach(() => {
  mockDb = fakeDb({
    users: {
      ann: { displayName: 'Ann', email: 'ann@x.dev', tier: 'Pro', photoURL: 'a.jpg' },
      ben: { displayName: 'Ben', email: 'ben@x.dev', tier: 'Pro' },
      cat: { displayName: 'Cat', email: 'cat@x.dev', tier: 'Free', photoURL: 'c.jpg', bio: 'hi', profileVisibility: 'private' },
      dan: { displayName: 'Dan', email: 'dan@x.dev', tier: 'Pro' },
    },
    friendships: { ann_ben: { userIds: ['ann', 'ben'] }, cat_ben: { userIds: ['cat', 'ben'] } },
    recipes: { r1: { userId: 'ann', name: 'Soup', visibility: 'private', sharedWith: ['ben'] } },
    sharedRecipes: { s1: { senderId: 'ann', receiverId: 'ben', recipeId: 'r1', senderName: 'Made up' } },
    friendRequests: {},
  });
});

describe('profiles', () => {
  it('need an account', async () => {
    as(null);
    expect((await profile('ann')).status).toBe(401);
    expect((await friends('ann')).status).toBe(401);
  });

  it('never include email, and give strangers no plan or dates', async () => {
    as('dan');
    expect(await (await profile('ann')).json()).toEqual({ id: 'ann', displayName: 'Ann', photoURL: 'a.jpg', bio: null });
    expect(await (await profile('cat')).json()).toEqual({ id: 'cat', displayName: 'Cat', photoURL: null, bio: null });
  });

  it('show friends the plan', async () => {
    as('ben');
    expect(await (await profile('ann')).json()).toMatchObject({ tier: 'Pro' });
  });
});

describe('friends lists', () => {
  const ids = async (id: string) => (await (await friends(id)).json()).friends.map((f: { id: string }) => f.id);

  it('are for friends only', async () => {
    as('dan');
    expect(await ids('ben')).toEqual([]);
  });

  it('leave out private people the viewer doesn’t know', async () => {
    as('ann');
    expect(await ids('ben')).toEqual(['ann']);
    as('ben');
    expect((await ids('ben')).sort()).toEqual(['ann', 'cat']);
  });
});

describe('friend requests', () => {
  const ask = (receiverId: string) => requestFriend(req('POST', { receiverId }));
  const sent = () => Object.values(mockDb.all('friendRequests'));

  it('use the name on the profile, and are held for someone on Free', async () => {
    as('dan');
    expect((await requestFriend(req('POST', { receiverId: 'cat', senderName: 'Somebody Else' }))).status).toBe(200);
    expect(sent()).toEqual([expect.objectContaining({ senderId: 'dan', senderName: 'Dan', receiverName: 'Cat', status: 'pending', blockedByTier: true })]);
  });

  it('need a confirmed email', async () => {
    as('dan', false);
    expect((await ask('ann')).status).toBe(403);
    expect(sent()).toHaveLength(0);
  });

  it('need Pro', async () => {
    as('cat');
    expect((await ask('ann')).status).toBe(403);
  });

  it.each([['dan', 'dan', 400], ['ann', 'ben', 409], ['dan', 'ghost', 404]])('%s asking %s gets %i', async (from, to, status) => {
    as(from);
    expect((await ask(to)).status).toBe(status);
  });

  it('can’t be sent twice, or both ways', async () => {
    as('dan');
    await ask('ann');
    expect((await ask('ann')).status).toBe(409);
    as('ann');
    expect((await ask('dan')).status).toBe(409);
  });
});

describe('sent recipes', () => {
  it('open for the friend, under the sender’s real name', async () => {
    as('ben');
    expect(await (await share('s1')).json()).toMatchObject({ senderName: 'Ann', recipe: { name: 'Soup' } });
  });

  it('close when the friendship ends', async () => {
    as('ben');
    await mockDb.collection('friendships').doc('ann_ben').delete();
    expect((await share('s1')).status).toBe(404);
  });
});

describe('share links', () => {
  it('work for anyone until they’re turned off', async () => {
    as('ann');
    const { id } = await (await makeLink(req('POST', { recipeId: 'r1' }))).json();
    as(null);
    expect((await share(id)).status).toBe(200);
    as('ann');
    expect((await turnOffLink(req('DELETE', { recipeId: 'r1' }))).status).toBe(200);
    as(null);
    expect((await share(id)).status).toBe(404);
  });

  it('can’t be turned off by someone else', async () => {
    as('ann');
    const { id } = await (await makeLink(req('POST', { recipeId: 'r1' }))).json();
    as('ben');
    await turnOffLink(req('DELETE', { recipeId: 'r1' }));
    as(null);
    expect((await share(id)).status).toBe(200);
  });
});
