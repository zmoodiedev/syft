import { auth } from '@/lib/firebase';
import type { ReportKind, ReportReason } from '@/app/lib/reports';
import { forgetPublicProfile } from '@/app/lib/user';

/** Calls one of our routes, signed in if they are. Throws what the server said went wrong. */
async function call(path: string, method: string, body?: object) {
  const token = await auth.currentUser?.getIdToken();
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const answer = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(answer.error || 'That didn’t work. Try again.');
  return answer;
}

export const sendReport = (report: { kind: ReportKind; id: string; reason: ReportReason; details: string }) =>
  call('/api/reports', 'POST', report);

export async function blockPerson(userId: string) {
  await call('/api/blocks', 'POST', { userId });
  forgetPublicProfile(userId);
}

export async function unblockPerson(userId: string) {
  await call('/api/blocks', 'DELETE', { userId });
  forgetPublicProfile(userId);
}

export const blockedPeople = async (): Promise<{ id: string; name: string | null }[]> =>
  (await call('/api/blocks', 'GET')).people;
