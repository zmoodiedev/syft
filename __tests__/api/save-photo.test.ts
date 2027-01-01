/**
 * @jest-environment node
 *
 * Every photo is checked before it's stored, whichever way it comes in.
 */
import sharp from 'sharp';
import { fakeDb } from '../helpers/fakeDb';

process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = 'syft';

let mockDb: ReturnType<typeof fakeDb>;
let mockVerified = true;
const mockUpload = jest.fn();
const mockReport = jest.fn();
const mockSafeFetch = jest.fn();
const mockLimit = jest.fn();

jest.mock('@/lib/firebase-admin', () => ({
  get db() { return mockDb; },
  auth: { verifyIdToken: async (token: string) => ({ uid: token, email_verified: mockVerified }) },
}));
jest.mock('firebase-admin/app', () => ({
  getApp: () => ({ options: { credential: { getAccessToken: async () => ({ access_token: 'google' }) } } }),
  applicationDefault: jest.fn(),
}));
jest.mock('cloudinary', () => ({ v2: { config: jest.fn(), uploader: { upload: (...a: unknown[]) => mockUpload(...a) } } }));
jest.mock('@/lib/error-log', () => ({ reportError: async (...a: unknown[]) => { mockReport(...a); } }));
jest.mock('@/lib/analytics-server', () => ({ logEvent: jest.fn() }));
jest.mock('@/lib/safe-fetch', () => ({ safeFetch: (...a: unknown[]) => mockSafeFetch(...a) }));
jest.mock('@/lib/rate-limit', () => ({ checkRateLimit: (...a: unknown[]) => mockLimit(...a), uploadLimit: 'minute', photoDailyLimit: 'day' }));

import { POST as upload } from '@/app/api/upload-image/route';
import { POST as fromLink } from '@/app/api/photos/from-link/route';
import { POST as createRecipe } from '@/app/api/recipes/create/route';

const OURS = 'https://res.cloudinary.com/syft/image/upload/v1/syft_recipes/new.webp';
const WEB = 'https://example.com/pie.jpg';
const SAFE = { adult: 'VERY_UNLIKELY', violence: 'UNLIKELY', racy: 'POSSIBLE', medical: 'VERY_LIKELY', spoof: 'VERY_LIKELY' };
const google = jest.fn();
const says = (ratings: object) => google.mockImplementation(async () => new Response(JSON.stringify({ responses: [{ safeSearchAnnotation: { ...SAFE, ...ratings } }] })));

const photo = (format: 'jpeg' | 'png' = 'jpeg') =>
  sharp({ create: { width: 1600, height: 800, channels: 3, background: '#c88b4d' } }).toFormat(format).toBuffer();
const send = (bytes: Buffer, type = 'image/jpeg') => {
  const body = new FormData();
  body.append('file', new File([new Uint8Array(bytes)], 'photo', { type }));
  return upload(new Request('http://localhost/', { method: 'POST', headers: { Authorization: 'Bearer ann' }, body }));
};
const post = (route: typeof fromLink, body: object) =>
  route(new Request('http://localhost/', { method: 'POST', headers: { Authorization: 'Bearer ann' }, body: JSON.stringify(body) }));
const sentToGoogle = () => Buffer.from(JSON.parse(google.mock.calls[0][1].body).requests[0].image.content, 'base64');
const stored = () => Buffer.from((mockUpload.mock.calls[0][0] as string).split(',')[1], 'base64');

beforeEach(async () => {
  jest.clearAllMocks();
  mockDb = fakeDb({ users: { ann: { tier: 'Free' } } });
  // The create route counts recipes with select(), which the stand-in doesn't have.
  const collection = mockDb.collection;
  mockDb.collection = ((name: string) => {
    const c = collection(name);
    return { ...c, where: (...w: [string, string, unknown]) => ({ ...c.where(...w), select: () => c.where(...w) }) };
  }) as typeof collection;
  mockVerified = true;
  mockLimit.mockResolvedValue(null);
  mockUpload.mockResolvedValue({ secure_url: OURS });
  global.fetch = google as unknown as typeof fetch;
  says({});
  const web = await photo();
  mockSafeFetch.mockImplementation(async () => ({ response: new Response(new Uint8Array(web)), url: WEB }));
});

describe('uploading a photo', () => {
  it('checks it, stores it and tags who added it', async () => {
    const res = await send(await photo());
    expect(res.status).toBe(200);
    expect((await res.json()).imageUrl).toBe(OURS);
    expect(google).toHaveBeenCalledTimes(1);
    expect(mockUpload.mock.calls[0][1].tags).toEqual(['uid_ann']);
  });

  it.each([{ adult: 'LIKELY' }, { adult: 'VERY_LIKELY' }, { violence: 'VERY_LIKELY' }, { racy: 'VERY_LIKELY' }])('refuses %j and never stores it', async ratings => {
    says(ratings);
    const res = await send(await photo());
    expect(res.status).toBe(422);
    expect((await res.json()).error).toMatch(/okay for everyone/);
    expect(mockUpload).not.toHaveBeenCalled();
    expect(Object.values(mockDb.all('photoBlocks'))).toEqual([expect.objectContaining({ userId: 'ann', why: Object.keys(ratings), from: 'upload' })]);
  });

  it.each([{ adult: 'POSSIBLE' }, { violence: 'LIKELY' }, { racy: 'LIKELY' }])('allows %j, which ordinary food photos can get', async ratings => {
    says(ratings);
    expect((await send(await photo())).status).toBe(200);
  });

  it.each([
    ['is down', () => google.mockRejectedValue(new Error('offline'))],
    ['refuses us', () => google.mockImplementation(async () => new Response(JSON.stringify({ error: { message: 'disabled' } }), { status: 403 }))],
    ['answers with nothing', () => google.mockImplementation(async () => new Response(JSON.stringify({ responses: [{}] })))],
    ['can’t tell', () => says({ adult: 'UNKNOWN' })],
  ])('stores nothing when Google %s', async (_, arrange) => {
    arrange();
    const res = await send(await photo());
    expect(res.status).toBe(503);
    expect(mockUpload).not.toHaveBeenCalled();
    expect(mockReport).toHaveBeenCalled();
  });

  it('tries again after a hiccup', async () => {
    google.mockRejectedValueOnce(new Error('offline'));
    expect((await send(await photo())).status).toBe(200);
    expect(google).toHaveBeenCalledTimes(2);
    expect(mockUpload).toHaveBeenCalledTimes(1);
  });

  it('stores exactly what Google saw, and only the first frame of an animation', async () => {
    const frame = (v: number) => Buffer.alloc(64 * 64 * 3, v);
    const animated = await sharp(Buffer.concat([frame(200), frame(10)]), { raw: { width: 64, height: 128, channels: 3, pageHeight: 64 } })
      .gif({ delay: [100, 100] }).toBuffer();
    expect((await sharp(animated, { animated: true }).metadata()).pages).toBe(2);

    expect((await send(animated, 'image/gif')).status).toBe(200);
    expect(stored().equals(sentToGoogle())).toBe(true);
    const kept = await sharp(stored(), { animated: true }).metadata();
    expect([kept.format, kept.pages ?? 1, kept.hasAlpha]).toEqual(['webp', 1, false]);
  });

  it('shrinks big photos and refuses things that aren’t photos', async () => {
    await send(await photo('png'));
    expect((await sharp(stored()).metadata()).width).toBe(1200);
    for (const bytes of ['<html>', '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>']) {
      expect((await send(Buffer.from(bytes))).status).toBe(400);
    }
  });

  it('needs a confirmed email, and stops at the daily limit', async () => {
    mockVerified = false;
    expect((await send(await photo())).status).toBe(403);
    mockVerified = true;
    mockLimit.mockImplementation(async limiter => (limiter === 'day' ? new Response(null, { status: 429 }) : null));
    expect((await send(await photo())).status).toBe(429);
    expect(google).not.toHaveBeenCalled();
  });
});

describe('photos from other websites', () => {
  it('copies a linked photo, and leaves one of ours alone', async () => {
    expect((await (await post(fromLink, { url: WEB })).json()).imageUrl).toBe(OURS);
    jest.clearAllMocks();
    expect((await (await post(fromLink, { url: OURS })).json()).imageUrl).toBe(OURS);
    expect(google).not.toHaveBeenCalled();
  });

  it('isn’t fooled by addresses that only look like ours', async () => {
    for (const url of [
      'https://res.cloudinary.com/someone-else/image/upload/v1/syft_recipes/a.webp',
      'https://res.cloudinary.com/syft/image/fetch/https://example.com/syft_recipes/a.webp',
      'https://res.cloudinary.com/syft/image/upload/l_fetch:aHR0cHM6Ly9leGFtcGxl/v1/syft_recipes/a.webp',
    ]) await post(fromLink, { url });
    expect(google).toHaveBeenCalledTimes(3);
  });

  it('saves an imported recipe with our copy of its photo', async () => {
    const res = await post(createRecipe, { name: 'Pie', imageUrl: WEB });
    const { id, photoNote } = await res.json();
    expect(mockDb.all('recipes')[id]).toMatchObject({ name: 'Pie', imageUrl: OURS });
    expect(photoNote).toBeUndefined();
  });

  it.each([
    ['refused', () => says({ adult: 'VERY_LIKELY' }), /okay for everyone/],
    ['unreachable', () => mockSafeFetch.mockRejectedValue(new Error('no')), /couldn't open/],
  ])('saves the recipe without a photo that’s %s, and says so', async (_, arrange, note) => {
    arrange();
    const { id, photoNote } = await (await post(createRecipe, { name: 'Pie', imageUrl: WEB })).json();
    expect(mockDb.all('recipes')[id].imageUrl).toBeNull();
    expect(photoNote).toMatch(note);
  });
});
