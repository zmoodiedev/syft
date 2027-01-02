import { NextResponse } from 'next/server';
import { auth, db } from '@/lib/firebase-admin';
import { stripe } from '@/lib/stripe';
import { logEvent } from '@/lib/analytics-server';
import { removeAllDevices } from '@/lib/app-push';
import { reportError } from '@/lib/error-log';
import { deletePhotos } from '@/lib/photos';
import { deleteSharesForRecipes, deleteSharesForUser } from '@/lib/sharedRecipe';

export const runtime = 'nodejs';

export async function DELETE(request: Request) {
  try {
    const token = request.headers.get('Authorization')?.split('Bearer ')[1];
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Also refuses a suspended account, whose token can outlive the suspension by an hour.
    const decoded = await auth.verifyIdToken(token, true);
    const userId = decoded.uid;

    const userDoc = await db.collection('users').doc(userId).get();
    const userData = userDoc.data();

    // Delete Firestore user document first so the profile is immediately inaccessible
    await db.collection('users').doc(userId).delete();

    // Delete Firebase Auth user so they can't log back in
    await auth.deleteUser(userId);

    // Remaining steps are best-effort cleanup — errors are logged but don't fail the request
    const photos: unknown[] = [userData?.photoURL];
    try {
      // Cancel any Stripe subscription, including trials and ones with a late payment
      if (userData?.stripeCustomerId) {
        const subscriptions = await stripe.subscriptions.list({
          customer: userData.stripeCustomerId,
          status: 'all',
          limit: 100,
        });
        await Promise.all(subscriptions.data
          .filter(sub => sub.status !== 'canceled' && sub.status !== 'incomplete_expired')
          .map(sub => stripe.subscriptions.cancel(sub.id)));
      }
    } catch (err) {
      console.error('Error cancelling subscription during account deletion:', err);
    }

    try {
      // Delete all recipes. Their photos go at the end, once nothing here uses them.
      const recipesSnap = await db.collection('recipes').where('userId', '==', userId).get();
      const recipeBatch = db.batch();
      for (const d of recipesSnap.docs) recipeBatch.delete(d.ref);
      if (!recipesSnap.empty) await recipeBatch.commit();
      photos.push(...recipesSnap.docs.map(d => d.data().imageUrl));
      if (!recipesSnap.empty) {
        try {
          await deleteSharesForRecipes(recipesSnap.docs.map(d => d.id));
        } catch (err) {
          console.error('Error deleting shares of recipes during account deletion:', err);
        }
      }
    } catch (err) {
      console.error('Error deleting recipes during account deletion:', err);
    }

    try {
      // Delete every share they sent or received (shares store senderId/receiverId, not userId).
      // Shares of their recipes sent by others were removed with the recipes above.
      await deleteSharesForUser(userId);
    } catch (err) {
      console.error('Error deleting shared recipes during account deletion:', err);
    }

    try {
      // Delete friendships
      const friendshipsSnap = await db.collection('friendships')
        .where('userIds', 'array-contains', userId)
        .get();
      if (!friendshipsSnap.empty) {
        const friendBatch = db.batch();
        for (const d of friendshipsSnap.docs) friendBatch.delete(d.ref);
        await friendBatch.commit();
      }

      // Delete friend requests (sent and received)
      const [sentSnap, recvSnap] = await Promise.all([
        db.collection('friendRequests').where('senderId', '==', userId).get(),
        db.collection('friendRequests').where('receiverId', '==', userId).get(),
      ]);
      const allReqs = [...sentSnap.docs, ...recvSnap.docs];
      if (allReqs.length > 0) {
        const reqBatch = db.batch();
        for (const d of allReqs) reqBatch.delete(d.ref);
        await reqBatch.commit();
      }
    } catch (err) {
      console.error('Error deleting friendships/requests during account deletion:', err);
    }

    try {
      // Delete their notifications, and the ones other people got about them (they hold a name and photo)
      const [theirs, aboutThem] = await Promise.all([
        db.collection('notifications').where('userId', '==', userId).get(),
        db.collection('notifications').where('fromUserId', '==', userId).get(),
      ]);
      const notifBatch = db.batch();
      for (const d of [...theirs.docs, ...aboutThem.docs]) notifBatch.delete(d.ref);
      // The old follow list, from before following was retired.
      notifBatch.delete(db.collection('userFollowing').doc(userId));
      await notifBatch.commit();
    } catch (err) {
      console.error('Error deleting notifications during account deletion:', err);
    }

    try {
      // Delete blocks they made, and blocks of them
      const blocks = await Promise.all(['blockerId', 'blockedId'].map(side => db.collection('blocks').where(side, '==', userId).get()));
      const blockBatch = db.batch();
      for (const d of blocks.flatMap(s => s.docs)) blockBatch.delete(d.ref);
      await blockBatch.commit();
    } catch (err) {
      await reportError('api/users/delete-account', err, { context: { step: 'blocks' } });
    }

    try {
      // Forget their phones
      await removeAllDevices(userId);
    } catch (err) {
      await reportError('api/users/delete-account', err);
    }

    try {
      // Delete their profile and recipe photos. Ones in friends' saved copies are kept.
      await deletePhotos(photos, userId);
    } catch (err) {
      await reportError('api/users/delete-account', err, { context: { step: 'photos' } });
    }

    await logEvent(userId, 'account_deleted');

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting account:', error);
    return NextResponse.json({ error: 'Failed to delete account' }, { status: 500 });
  }
}
