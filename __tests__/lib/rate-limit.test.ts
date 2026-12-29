/**
 * @jest-environment node
 *
 * What happens to requests when Upstash is unreachable.
 */
const mockLimit = jest.fn();
const mockSet = jest.fn();
const mockReportError = jest.fn();

jest.mock('@upstash/redis', () => ({ Redis: class { set = mockSet; } }));
jest.mock('@upstash/ratelimit', () => ({
  Ratelimit: class {
    static slidingWindow() { return {}; }
    limit = mockLimit;
  },
}));
jest.mock('@/lib/error-log', () => ({ reportError: (...args: unknown[]) => mockReportError(...args) }));

const ok = { success: true, limit: 3, remaining: 2, reset: Date.now() + 1000 };

async function load() {
  jest.resetModules();
  process.env.UPSTASH_REDIS_REST_URL = 'https://example.upstash.io';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'token';
  return import('@/lib/rate-limit');
}

describe('checkRateLimit', () => {
  beforeEach(() => jest.clearAllMocks());

  it('allows a request under the limit', async () => {
    const { checkRateLimit, contactLimit } = await load();
    mockLimit.mockResolvedValue(ok);
    expect(await checkRateLimit(contactLimit, 'ip')).toBeNull();
  });

  it('returns 429 over the limit', async () => {
    const { checkRateLimit, contactLimit } = await load();
    mockLimit.mockResolvedValue({ ...ok, success: false, remaining: 0 });
    expect((await checkRateLimit(contactLimit, 'ip'))?.status).toBe(429);
  });

  it('lets requests through when Upstash is down, and logs it once', async () => {
    const { checkRateLimit, contactLimit } = await load();
    mockLimit.mockRejectedValue(new TypeError('fetch failed'));
    expect(await checkRateLimit(contactLimit, 'ip')).toBeNull();
    expect(await checkRateLimit(contactLimit, 'ip')).toBeNull();
    expect(mockReportError).toHaveBeenCalledTimes(1);
  });

  it('refuses paid features when Upstash is down', async () => {
    const { checkRateLimit, scraperLimit } = await load();
    mockLimit.mockRejectedValue(new TypeError('fetch failed'));
    const res = await checkRateLimit(scraperLimit, 'user', undefined, 'Imports are down');
    expect(res?.status).toBe(503);
    expect(await res?.json()).toEqual({ error: 'Imports are down' });
  });

  it('treats a timeout as down, not as allowed', async () => {
    const { checkRateLimit, scraperLimit } = await load();
    mockLimit.mockResolvedValue({ ...ok, reason: 'timeout' });
    expect((await checkRateLimit(scraperLimit, 'user', undefined, 'Imports are down'))?.status).toBe(503);
  });
});

describe('keepAlive', () => {
  it('writes to the database', async () => {
    const { keepAlive } = await load();
    expect(await keepAlive()).toBe(true);
    expect(mockSet).toHaveBeenCalledTimes(1);
  });
});
