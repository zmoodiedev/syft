/**
 * @jest-environment node
 *
 * Blocking, reporting, hiding photos and suspending accounts.
 * ann and ben are friends. cat knows nobody. boss is the admin.
 */
import { fakeDb } from '../helpers/fakeDb';

process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = 'demo';
const PHOTO = 'https://res.cloudinary.com/demo/image/upload/v1/syft_recipes/soup.webp';
const PHOTO_BACK = 'https://res.cloudinary.com/demo/image/upload/v2/syft_recipes/soup2.webp';

let mockDb: ReturnType<typeof fakeDb>;
let mockCaller: { uid: string; email_verified: boolean } | null;
const mockDisabled = new Set<string>();
const mockRevoked = jest.fn();
jest.mock('@/lib/firebase-admin', () => ({
  db: { collection: (n: string) => mockDb.collection(n), batch: () => mockDb.batch() },
  auth: {
    verifyIdToken: async (_t: string, check?: boolean) => {
      if (!mockCaller || (check && mockDisabled.has(mockCaller.uid))) throw new Error('bad token');
      return mockCaller;
    },
    getUser: async (uid: string) => ({ uid, displayName: uid, email: `${uid}@x.dev`, metadata: { creationTime: 'then' } }),
    updateUser: async (uid: string, { disabled }: { disabled: boolean }) => { if (disabled) mockDisabled.add(uid); else mockDisabled.delete(uid); },
    revokeRefreshTokens: (uid: string) => mockRevoked(uid),
  },
}));
jest.mock('server-only', () => ({}), { virtual: true });
jest.mock('next/server', () => ({ ...jest.requireActual('next/server'), after: jest.fn() }));
const mockClear = jest.fn<Promise<void>, [string]>(async () => {});
jest.mock('@vercel/functions', () => ({ dangerouslyDeleteBySrcImage: (u: string) => mockClear(u) }));
const mockCloud = {
  rename: jest.fn<Promise<object>, unknown[]>(async () => ({ format: 'webp', tags: ['uid_ann'] })),
  upload: jest.fn<Promise<object>, unknown[]>(async () => ({ secure_url: PHOTO_BACK })),
  destroy: jest.fn<Promise<object>, unknown[]>(async () => ({})),
  byIds: jest.fn<Promise<object>, unknown[]>(async () => ({ resources: [{ public_id: 'syft_recipes/soup', secure_url: PHOTO, tags: ['uid_ann'] }] })),
  remove: jest.fn<Promise<object>, unknown[]>(async () => ({})),
};
jest.mock('cloudinary', () => ({ v2: {
  config: () => {},
  uploader: {
    rename: (...a: unknown[]) => mockCloud.rename(...a), upload: (...a: unknown[]) => mockCloud.upload(...a),
    destroy: (...a: unknown[]) => mockCloud.destroy(...a),
  },
  api: {
    resource: async () => ({ format: 'webp', tags: ['uid_ann'] }),
    resources_by_ids: (...a: unknown[]) => mockCloud.byIds(...a), delete_resources: (...a: unknown[]) => mockCloud.remove(...a),
  },
  utils: { private_download_url: () => 'https://locked.example/soup' },
  url: (_id: string, o: { type?: string }) => `https://blurred.example/${o.type ?? 'upload'}`,
} }));
const mockEmail = jest.fn<Promise<object>, [{ subject: string; text: string }]>(async () => ({ error: null }));
jest.mock('resend', () => ({ Resend: class { emails = { send: (m: { subject: string; text: string }) => mockEmail(m) }; } }));
jest.mock('@/lib/rate-limit', () => ({ checkRateLimit: async () => null, clientIp: () => '1.1.1.1' }));
jest.mock('@/lib/error-log', () => ({ reportError: jest.fn() }));

import { GET as getBlocks, POST as blockRoute, DELETE as unblockRoute } from '@/app/api/blocks/route';
import { POST as report } from '@/app/api/reports/route';
import { GET as adminList, POST as adminAct } from '@/app/api/admin/reports/route';
import { GET as getProfile } from '@/app/api/users/[id]/route';
import { GET as getFriends } from '@/app/api/users/[id]/friends/route';
import { POST as requestFriend } from '@/app/api/friends/request/route';
import { POST as acceptFriend } from '@/app/api/friends/accept/route';
import { GET as getShare } from '@/app/api/share/[shareId]/route';
import { deletePhotos } from '@/lib/photos';
import { reportError } from '@/lib/error-log';

const as = (uid: string | null, email_verified = true) => { mockCaller = uid ? { uid, email_verified } : null; };
const req = (method = 'GET', body?: object) =>
  new Request('http://localhost/x', { method, headers: mockCaller ? { Authorization: 'Bearer t' } : {}, body: body && JSON.stringify(body) }) as never;
const profile = (id: string) => getProfile(req(), { params: Promise.resolve({ id }) });
const block = (userId: string) => blockRoute(req('POST', { userId }));
const send = (body: object) => report(req('POST', { details: '', ...body }));
const act = (body: object) => { as('boss'); return adminAct(req('POST', body)); };
const reports = () => Object.entries(mockDb.all('reports')) as [string, Record<string, unknown>][];
const recipe = (id = 'r1') => mockDb.all('recipes')[id] as Record<string, unknown>;

beforeEach(() => {
  jest.clearAllMocks();
  mockDisabled.clear();
  mockDb = fakeDb({
    users: {
      ann: { displayName: 'Ann', email: 'ann@x.dev', tier: 'Pro' },
      ben: { displayName: 'Ben', email: 'ben@x.dev', tier: 'Pro' },
      cat: { displayName: 'Cat', email: 'cat@x.dev', tier: 'Pro' },
      boss: { displayName: 'Boss', tier: 'Pro', role: 'admin' },
    },
    friendships: { ann_ben: { userIds: ['ann', 'ben'], createdAt: 1 }, ben_cat: { userIds: ['ben', 'cat'] } },
    recipes: {
      r1: { userId: 'ann', name: 'Soup', visibility: 'friends', imageUrl: PHOTO },
      copy: { userId: 'ben', name: 'Soup', visibility: 'friends', imageUrl: PHOTO },
    },
    sharedRecipes: {
      link: { kind: 'link', senderId: 'ann', recipeId: 'r1', recipeImageUrl: PHOTO },
      sent: { senderId: 'ann', receiverId: 'ben', recipeId: 'r1' },
      other: { senderId: 'ben', receiverId: 'cat', recipeId: 'copy' },
    },
    notifications: { n1: { fromUserId: 'ann', userId: 'ben' }, n2: { fromUserId: 'cat', userId: 'ben' } },
    friendRequests: { q1: { senderId: 'cat', receiverId: 'ann', status: 'pending' } },
  });
});

describe('blocking', () => {
  it('ends the friendship and clears what was between them, and nothing else', async () => {
    as('ben');
    expect((await block('ann')).status).toBe(200);
    expect(Object.keys(mockDb.all('friendships'))).toEqual(['ben_cat']);
    expect(Object.keys(mockDb.all('sharedRecipes'))).toEqual(['link', 'other']);
    expect(Object.keys(mockDb.all('notifications'))).toEqual(['n2']);
  });

  it('hides the blocker, and never says why', async () => {
    as('ben');
    await block('ann');
    as('ann');
    const gone = await profile('ben');
    const nobody = await profile('nobody');
    expect([gone.status, await gone.json()]).toEqual([nobody.status, await nobody.json()]);
    const res = await requestFriend(req('POST', { receiverId: 'ben' }));
    expect([res.status, await res.json()]).toEqual([404, { error: 'User not found' }]);
  });

  it('shows the blocker just a name, and a way back', async () => {
    as('ben');
    await block('ann');
    expect(await (await profile('ann')).json()).toMatchObject({ displayName: 'Ann', bio: null, photoURL: null, blockedByYou: true });
    expect((await requestFriend(req('POST', { receiverId: 'ann' }))).status).toBe(409);
    expect(await (await getBlocks(req())).json()).toEqual({ people: [{ id: 'ann', name: 'Ann' }] });
    await unblockRoute(req('DELETE', { userId: 'ann' }));
    expect(await (await getBlocks(req())).json()).toEqual({ people: [] });
    expect((await requestFriend(req('POST', { receiverId: 'ann' }))).status).toBe(200);
  });

  it('leaves blocked people out of a shared friend’s list', async () => {
    as('cat');
    await block('ann');
    const ids = async () => (await (await getFriends(req(), { params: Promise.resolve({ id: 'ben' }) })).json()).friends.map((f: { id: string }) => f.id);
    expect(await ids()).toEqual(['cat']);
  });

  it('refuses a request that was waiting', async () => {
    mockDb = fakeDb({ users: { ann: {}, cat: {} }, blocks: { ann_cat: { blockerId: 'ann', blockedId: 'cat' } }, friendRequests: { q1: { senderId: 'cat', receiverId: 'ann', status: 'pending' } } });
    as('ann');
    expect((await acceptFriend(req('POST', { requestId: 'q1' }))).status).toBe(404);
    expect(mockDb.all('friendships')).toEqual({});
  });

  it('needs an account, and someone else to block', async () => {
    as(null);
    expect((await block('ann')).status).toBe(401);
    as('ann');
    expect((await block('ann')).status).toBe(400);
    expect((await block('nobody')).status).toBe(404);
    expect((await block('a/b')).status).toBe(400);
  });
});

describe('reporting', () => {
  it('saves one report however many times it’s sent, and emails no details', async () => {
    as('ben');
    await send({ kind: 'recipe', id: 'r1', reason: 'sexual', details: ' not soup ' });
    await send({ kind: 'recipe', id: 'r1', reason: 'sexual' });
    expect(reports()).toHaveLength(1);
    expect(reports()[0][1]).toMatchObject({ targetUserId: 'ann', name: 'Soup', photoUrl: PHOTO, details: 'not soup', reporterId: 'ben', status: 'open' });
    expect(mockEmail).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(mockEmail.mock.calls)).not.toMatch(/Ann|Ben|Soup|cloudinary/);
    expect(recipe().imageUrl).toBe(PHOTO);
  });

  it('only works on what the person can see', async () => {
    as('cat');
    expect((await send({ kind: 'recipe', id: 'r1', reason: 'spam' })).status).toBe(404);
    as(null);
    expect((await send({ kind: 'recipe', id: 'r1', reason: 'spam' })).status).toBe(404);
    expect((await send({ kind: 'user', id: 'ann', reason: 'spam' })).status).toBe(404);
    expect((await send({ kind: 'share', id: 'sent', reason: 'spam' })).status).toBe(404);
    expect((await send({ kind: 'share', id: 'link', reason: 'spam' })).status).toBe(200);
    expect(reports()).toHaveLength(1);
  });

  it('refuses a made-up reason, and your own things', async () => {
    as('ann');
    expect((await send({ kind: 'recipe', id: 'r1', reason: 'x' })).status).toBe(400);
    expect((await send({ kind: 'recipe', id: 'r1', reason: 'spam' })).status).toBe(400);
  });

  it('hides the photo straight away when a child may be at risk', async () => {
    as('ben');
    await send({ kind: 'recipe', id: 'r1', reason: 'child' });
    expect(mockCloud.rename).toHaveBeenCalledWith('syft_recipes/soup', 'syft_recipes/soup', { type: 'upload', to_type: 'authenticated', invalidate: true });
    expect([recipe().imageUrl, recipe('copy').imageUrl]).toEqual([null, null]);
    expect((mockDb.all('sharedRecipes').link as Record<string, unknown>).recipeImageUrl).toBeNull();
    expect(mockClear).toHaveBeenCalledWith(PHOTO);
    expect(mockCloud.destroy).not.toHaveBeenCalled();
  });

  it('but not for people without a confirmed account', async () => {
    as(null);
    await send({ kind: 'share', id: 'link', reason: 'child' });
    as('ben', false);
    await send({ kind: 'recipe', id: 'r1', reason: 'child' });
    expect(reports()).toHaveLength(2);
    expect(mockCloud.rename).not.toHaveBeenCalled();
  });

  it('keeps the report when hiding the photo fails', async () => {
    mockCloud.rename.mockRejectedValueOnce(new Error('down'));
    const api = jest.requireMock('cloudinary').v2.api;
    const real = api.resource;
    api.resource = async () => { throw new Error('down'); };
    as('ben');
    expect((await send({ kind: 'recipe', id: 'r1', reason: 'child' })).status).toBe(200);
    api.resource = real;
    expect(reports()).toHaveLength(1);
    expect(reportError).toHaveBeenCalled();
    expect(mockEmail.mock.calls[0][0].subject).not.toContain('hidden');
  });
});

describe('evidence', () => {
  it('can’t be deleted while a report is open, and goes when it’s closed', async () => {
    as('ben');
    await send({ kind: 'recipe', id: 'r1', reason: 'sexual' });
    await mockDb.collection('recipes').doc('r1').delete();
    await mockDb.collection('recipes').doc('copy').delete();
    expect(await deletePhotos([PHOTO], 'ann')).toBe(0);
    await act({ action: 'close', reportId: reports()[0][0] });
    expect(mockCloud.remove).toHaveBeenCalledWith(['syft_recipes/soup'], expect.anything());
  });
});

describe('the admin page', () => {
  const reportIt = async (reason = 'sexual') => { as('ben'); await send({ kind: 'recipe', id: 'r1', reason }); return reports()[0][0]; };

  it('is for admins only', async () => {
    const id = await reportIt();
    expect((await adminList(req())).status).toBe(404);
    expect((await adminAct(req('POST', { action: 'hide-photo', reportId: id }))).status).toBe(404);
    expect(mockCloud.rename).not.toHaveBeenCalled();
  });

  it('sends only the blurred photo until the real one is asked for, and notes that', async () => {
    const id = await reportIt();
    as('boss');
    const text = await (await adminList(req())).text();
    expect(text).toContain('https://blurred.example/upload');
    expect(text).not.toContain(PHOTO);
    expect(await (await act({ action: 'view-photo', reportId: id })).json()).toEqual({ url: PHOTO });
    expect(Object.values(mockDb.all('moderationLog'))).toEqual([expect.objectContaining({ action: 'view-photo', by: 'boss' })]);
  });

  it('hides a photo and puts it back where it was', async () => {
    const id = await reportIt();
    await act({ action: 'hide-photo', reportId: id });
    expect(recipe().imageUrl).toBeNull();
    // Someone who has added another photo since keeps theirs.
    await mockDb.collection('recipes').doc('copy').update({ imageUrl: 'new' });
    expect((await act({ action: 'restore-photo', reportId: id })).status).toBe(200);
    expect([recipe().imageUrl, recipe('copy').imageUrl]).toEqual([PHOTO_BACK, 'new']);
    expect(reports()[0][1].photoUrl).toBe(PHOTO_BACK);
    expect(mockDb.all('hiddenPhotos')).toEqual({});
  });

  it('remembers every place when hiding is tried twice', async () => {
    const id = await reportIt();
    await act({ action: 'hide-photo', reportId: id });
    await act({ action: 'hide-photo', reportId: id });
    await act({ action: 'restore-photo', reportId: id });
    expect([recipe().imageUrl, recipe('copy').imageUrl]).toEqual([PHOTO_BACK, PHOTO_BACK]);
  });

  it('closes every report about the same thing', async () => {
    const id = await reportIt();
    as(null);
    await send({ kind: 'share', id: 'link', reason: 'spam' });
    await act({ action: 'close', reportId: id });
    expect(reports().map(([, r]) => r.status)).toEqual(['closed', 'closed']);
  });
});

describe('suspending', () => {
  const suspendAnn = () => act({ action: 'suspend', userId: 'ann' });

  it('signs them out and hides them from everyone', async () => {
    expect((await suspendAnn()).status).toBe(200);
    expect([mockDisabled.has('ann'), mockRevoked.mock.calls]).toEqual([true, [['ann']]]);
    as('ben');
    expect((await profile('ann')).status).toBe(404);
    expect((await getShare(req(), { params: Promise.resolve({ shareId: 'link' }) })).status).toBe(404);
    expect(Object.keys(mockDb.all('friendships'))).toEqual(['ben_cat']);
    as('ann');
    expect((await requestFriend(req('POST', { receiverId: 'cat' }))).status).toBe(401);
  });

  it('gives their friends back, unless one blocked them meanwhile', async () => {
    await suspendAnn();
    await act({ action: 'reinstate', userId: 'ann' });
    expect(mockDb.all('friendships').ann_ben).toEqual({ userIds: ['ann', 'ben'], createdAt: 1 });
    expect([mockDisabled.has('ann'), mockDb.all('suspensions')]).toEqual([false, {}]);

    await suspendAnn();
    await mockDb.collection('blocks').doc('ben_ann').set({ blockerId: 'ben', blockedId: 'ann' });
    await act({ action: 'reinstate', userId: 'ann' });
    expect(mockDb.all('friendships').ann_ben).toBeUndefined();
  });

  it('can’t be used on an admin', async () => {
    expect((await act({ action: 'suspend', userId: 'boss' })).status).toBe(400);
    expect(mockDisabled.size).toBe(0);
  });
});
