import { db } from '@/lib/firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  orderBy,
  limit as firestoreLimit,
  startAfter,
  DocumentData,
  QueryDocumentSnapshot,
  doc,
  getDoc,
  addDoc,
  serverTimestamp,
  getCountFromServer
} from 'firebase/firestore';
import { Recipe } from '@/app/models/Recipe';

/**
 * Visibility values other people may read. Firestore rules only let a query on someone
 * else's recipes through if it asks for these, so every such query must filter on them.
 */
export const VISIBLE_TO_OTHERS = ['friends', 'Friends', 'public', 'Public'];
import { auth } from '@/lib/firebase';

/**
 * Get recipes created by a specific user with pagination
 */
export async function getUserRecipes(
  userId: string, 
  limit: number = 6,
  lastVisible?: QueryDocumentSnapshot<DocumentData>,
  currentUserId?: string
): Promise<{recipes: Recipe[], lastVisible: QueryDocumentSnapshot<DocumentData> | null}> {
  try {
    const recipesRef = collection(db, 'recipes');
    const isOwnProfile = currentUserId === userId;
    
    let q;
    
    if (isOwnProfile) {
      // User viewing their own recipes - show all regardless of visibility
      q = query(
        recipesRef,
        where('userId', '==', userId),
        orderBy('__name__'),
        firestoreLimit(limit)
      );
    } else if (currentUserId) {
      // Someone else's cookbook: only recipes they may see (rules require this filter).
      q = query(
        recipesRef,
        where('userId', '==', userId),
        where('visibility', 'in', VISIBLE_TO_OTHERS),
        orderBy('__name__'),
        firestoreLimit(limit)
      );
    } else {
      // Not logged in - no recipes visible (all are friends-only or private)
      return { recipes: [], lastVisible: null };
    }
    
    // If there's a last visible document, start after it for pagination
    if (lastVisible) {
      if (isOwnProfile) {
        q = query(
          recipesRef,
          where('userId', '==', userId),
          orderBy('__name__'),
          startAfter(lastVisible),
          firestoreLimit(limit)
        );
      } else if (currentUserId) {
        q = query(
          recipesRef,
          where('userId', '==', userId),
          where('visibility', 'in', VISIBLE_TO_OTHERS),
          orderBy('__name__'),
          startAfter(lastVisible),
          firestoreLimit(limit)
        );
      } else {
        // Not logged in - no recipes visible
        return { recipes: [], lastVisible: null };
      }
    }
    
    const querySnapshot = await getDocs(q);
    let recipes: Recipe[] = [];
    
    // Set the last visible document for next pagination
    const newLastVisible = querySnapshot.docs.length > 0 
      ? querySnapshot.docs[querySnapshot.docs.length - 1] 
      : null;
    
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      recipes.push({
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate() || new Date(),
        updatedAt: data.updatedAt?.toDate() || new Date(),
      } as unknown as Recipe);
    });
    
    // If viewing someone else's recipes, filter based on visibility
    if (!isOwnProfile && currentUserId) {
      // For a complete implementation, you would check friendship status here
      // This simplified version just filters out private recipes
      recipes = recipes.filter(recipe => {
        const visibility = recipe.visibility?.toLowerCase() || 'friends';
        return visibility !== 'private';
      });
    }
    
    return {
      recipes,
      lastVisible: newLastVisible
    };
  } catch (error) {
    console.error('Error fetching user recipes:', error);
    return {
      recipes: [],
      lastVisible: null
    };
  }
}

/**
 * Every recipe in someone's cookbook that the viewer may see, newest first.
 * Loads the whole cookbook in one query so search and filters cover all of it.
 * Other people's private recipes are left out.
 */
export async function getVisibleUserRecipes(userId: string, currentUserId?: string): Promise<Recipe[]> {
  if (!currentUserId) return [];
  const isOwn = currentUserId === userId;
  const snap = await getDocs(isOwn
    ? query(collection(db, 'recipes'), where('userId', '==', userId))
    : query(collection(db, 'recipes'), where('userId', '==', userId), where('visibility', 'in', VISIBLE_TO_OTHERS)));
  return snap.docs
    .map(d => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        createdAt: data.createdAt?.toDate?.() ?? null,
        updatedAt: data.updatedAt?.toDate?.() ?? null,
      } as unknown as Recipe & { createdAt: Date | null };
    })
    .filter(r => isOwn || (r.visibility?.toLowerCase() ?? 'friends') !== 'private')
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
}

/**
 * Get total count of recipes for a user
 */
export async function getUserRecipeCount(userId: string): Promise<number> {
  try {
    const recipesRef = collection(db, 'recipes');
    const recipesQuery = query(recipesRef, where('userId', '==', userId));
    const recipesSnapshot = await getDocs(recipesQuery);
    return recipesSnapshot.size;
  } catch (error) {
    console.error('Error counting user recipes:', error);
    return 0;
  }
}

/**
 * Get user statistics (recipe count, friends count, etc.)
 */
/**
 * How many recipes a friend can see in someone's cookbook: everything that isn't private.
 * Uses count queries, so no recipe documents are downloaded.
 */
export async function getFriendVisibleRecipeCount(userId: string): Promise<number | null> {
  try {
    const snap = await getCountFromServer(
      query(collection(db, 'recipes'), where('userId', '==', userId), where('visibility', 'in', VISIBLE_TO_OTHERS)),
    );
    return snap.data().count;
  } catch (error) {
    console.error('Error counting recipes:', error);
    return null;
  }
}

export async function getUserStats(userId: string) {
  try {
    // Get recipes count - Only count public recipes for non-authenticated users
    let recipeCount = 0;
    try {
      const recipesRef = collection(db, 'recipes');
      // Only query for public recipes unless we're authenticated
      const currentUser = auth.currentUser;
      
      if (currentUser) {
        if (currentUser.uid === userId) {
          // User viewing their own recipes - count all
          const recipesQuery = query(recipesRef, where('userId', '==', userId));
          const recipesSnapshot = await getDocs(recipesQuery);
          recipeCount = recipesSnapshot.size;
        } else {
          // Another user viewing someone's recipes: only ones they may see (rules require this filter).
          const recipesQuery = query(recipesRef, where('userId', '==', userId), where('visibility', 'in', VISIBLE_TO_OTHERS));
          const recipesSnapshot = await getDocs(recipesQuery);
          
          // Check friendship status
          let isFriend = false;
          try {
            const friendshipsRef = collection(db, 'friendships');
            const friendshipQuery = query(
              friendshipsRef,
              where('userIds', 'array-contains', currentUser.uid)
            );
            const friendshipsSnapshot = await getDocs(friendshipQuery);
            
            // Check if userId is in any of the friendships
            friendshipsSnapshot.forEach(doc => {
              const data = doc.data();
              if (data.userIds && data.userIds.includes(userId)) {
                isFriend = true;
              }
            });
          } catch (friendError) {
            console.error('Error checking friendship:', friendError);
          }
          
          // Count recipes based on visibility and friendship status
          recipeCount = 0;
          recipesSnapshot.forEach(doc => {
            const data = doc.data();
            const visibility = data.visibility?.toLowerCase() || 'friends';

            if (visibility === 'public') {
              recipeCount++;
            } else if (visibility === 'friends' && isFriend) {
              recipeCount++;
            }
          });
        }
      } else {
        // Not authenticated - no recipes visible
        recipeCount = 0;
      }
    } catch (error) {
      console.error('Error counting recipes:', error);
      // Continue with zeroed count
    }
    
    // Get friends count — only query when viewing own profile; rules deny querying another user's friendships
    let friendCount = 0;
    try {
      const currentUser = auth.currentUser;
      if (currentUser && currentUser.uid === userId) {
        const friendshipsRef = collection(db, 'friendships');
        const friendshipsQuery = query(
          friendshipsRef,
          where('userIds', 'array-contains', userId)
        );
        const friendshipsSnapshot = await getDocs(friendshipsQuery);
        friendCount = friendshipsSnapshot.size;
      }
    } catch (error) {
      console.error('Error counting friends:', error);
      // Continue with zeroed count
    }
    
    // Get follower/following counts only if authenticated
    let followerCount = 0;
    let followingCount = 0;
    
    try {
      // Try to get following count
      const followingRef = doc(db, 'userFollowing', userId);
      const followingDoc = await getDoc(followingRef);
      
      if (followingDoc.exists() && followingDoc.data().following) {
        followingCount = followingDoc.data().following.length;
      }
      
      // Count followers by checking who is following this user
      // Query all userFollowing documents
      const userFollowingRef = collection(db, 'userFollowing');
      const allFollowingDocs = await getDocs(userFollowingRef);
      
      // Check each document to see if it includes this user in its following array
      allFollowingDocs.forEach(doc => {
        const data = doc.data();
        if (data.following && Array.isArray(data.following) && data.following.includes(userId)) {
          followerCount++;
        }
      });
    } catch (error) {
      console.error('Error counting followers/following:', error);
      // Continue with zeroed counts
    }
    
    return {
      recipeCount,
      friendCount,
      followerCount,
      followingCount
    };
  } catch (error) {
    console.error('Error fetching user stats:', error);
    return {
      recipeCount: 0,
      friendCount: 0,
      followerCount: 0,
      followingCount: 0
    };
  }
}

/**
 * Share a recipe with another user and send notification
 */
export async function shareRecipeWithUser(
  recipeId: string,
  recipeName: string,
  toUserId: string,
  message?: string
): Promise<boolean> {
  try {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error('Not authenticated');
    
    const fromUserId = currentUser.uid;
    
    // Get recipe details to verify ownership or public access
    const recipeRef = doc(db, 'recipes', recipeId);
    const recipeDoc = await getDoc(recipeRef);
    
    if (!recipeDoc.exists()) {
      throw new Error('Recipe not found');
    }
    
    // Create shared recipe record
    const sharedRecipeRef = collection(db, 'sharedRecipes');
    const sharedRecipeDoc = await addDoc(sharedRecipeRef, {
      recipeId,
      senderId: fromUserId,
      receiverId: toUserId,
      message: message || '',
      createdAt: serverTimestamp()
    });
    
    // Get current user info for the notification
    const userDoc = await getDoc(doc(db, 'users', fromUserId));
    let userName = null;
    let userPhoto = null;
    
    if (userDoc.exists()) {
      const userData = userDoc.data();
      userName = userData.displayName || null;
      userPhoto = userData.photoURL || null;
    }
    
    // Create a notification for the recipe recipient
    try {
      // Import notification functionality
      // We're doing this import here to avoid circular dependencies
      const { createRecipeShareNotification } = await import('@/app/lib/notification');
      
      // Create the notification
      await createRecipeShareNotification(
        toUserId,
        fromUserId,
        userName,
        userPhoto,
        recipeId,
        recipeName,
        sharedRecipeDoc.id  // Pass the shared recipe document ID
      );
    } catch (notificationError) {
      console.error('Error creating recipe share notification:', notificationError);
      // Continue even if notification creation fails
    }
    
    return true;
  } catch (error) {
    console.error('Error sharing recipe:', error);
    return false;
  }
} 