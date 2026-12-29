/**
 * Security checks an admin has hidden on /admin. Kept in Firestore (adminSettings/hiddenChecks,
 * server-only) so the choice follows them between devices.
 */
export const HIDDEN_CHECKS_DOC = 'adminSettings/hiddenChecks';

/** Check id → what it had found when it was hidden. */
export type HiddenChecks = Record<string, { items: string[] }>;

/**
 * Only warnings can be hidden, never failures. A check that lists what it found
 * (account ids, say) comes back as soon as it finds something that wasn't there before.
 */
export function isHidden(check: { id: string; status: string; items?: string[] }, hidden: HiddenChecks): boolean {
  if (check.status !== 'warn' || !Object.hasOwn(hidden, check.id)) return false;
  const seen = new Set(hidden[check.id]?.items ?? []);
  return (check.items ?? []).every(item => seen.has(item));
}
