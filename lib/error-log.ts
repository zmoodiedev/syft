import { db } from '@/lib/firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';

export type ErrorLevel = 'error' | 'warn';

export interface ErrorLogInput {
  /** Where it happened, like 'api/stripe/webhook' or 'client'. */
  source: string;
  level?: ErrorLevel;
  message: string;
  stack?: string;
  /** Page or API path, without the query string. */
  path?: string;
  method?: string;
  digest?: string;
  userId?: string;
  /** Small extra details. Never emails, tokens or full URLs with queries. */
  context?: Record<string, string | number | boolean | null>;
}

// Logs older than this are removed by a Firestore TTL policy on `expireAt`, if one is set up.
const KEEP_DAYS = 30;

const cut = (s: string | undefined, max: number) => (s ? s.slice(0, max) : undefined);

/** The message of anything thrown. */
export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  try { return JSON.stringify(err); } catch { return 'Unknown error'; }
}

/**
 * Saves an error to the `errorLogs` collection for the admin dashboard.
 * Never throws: a broken log must not break the request that failed.
 */
export async function logError(input: ErrorLogInput): Promise<void> {
  try {
    const context = input.context
      ? Object.fromEntries(Object.entries(input.context).slice(0, 10).map(([k, v]) =>
          [k.slice(0, 40), typeof v === 'string' ? v.slice(0, 200) : v]))
      : undefined;
    const doc: Record<string, unknown> = {
      source: input.source.slice(0, 80),
      level: input.level ?? 'error',
      message: cut(input.message, 500) || 'Unknown error',
      createdAt: FieldValue.serverTimestamp(),
      expireAt: Timestamp.fromMillis(Date.now() + KEEP_DAYS * 86_400_000),
    };
    if (input.stack) doc.stack = cut(input.stack, 3000);
    if (input.path) doc.path = cut(input.path.split('?')[0], 200);
    if (input.method) doc.method = cut(input.method, 10);
    if (input.digest) doc.digest = cut(input.digest, 100);
    if (input.userId) doc.userId = cut(input.userId, 128);
    if (context) doc.context = context;
    await db.collection('errorLogs').add(doc);
  } catch (err) {
    console.error('[error-log] Could not save error log:', err);
  }
}

/** console.error plus logError, for a route's catch block. */
export async function reportError(
  source: string,
  err: unknown,
  extra: Omit<ErrorLogInput, 'source' | 'message' | 'stack'> = {},
): Promise<void> {
  console.error(`[${source}]`, err);
  await logError({
    source,
    message: errorMessage(err),
    stack: err instanceof Error ? err.stack : undefined,
    ...extra,
  });
}
