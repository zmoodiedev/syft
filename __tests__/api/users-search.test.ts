/**
 * @jest-environment node
 *
 * Friend search is limited per person, because each one reads every profile.
 */
import { NextResponse } from 'next/server';
import { fakeDb } from '../helpers/fakeDb';

const mockDb = fakeDb({ users: { me: { displayName: 'Ann' }, bob: { displayName: 'Bob', email: 'bob@example.com' }, fake: { displayName: 'Bobby', email: 'victim@example.com' } } });
const mockCollection = jest.fn((name: string) => mockDb.collection(name));
const mockCheck = jest.fn();
let mockConfirmed = true;

jest.mock('@/lib/firebase-admin', () => ({
  db: { collection: (name: string) => mockCollection(name) },
  auth: {
    verifyIdToken: async () => ({ uid: 'me', email_verified: mockConfirmed }),
    getUsers: async (ids: { uid: string }[]) => ({ users: ids.map(({ uid }) => ({ uid, emailVerified: uid !== 'fake' })) }),
  },
}));
jest.mock('@/lib/rate-limit', () => ({
  searchLimit: 'minute',
  searchDailyLimit: 'day',
  checkRateLimit: (...a: unknown[]) => mockCheck(...a),
}));
jest.mock('@/lib/error-log', () => ({ reportError: jest.fn() }));

import { GET } from '@/app/api/users/search/route';

const search = (q: string) =>
  GET(new Request(`http://localhost/api/users/search?q=${q}`, { headers: { Authorization: 'Bearer t' } }));

beforeEach(() => { mockConfirmed = true; jest.clearAllMocks(); mockCheck.mockResolvedValue(null); });

it('finds people, without their email', async () => {
  expect(await (await search('bob')).json()).toEqual([{ id: 'bob', displayName: 'Bob', photoURL: null }]);
});

it('leaves out people who never confirmed the email they signed up with', async () => {
  expect(await (await search('victim@example.com')).json()).toEqual([]);
});

it('is closed to you until you confirm yours', async () => {
  mockConfirmed = false;
  expect((await search('bob')).status).toBe(403);
});

it.each(['minute', 'day'])('reads no profiles past the %s limit', async limit => {
  mockCheck.mockImplementation(async which => (which === limit ? NextResponse.json({ error: 'Slow down' }, { status: 429 }) : null));
  expect((await search('bob')).status).toBe(429);
  expect(mockCollection).not.toHaveBeenCalled();
});

it('counts per person and pauses if the limiter is down', async () => {
  await search('bob');
  for (const [, who, message, whenDown] of mockCheck.mock.calls) {
    expect(who).toBe('me');
    expect(message).toBeTruthy();
    expect(whenDown).toBeTruthy();
  }
  expect(mockCheck).toHaveBeenCalledTimes(2);
});

it('doesn’t count an empty search', async () => {
  expect(await (await search('')).json()).toEqual([]);
  expect(mockCheck).not.toHaveBeenCalled();
});
