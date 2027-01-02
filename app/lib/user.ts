import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, serverTimestamp, collection, query, where, getDocs } from 'firebase/firestore';
import { UserProfile, UserRelationship } from '@/app/models/User';
import { auth } from '@/lib/firebase';

/**
 * Get user profile data by user ID
 */
export async function getUserProfile(userId: string) {
  if (userId !== auth.currentUser?.uid) return getPublicProfile(userId);
  const userRef = doc(db, 'users', userId);
  const userDoc = await getDoc(userRef);
  
  if (!userDoc.exists()) {
    return null;
  }
  
  return {
    id: userDoc.id,
    ...userDoc.data(),
    createdAt: userDoc.data().createdAt?.toDate() || new Date(),
    updatedAt: userDoc.data().updatedAt?.toDate() || new Date()
  };
}

/**
 * Update an existing user profile
 */
export async function updateUserProfile(userId: string, updates: Partial<UserProfile>) {
  const userRef = doc(db, 'users', userId);
  
  // Check existing profile data
  const userDoc = await getDoc(userRef);
  if (!userDoc.exists()) {
    throw new Error("User profile doesn't exist");
  }
  
  // Add updatedAt timestamp and ensure arrays are handled correctly
  const updatedData = {
    ...updates,
    updatedAt: serverTimestamp()
  };
  
  // Ensure customCategories is properly handled as an array
  if (updates.customCategories !== undefined) {
    // Make sure it's always stored as an array, even if empty
    updatedData.customCategories = Array.isArray(updates.customCategories) 
      ? [...updates.customCategories] 
      : [];
  }
  
  // Update the user profile
  await updateDoc(userRef, updatedData);
  
  return updatedData;
}

/**
 * Get relationship between current user and target user
 */
export async function getUserRelationship(currentUserId: string, targetUserId: string): Promise<UserRelationship> {
  try {
    // Initialize default relationship
    let isFriend = false;
    let isFollowing = false;
    let isPendingFriend = false;
    
    // Check if they are friends — query by currentUserId so the rule is always satisfied,
    // then check client-side if targetUserId is also present. Avoids reading non-existent
    // doc IDs, which would throw permission denied when resource.data is accessed.
    try {
      const snap = await getDocs(
        query(collection(db, 'friendships'), where('userIds', 'array-contains', currentUserId))
      );
      isFriend = snap.docs.some(d => (d.data().userIds as string[]).includes(targetUserId));
    } catch (error) {
      console.error('Error checking friendship status:', error);
    }
    
    // Check if following - wrapped in try/catch for permission errors
    try {
      const followingRef = doc(db, 'userFollowing', currentUserId);
      const followingDoc = await getDoc(followingRef);
      
      isFollowing = followingDoc.exists() && 
        followingDoc.data().following && 
        followingDoc.data().following.includes(targetUserId);
    } catch (error) {
      console.error('Error checking following status:', error);
      // Continue with default value
    }
      
    // Check for pending friend requests using a query (requests have auto-generated IDs)
    try {
      const snap = await getDocs(query(
        collection(db, 'friendRequests'),
        where('senderId', '==', currentUserId),
        where('receiverId', '==', targetUserId),
        where('status', '==', 'pending')
      ));
      isPendingFriend = !snap.empty;
    } catch (error) {
      console.error('Error checking friend request status:', error);
    }
    
    return {
      isFriend,
      isPendingFriend,
      isFollowing
    };
  } catch (error) {
    console.error('Error getting user relationship:', error);
    // Return default relationship with no connections
    return {
      isFriend: false,
      isPendingFriend: false,
      isFollowing: false
    };
  }
}

export interface ProfileFriend {
  id: string;
  displayName: string | null;
  photoURL: string | null;
}

/** What the server shows of another user: never email, billing or push details. */
export interface PublicProfile {
  id: string;
  displayName: string | null;
  photoURL: string | null;
  bio: string | null;
  /** Friends only. */
  tier?: string;
  /** You blocked them, so only their name is here. */
  blockedByYou?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const publicProfileCache = new Map<string, Promise<PublicProfile | null>>();

/** Looks someone up again next time, after you block or unblock them. */
export const forgetPublicProfile = (userId: string) => { publicProfileCache.delete(userId); };

/**
 * Another user's public profile, through the server. Other people's profile records can't be
 * read from the browser, because they hold private fields like email. Cached for the page's life.
 */
export function getPublicProfile(userId: string): Promise<PublicProfile | null> {
  let pending = publicProfileCache.get(userId);
  if (!pending) {
    pending = (async () => {
      const token = await auth.currentUser?.getIdToken().catch(() => undefined);
      return fetch(`/api/users/${encodeURIComponent(userId)}`, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
    })()
      .then(async res => {
        if (!res.ok) return null;
        const d = await res.json();
        return {
          ...d,
          createdAt: d.createdAt ? new Date(d.createdAt) : new Date(),
          updatedAt: d.updatedAt ? new Date(d.updatedAt) : new Date(),
        } as PublicProfile;
      })
      .catch(() => null);
    publicProfileCache.set(userId, pending);
    // Failed lookups can be retried later.
    pending.then(p => { if (!p) publicProfileCache.delete(userId); });
  }
  return pending;
}
