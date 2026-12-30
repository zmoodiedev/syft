/**
 * @jest-environment node
 *
 * Tests for POST /api/stripe/webhook
 *
 * Covers signature verification, recipe lock/unlock, and all Stripe event
 * handlers. Held-back friend requests are in held-friend-requests.test.ts.
 */

// ─── Module mocks ─────────────────────────────────────────────────────────────

jest.mock('@/lib/firebase-admin', () => ({
  db: {
    collection: jest.fn(),
    batch: jest.fn(),
  },
}));

jest.mock('@/lib/stripe', () => ({
  stripe: {
    webhooks: { constructEvent: jest.fn() },
    subscriptions: { retrieve: jest.fn() },
  },
}));

// ─── Imports ──────────────────────────────────────────────────────────────────

import { POST } from '@/app/api/stripe/webhook/route';
import { db } from '@/lib/firebase-admin';
import { stripe } from '@/lib/stripe';

const mockCollection = db.collection as jest.Mock;
const mockBatch     = db.batch     as jest.Mock;
const mockConstructEvent = stripe.webhooks.constructEvent as jest.Mock;
const mockRetrieve       = stripe.subscriptions.retrieve  as jest.Mock;

// ─── Fixture factories ────────────────────────────────────────────────────────

function makeWebhookRequest(signature = 'valid-sig') {
  return new Request('http://localhost/api/stripe/webhook', {
    method: 'POST',
    headers: { 'stripe-signature': signature },
    body: '{}',
  });
}

function fakeSubscription(userId: string, status = 'active', interval = 'month') {
  return {
    id: 'sub_123',
    status,
    metadata: { userId },
    items: {
      data: [{ plan: { interval }, current_period_end: 9999999999 }],
    },
  };
}

/** Build recipe doc stubs for lock/unlock helpers. */
function makeRecipeDocs(count: number) {
  return Array.from({ length: count }, (_, i) => ({ ref: { id: `r${i}` } }));
}

// ─── Collection mock helpers ───────────────────────────────────────────────────
//
// Each setup function queues exactly the right number of mockReturnValueOnce
// calls so tests don't bleed into each other.
//
// Call order for checkout.session.completed / subscription.updated (upgrade):
//   1  users.doc().update()                       — set tier to Pro
//   2  recipes.where().where().get()              — unlockAllRecipes
//   3  friendRequests.where().where().get()       — releaseHeldFriendRequests
//
// Call order for subscription.deleted:
//   1  users.doc().update()                       — set tier to Free
//   2  recipes.where().orderBy().get()            — lockOverflowRecipes
//   (no friend-request work on downgrade)
//
// Call order for subscription.updated (get prev tier first):
//   1  users.doc().get()                          — read prevTier
//   2  users.doc().update()                       — update tier
//   3  recipes.where().where().get()              — unlockAllRecipes (if upgrading)
//   4  friendRequests.where().where().get()       — releaseHeldFriendRequests (if upgrading)
// ─────────────────────────────────────────────────────────────────────────────

/** Queue an empty gated-request query (most tests just need this no-op). */
function queueEmptyGatedRequests() {
  mockCollection.mockReturnValueOnce({
    where: jest.fn().mockReturnValue({
      where: jest.fn().mockReturnValue({
        get: jest.fn().mockResolvedValue({ empty: true, docs: [] }),
      }),
    }),
  });
}

// ─────────────────────────────────────────────────────────────────────────────

function setupDbForCheckoutCompleted({
  lockedDocs  = [] as { ref: { id: string } }[],
} = {}) {
  const mockUpdate      = jest.fn().mockResolvedValue(undefined);
  const mockRecipesGet  = jest.fn().mockResolvedValue({
    empty: lockedDocs.length === 0,
    docs:  lockedDocs,
  });
  const mockBatchUpdate = jest.fn();
  const mockBatchSet    = jest.fn();
  const mockBatchDelete = jest.fn();
  const mockBatchCommit = jest.fn().mockResolvedValue(undefined);

  // Call 1 — users.doc().update()
  mockCollection.mockReturnValueOnce({
    doc: jest.fn().mockReturnValue({ update: mockUpdate }),
  });
  // Call 2 — unlockAllRecipes: recipes query
  mockCollection.mockReturnValueOnce({
    where: jest.fn().mockReturnValue({
      where: jest.fn().mockReturnValue({ get: mockRecipesGet }),
    }),
  });
  // Call 3 — releaseHeldFriendRequests: friendRequests query
  queueEmptyGatedRequests();

  mockBatch.mockReturnValue({
    update: mockBatchUpdate,
    set:    mockBatchSet,
    delete: mockBatchDelete,
    commit: mockBatchCommit,
  });

  return { mockUpdate, mockBatchUpdate, mockBatchSet, mockBatchDelete, mockBatchCommit };
}

function setupDbForSubscriptionDeleted({
  recipeDocs = [] as { ref: { id: string } }[],
} = {}) {
  const mockUpdate      = jest.fn().mockResolvedValue(undefined);
  const mockRecipesGet  = jest.fn().mockResolvedValue({ size: recipeDocs.length, docs: recipeDocs });
  const mockBatchUpdate = jest.fn();
  const mockBatchCommit = jest.fn().mockResolvedValue(undefined);

  mockCollection
    .mockReturnValueOnce({ doc: jest.fn().mockReturnValue({ update: mockUpdate }) })
    .mockReturnValueOnce({
      where: jest.fn().mockReturnValue({
        orderBy: jest.fn().mockReturnValue({ get: mockRecipesGet }),
      }),
    });

  mockBatch.mockReturnValue({ update: mockBatchUpdate, commit: mockBatchCommit });

  return { mockUpdate, mockBatchUpdate, mockBatchCommit };
}

function setupDbForSubscriptionUpdated({
  prevTier    = 'Free',
  lockedDocs  = [] as { ref: { id: string } }[],
} = {}) {
  const mockUpdate      = jest.fn().mockResolvedValue(undefined);
  const mockUserGet     = jest.fn().mockResolvedValue({ data: () => ({ tier: prevTier }) });
  const mockRecipesGet  = jest.fn().mockResolvedValue({
    empty: lockedDocs.length === 0,
    docs:  lockedDocs,
  });
  const mockBatchUpdate = jest.fn();
  const mockBatchSet    = jest.fn();
  const mockBatchDelete = jest.fn();
  const mockBatchCommit = jest.fn().mockResolvedValue(undefined);

  // Call 1 — read prevTier
  mockCollection.mockReturnValueOnce({ doc: jest.fn().mockReturnValue({ get: mockUserGet }) });
  // Call 2 — update user doc
  mockCollection.mockReturnValueOnce({ doc: jest.fn().mockReturnValue({ update: mockUpdate }) });

  if (prevTier !== 'Pro' && /* subscription becomes active */ true) {
    // Call 3 — unlockAllRecipes
    mockCollection.mockReturnValueOnce({
      where: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({ get: mockRecipesGet }),
      }),
    });
    // Call 4 — releaseHeldFriendRequests
    queueEmptyGatedRequests();
  }

  mockBatch.mockReturnValue({
    update: mockBatchUpdate,
    set:    mockBatchSet,
    delete: mockBatchDelete,
    commit: mockBatchCommit,
  });

  return { mockUpdate, mockBatchUpdate, mockBatchSet, mockBatchDelete, mockBatchCommit };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.resetAllMocks();
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
});

// ── Signature verification ────────────────────────────────────────────────────

describe('signature verification', () => {
  it('returns 400 when stripe-signature header is missing', async () => {
    const req = new Request('http://localhost/api/stripe/webhook', {
      method: 'POST',
      body: '{}',
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns 400 when the signature is invalid', async () => {
    mockConstructEvent.mockImplementationOnce(() => { throw new Error('Bad sig'); });
    const res = await POST(makeWebhookRequest());
    expect(res.status).toBe(400);
  });
});

// ── checkout.session.completed ────────────────────────────────────────────────

describe('checkout.session.completed', () => {
  beforeEach(() => {
    mockRetrieve.mockResolvedValue(fakeSubscription('user-abc'));
  });

  const completedEvent = (userId = 'user-abc') => ({
    type: 'checkout.session.completed',
    data: {
      object: {
        mode: 'subscription',
        metadata: { userId },
        customer: 'cus_1',
        subscription: 'sub_1',
      },
    },
  });

  it('sets tier to Pro and clears subscriptionLapsedAt', async () => {
    mockConstructEvent.mockReturnValueOnce(completedEvent());
    const { mockUpdate } = setupDbForCheckoutCompleted();
    const res = await POST(makeWebhookRequest());
    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
      tier: 'Pro',
      subscriptionLapsedAt: expect.anything(), // FieldValue.delete() sentinel
    }));
  });

  it('unlocks locked recipes', async () => {
    mockConstructEvent.mockReturnValueOnce(completedEvent());
    const { mockBatchCommit } = setupDbForCheckoutCompleted({ lockedDocs: makeRecipeDocs(3) });
    const res = await POST(makeWebhookRequest());
    expect(res.status).toBe(200);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it('skips recipe batch when there are no locked recipes', async () => {
    mockConstructEvent.mockReturnValueOnce(completedEvent());
    const { mockBatchCommit } = setupDbForCheckoutCompleted();
    const res = await POST(makeWebhookRequest());
    expect(res.status).toBe(200);
    // batch.commit() should not be called when nothing to unlock and no gated requests
    expect(mockBatchCommit).not.toHaveBeenCalled();
  });

  it('ignores non-subscription checkout sessions', async () => {
    mockConstructEvent.mockReturnValueOnce({
      type: 'checkout.session.completed',
      data: { object: { mode: 'payment' } },
    });
    const res = await POST(makeWebhookRequest());
    expect(res.status).toBe(200);
    expect(mockCollection).not.toHaveBeenCalled();
  });

  it('does nothing with gated requests when there are none', async () => {
    mockConstructEvent.mockReturnValueOnce(completedEvent());
    const { mockBatchSet, mockBatchDelete } = setupDbForCheckoutCompleted();

    const res = await POST(makeWebhookRequest());
    expect(res.status).toBe(200);
    expect(mockBatchSet).not.toHaveBeenCalled();
    expect(mockBatchDelete).not.toHaveBeenCalled();
  });
});

// ── customer.subscription.deleted ────────────────────────────────────────────

describe('customer.subscription.deleted', () => {
  it('sets tier to Free and writes subscriptionLapsedAt', async () => {
    mockConstructEvent.mockReturnValueOnce({
      type: 'customer.subscription.deleted',
      data: { object: fakeSubscription('user-abc', 'canceled') },
    });
    const { mockUpdate } = setupDbForSubscriptionDeleted({ recipeDocs: makeRecipeDocs(10) });

    const res = await POST(makeWebhookRequest());
    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
      tier: 'Free',
      subscriptionLapsedAt: expect.any(Date),
    }));
  });

  it('locks exactly the overflow recipes (17 total → 2 locked)', async () => {
    mockConstructEvent.mockReturnValueOnce({
      type: 'customer.subscription.deleted',
      data: { object: fakeSubscription('user-abc', 'canceled') },
    });
    const { mockBatchUpdate, mockBatchCommit } = setupDbForSubscriptionDeleted({
      recipeDocs: makeRecipeDocs(17),
    });

    await POST(makeWebhookRequest());
    expect(mockBatchUpdate).toHaveBeenCalledTimes(2); // 17 - 15 = 2 overflow
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it('does not lock anything when user has exactly 15 recipes', async () => {
    mockConstructEvent.mockReturnValueOnce({
      type: 'customer.subscription.deleted',
      data: { object: fakeSubscription('user-abc', 'canceled') },
    });
    const { mockBatchUpdate } = setupDbForSubscriptionDeleted({ recipeDocs: makeRecipeDocs(15) });

    await POST(makeWebhookRequest());
    expect(mockBatchUpdate).not.toHaveBeenCalled();
  });

  it('does not lock anything when user has fewer than 15 recipes', async () => {
    mockConstructEvent.mockReturnValueOnce({
      type: 'customer.subscription.deleted',
      data: { object: fakeSubscription('user-abc', 'canceled') },
    });
    const { mockBatchUpdate } = setupDbForSubscriptionDeleted({ recipeDocs: makeRecipeDocs(8) });

    await POST(makeWebhookRequest());
    expect(mockBatchUpdate).not.toHaveBeenCalled();
  });
});

// ── customer.subscription.updated ────────────────────────────────────────────

describe('customer.subscription.updated', () => {
  const updatedEvent = (userId = 'user-abc', status = 'active') => ({
    type: 'customer.subscription.updated',
    data: { object: fakeSubscription(userId, status) },
  });

  it('sets tier to Pro when subscription is active', async () => {
    mockConstructEvent.mockReturnValueOnce(updatedEvent());
    const { mockUpdate } = setupDbForSubscriptionUpdated({ prevTier: 'Free' });

    const res = await POST(makeWebhookRequest());
    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ tier: 'Pro' }));
  });

  it('unlocks recipes when transitioning from Free to Pro', async () => {
    mockConstructEvent.mockReturnValueOnce(updatedEvent());
    const { mockBatchCommit } = setupDbForSubscriptionUpdated({
      prevTier:   'Free',
      lockedDocs: makeRecipeDocs(2),
    });

    await POST(makeWebhookRequest());
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it('does not call unlock when subscription was already Pro', async () => {
    mockConstructEvent.mockReturnValueOnce(updatedEvent('user-abc', 'active'));
    const { mockBatchUpdate } = setupDbForSubscriptionUpdated({ prevTier: 'Pro' });

    await POST(makeWebhookRequest());
    expect(mockBatchUpdate).not.toHaveBeenCalled();
  });

  it('keeps tier as Pro when subscription is past_due (grace period)', async () => {
    mockConstructEvent.mockReturnValueOnce(updatedEvent('user-abc', 'past_due'));
    const { mockUpdate } = setupDbForSubscriptionUpdated({ prevTier: 'Pro' });

    const res = await POST(makeWebhookRequest());
    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
      tier: 'Pro',
      subscriptionStatus: 'past_due',
    }));
  });

  it('does not unlock recipes or touch friend requests when going past_due', async () => {
    mockConstructEvent.mockReturnValueOnce(updatedEvent('user-abc', 'past_due'));
    const { mockBatchUpdate, mockBatchSet } = setupDbForSubscriptionUpdated({ prevTier: 'Pro' });

    await POST(makeWebhookRequest());
    expect(mockBatchUpdate).not.toHaveBeenCalled();
    expect(mockBatchSet).not.toHaveBeenCalled();
  });

  it('does not touch friend requests when already Pro (no tier transition)', async () => {
    mockConstructEvent.mockReturnValueOnce(updatedEvent('user-abc', 'active'));
    const { mockBatchSet } = setupDbForSubscriptionUpdated({ prevTier: 'Pro' });

    await POST(makeWebhookRequest());
    expect(mockBatchSet).not.toHaveBeenCalled();
  });
});

// ── invoice.payment_failed ────────────────────────────────────────────────────

describe('invoice.payment_failed', () => {
  it('returns 200 and makes no Firestore writes', async () => {
    mockConstructEvent.mockReturnValueOnce({
      type: 'invoice.payment_failed',
      data: { object: { customer: 'cus_abc' } },
    });

    const res = await POST(makeWebhookRequest());
    expect(res.status).toBe(200);
    expect(mockCollection).not.toHaveBeenCalled();
  });
});
