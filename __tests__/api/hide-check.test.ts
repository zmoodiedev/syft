/** @jest-environment node */
import { NextResponse } from 'next/server';

const mockSet = jest.fn();
const mockRequireAdmin = jest.fn();
jest.mock('@/lib/firebase-admin', () => ({ db: { doc: () => ({ set: mockSet }) } }));
jest.mock('@/lib/admin-auth', () => ({ requireAdmin: () => mockRequireAdmin() }));
jest.mock('@/lib/error-log', () => ({ reportError: jest.fn() }));
jest.mock('firebase-admin/firestore', () => ({ FieldValue: { serverTimestamp: () => 'now', delete: () => 'DELETE' } }));

import { POST } from '@/app/api/admin/hide-check/route';

const post = (body: unknown) => POST(new Request('http://localhost/api/admin/hide-check', { method: 'POST', body: JSON.stringify(body) }));

describe('POST /api/admin/hide-check', () => {
  beforeEach(() => { jest.clearAllMocks(); mockRequireAdmin.mockResolvedValue({ uid: 'admin' }); });

  it('refuses anyone who is not an admin', async () => {
    mockRequireAdmin.mockResolvedValue(NextResponse.json({}, { status: 404 }));
    expect((await post({ id: 'unverified', hidden: true })).status).toBe(404);
    expect(mockSet).not.toHaveBeenCalled();
  });
  it('saves what the check had found', async () => {
    expect((await post({ id: 'unpaid-pro', hidden: true, items: ['a'] })).status).toBe(200);
    expect(mockSet).toHaveBeenCalledWith({ 'unpaid-pro': { items: ['a'], by: 'admin', at: 'now' } }, { mergeFields: ['unpaid-pro'] });
  });
  it('shows it again', async () => {
    expect((await post({ id: 'unpaid-pro', hidden: false })).status).toBe(200);
    expect(mockSet).toHaveBeenCalledWith({ 'unpaid-pro': 'DELETE' }, { merge: true });
  });
  it.each([null, { id: '__proto__', hidden: true }, { id: 'a.b', hidden: true }, { id: 'unverified' }, { id: 'unverified', hidden: true, items: [1] }])('rejects %j', async body => {
    expect((await post(body)).status).toBe(400);
    expect(mockSet).not.toHaveBeenCalled();
  });
});
