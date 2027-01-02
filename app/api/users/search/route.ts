import { NextResponse } from 'next/server';
import { blockedEitherWay } from '@/lib/blocks';
import { auth, db } from '@/lib/firebase-admin';
import { checkRateLimit, searchDailyLimit, searchLimit } from '@/lib/rate-limit';
import { reportError } from '@/lib/error-log';
import { confirmedUser } from '@/lib/signed-in';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const requestingUserId = await confirmedUser(request);
    if (typeof requestingUserId !== 'string') return requestingUserId;

    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q')?.toLowerCase().trim() || '';
    if (!q) return NextResponse.json([]);

    const down = 'Search isn’t working right now. Try again in a few minutes.';
    const limited = await checkRateLimit(searchLimit, requestingUserId, 'That’s a lot of searches. Wait a minute and try again.', down)
      ?? await checkRateLimit(searchDailyLimit, requestingUserId, 'You’ve hit today’s search limit. Try again tomorrow.', down);
    if (limited) return limited;

    const [snapshot, blocked] = await Promise.all([db.collection('users').get(), blockedEitherWay(requestingUserId)]);

    interface UserDoc {
      id: string;
      displayName?: string;
      email?: string;
      photoURL?: string;
      profileVisibility?: string;
    }

    const matches = (snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as UserDoc[])
      .filter(user => {
        // Exclude the searching user
        if (user.id === requestingUserId || blocked.has(user.id)) return false;
        // Exclude private profiles
        if (user.profileVisibility === 'private') return false;
        // Names match on any part. Emails only match in full, so searching can't be used
        // to list addresses ("gmail") or guess them a letter at a time. Results never include email.
        const nameMatch = user.displayName?.toLowerCase().includes(q) ?? false;
        const emailMatch = q.includes('@') && user.email?.toLowerCase() === q;
        return nameMatch || emailMatch;
      })
      .slice(0, 100); // the most getUsers takes

    // Leave out anyone who hasn't confirmed their email, or they could be posing as its owner.
    const { users } = matches.length ? await auth.getUsers(matches.map(({ id }) => ({ uid: id }))) : { users: [] };
    const confirmed = new Set(users.filter(u => u.emailVerified && !u.disabled).map(u => u.uid));

    const results = matches
      .filter(user => confirmed.has(user.id))
      .slice(0, 20)
      .map(user => ({
        id: user.id,
        displayName: user.displayName ?? null,
        photoURL: user.photoURL ?? null,
      }));

    return NextResponse.json(results);
  } catch (error) {
    await reportError('api/users/search', error);
    return NextResponse.json({ error: 'Failed to search users' }, { status: 500 });
  }
}
