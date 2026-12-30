/**
 * @jest-environment node
 *
 * Deleting a recipe or an account also deletes its photos from Cloudinary, but never
 * someone else's photo, and never one that's still showing somewhere.
 */
import { fakeDb } from '../helpers/fakeDb';

process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = 'syft';

let mockDb: ReturnType<typeof fakeDb>;
const mockReport = jest.fn();
// What's on Cloudinary: ID -> photo
const mockPhotos = new Map<string, { secure_url: string; tags: string[] }>();
const mockLookup = jest.fn();
const mockDelete = jest.fn();

jest.mock('@/lib/firebase-admin', () => ({
  get db() { return mockDb; },
  auth: { verifyIdToken: async (token: string) => ({ uid: token }), deleteUser: jest.fn() },
}));
jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    api: {
      resources_by_ids: (...a: unknown[]) => mockLookup(...a),
      delete_resources: (...a: unknown[]) => mockDelete(...a),
    },
  },
}));
jest.mock('@/lib/error-log', () => ({ reportError: (...a: unknown[]) => mockReport(...a) }));
jest.mock('@/lib/stripe', () => ({ stripe: {} }));
jest.mock('@/lib/analytics-server', () => ({ logEvent: jest.fn() }));
jest.mock('@/lib/app-push', () => ({ removeAllDevices: jest.fn() }));
jest.mock('@/lib/sharedRecipe', () => ({ deleteSharesForRecipes: jest.fn(), deleteSharesForUser: jest.fn() }));

import { DELETE as deleteRecipe } from '@/app/api/recipes/delete/route';
import { DELETE as deleteAccount } from '@/app/api/users/delete-account/route';
import { photoId } from '@/lib/photos';

const url = (name: string) => `https://res.cloudinary.com/syft/image/upload/v1700000000/syft_recipes/${name}.webp`;
const upload = (name: string, owner?: string) =>
  mockPhotos.set(`syft_recipes/${name}`, { secure_url: url(name), tags: owner ? [`uid_${owner}`] : [] });
const left = () => [...mockPhotos.keys()].map(id => id.split('/')[1]);

const request = (uid: string, body = {}) =>
  new Request('http://localhost/', { method: 'DELETE', headers: { Authorization: `Bearer ${uid}` }, body: JSON.stringify(body) });

beforeEach(() => {
  jest.clearAllMocks();
  mockPhotos.clear();
  mockLookup.mockImplementation(async (ids: string[]) => ({
    resources: ids.filter(id => mockPhotos.has(id)).map(id => ({ public_id: id, ...mockPhotos.get(id)! })),
  }));
  mockDelete.mockImplementation(async (ids: string[]) => { ids.forEach(id => mockPhotos.delete(id)); });
});

describe('photoId', () => {
  it('drops the version and the file extension', () => {
    expect(photoId(url('abc'))).toBe('syft_recipes/abc');
    expect(photoId('https://res.cloudinary.com/syft/image/upload/whiisk_recipes/old.jpg')).toBe('whiisk_recipes/old');
  });

  it.each([
    ['another Cloudinary account', 'https://res.cloudinary.com/foodsite/image/upload/syft_recipes/abc.webp'],
    ['a lookalike address', 'https://example.com/res.cloudinary.com/syft/image/upload/syft_recipes/abc.webp'],
    ['a file outside the upload folders', 'https://res.cloudinary.com/syft/image/upload/v1/brand/logo.png'],
    ['a Google photo', 'https://lh3.googleusercontent.com/a/abc'],
    ['nonsense', 'nope'],
    ['nothing', undefined],
  ])('ignores %s', (_, value) => expect(photoId(value)).toBeNull());
});

describe('deleting a recipe', () => {
  const remove = (uid: string, recipeId: string) => deleteRecipe(request(uid, { recipeId }));

  it('deletes the photo, cached copies included', async () => {
    upload('soup', 'ann');
    mockDb = fakeDb({ recipes: { r1: { userId: 'ann', imageUrl: url('soup') } } });
    expect((await remove('ann', 'r1')).status).toBe(200);
    expect(mockDb.all('recipes')).toEqual({});
    expect(left()).toEqual([]);
    expect(mockDelete).toHaveBeenCalledWith(['syft_recipes/soup'], expect.objectContaining({ invalidate: true }));
  });

  it('keeps the photo while a friend’s saved copy shows it', async () => {
    upload('soup', 'ann');
    mockDb = fakeDb({ recipes: { r1: { userId: 'ann', imageUrl: url('soup') }, r2: { userId: 'bob', imageUrl: url('soup') } } });
    await remove('ann', 'r1');
    expect(left()).toEqual(['soup']);
  });

  it('keeps a photo someone else uploaded', async () => {
    upload('soup', 'ann');
    mockDb = fakeDb({ recipes: { mine: { userId: 'mal', imageUrl: url('soup') } } });
    await remove('mal', 'mine');
    expect(left()).toEqual(['soup']);
  });

  it('deletes an older photo with no owner tag when nothing else uses it', async () => {
    upload('old');
    mockDb = fakeDb({ recipes: { r1: { userId: 'ann', imageUrl: url('old') } } });
    await remove('ann', 'r1');
    expect(left()).toEqual([]);
  });

  it('can’t be tricked into deleting someone’s older photo with a reworded link', async () => {
    upload('old');
    mockDb = fakeDb({ recipes: {
      theirs: { userId: 'ann', imageUrl: url('old') },
      mine: { userId: 'mal', imageUrl: url('old').replace('v1700000000', 'v1').replace('.webp', '.png') },
    } });
    await remove('mal', 'mine');
    expect(left()).toEqual(['old']);
  });

  it('still deletes the recipe when Cloudinary is down, and logs it', async () => {
    upload('soup', 'ann');
    mockLookup.mockRejectedValue(new Error('down'));
    mockDb = fakeDb({ recipes: { r1: { userId: 'ann', imageUrl: url('soup') } } });
    expect((await remove('ann', 'r1')).status).toBe(200);
    expect(mockDb.all('recipes')).toEqual({});
    expect(mockReport).toHaveBeenCalledTimes(1);
  });

  it('refuses to delete someone else’s recipe', async () => {
    upload('soup', 'ann');
    mockDb = fakeDb({ recipes: { r1: { userId: 'ann', imageUrl: url('soup') } } });
    expect((await remove('mal', 'r1')).status).toBe(403);
    expect(left()).toEqual(['soup']);
  });
});

describe('deleting an account', () => {
  it('deletes the profile and recipe photos, and leaves other people’s', async () => {
    ['face', 'soup', 'shared'].forEach(n => upload(n, 'ann'));
    upload('old');
    upload('bobs', 'bob');
    mockDb = fakeDb({
      users: { ann: { photoURL: url('face') }, bob: {} },
      recipes: {
        r1: { userId: 'ann', imageUrl: url('soup') },
        r2: { userId: 'ann', imageUrl: url('soup') }, // used twice by the same person
        r3: { userId: 'ann', imageUrl: url('old') },
        r4: { userId: 'ann', imageUrl: url('shared') },
        r5: { userId: 'ann' },
        b1: { userId: 'bob', imageUrl: url('shared') },
        b2: { userId: 'bob', imageUrl: url('bobs') },
      },
    });
    expect((await deleteAccount(request('ann'))).status).toBe(200);
    expect(Object.keys(mockDb.all('recipes'))).toEqual(['b1', 'b2']);
    expect(left()).toEqual(['shared', 'bobs']);
    expect(mockReport).not.toHaveBeenCalled();
  });

  it('handles more than 100 photos', async () => {
    const names = Array.from({ length: 230 }, (_, i) => `p${i}`);
    names.forEach(n => upload(n, 'ann'));
    mockDb = fakeDb({
      users: { ann: {} },
      recipes: Object.fromEntries(names.map(n => [n, { userId: 'ann', imageUrl: url(n) }])),
    });
    await deleteAccount(request('ann'));
    expect(left()).toEqual([]);
    expect(mockLookup.mock.calls.map(c => c[0].length)).toEqual([100, 100, 30]);
  });
});
