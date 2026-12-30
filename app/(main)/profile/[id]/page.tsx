'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { FiClock, FiUserPlus, FiUserCheck, FiX, FiArrowRight, FiMoreHorizontal, FiSearch, FiChevronDown } from 'react-icons/fi';
import { motion } from 'framer-motion';
import RecipeCard from '@/app/components/RecipeCard';
import { useAuth } from '@/app/context/AuthContext';
import { useFriends } from '@/app/context/FriendsContext';
import AddFriend from '@/app/components/AddFriend';
import { getUserProfile, getPublicProfile, getUserRelationship, updateUserProfile, ProfileFriend } from '@/app/lib/user';
import { getVisibleUserRecipes, getUserStats, getFriendVisibleRecipeCount } from '@/app/lib/recipe';
import { RECIPE_SORTS, RecipeSort, categoryCounts, filterRecipes, recipeHaystack } from '@/app/lib/recipeSearch';
import { getUserNotifications, getUnreadNotificationCount, markAllNotificationsAsRead } from '@/app/lib/notification';
import { UserProfile, UserRelationship, UserStats, Notification } from '@/app/models/User';
import { Recipe } from '@/app/models/Recipe';
import { InkButton } from '@/app/components/editorial/ui';
import NotificationItem from '@/app/components/NotificationItem';
import CategoryCard from '@/app/components/CategoryCard';
import UpgradeModal from '@/app/components/UpgradeModal';
import ConfirmModal from '@/app/components/ConfirmModal';
import { toast } from 'react-hot-toast';
import { useInApp } from '@/app/hooks/useInApp';

const pillInk =
  'inline-flex items-center justify-center gap-2 rounded-full bg-garden text-white px-6 py-3 font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] transition-all duration-300 enabled:hover:-translate-y-0.5 hover:-translate-y-0.5 disabled:opacity-60 disabled:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden';
const pillOutline =
  'inline-flex items-center justify-center gap-2 rounded-full border-2 border-spruce/20 text-spruce px-5 py-2.5 font-bold transition-colors hover:border-spruce/50 disabled:opacity-60 disabled:hover:border-spruce/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden';
const RECIPES_PAGE = 12;
/** Category chips shown before "+N more". */
const CATEGORY_CHIPS = 10;

const catChip = (active: boolean) =>
  `shrink-0 inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-1.5 text-sm font-bold transition-colors ${
    active ? 'bg-spruce border-spruce text-white' : 'bg-mint border-spruce/15 text-spruce hover:border-spruce/40'
  }`;

const statChip =
  'inline-flex items-center gap-1.5 rounded-full bg-white border border-spruce/10 px-3.5 py-1.5 text-moss';
const pillSmall =
  'inline-flex items-center gap-1.5 rounded-full border-2 border-spruce/15 text-spruce px-3.5 py-1.5 text-sm font-bold transition-colors hover:border-spruce/40 disabled:opacity-60 disabled:hover:border-spruce/15';

function Avatar({ src, name, size }: { src?: string | null; name: string; size: number }) {
  return (
    <span
      className="block rounded-full overflow-hidden bg-pistachio/70 shrink-0"
      style={{ width: size, height: size }}
    >
      {src ? (
        <Image src={src} alt="" width={size} height={size} className="h-full w-full object-cover" />
      ) : (
        <span
          className="h-full w-full flex items-center justify-center font-display font-semibold text-garden"
          style={{ fontSize: size * 0.42 }}
          aria-hidden="true"
        >
          {name.charAt(0).toUpperCase()}
        </span>
      )}
    </span>
  );
}

/** Friends in alphabetical order, so a name is easy to find. */
function sortFriends<T extends { displayName: string | null }>(list: T[]): T[] {
  return [...list].sort((a, b) => (a.displayName || '').localeCompare(b.displayName || '', undefined, { sensitivity: 'base' }));
}

/** The big profile portrait: a print taped to the page. */
function Portrait({ src, name }: { src?: string | null; name: string }) {
  return (
    <div className="relative shrink-0 w-28 h-28 sm:w-36 sm:h-36 rounded-full overflow-hidden bg-pistachio-soft ring-[6px] ring-mint shadow-[0_18px_40px_-20px_rgba(var(--shadow-rgb),0.6)]">
      {src ? (
        <Image src={src} alt={name} fill sizes="144px" className="object-cover" priority />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center bg-pistachio/70 font-display font-semibold text-garden text-6xl" aria-hidden="true">
          {name.charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  );
}

function CoverTile({ src, index }: { src: string; index: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  // 3 photos on phones, 4 on tablets, 5 on desktop.
  const visibility = index === 3 ? 'hidden sm:block' : index === 4 ? 'hidden lg:block' : '';
  return (
    <div className={`relative flex-1 min-w-0 ${visibility}`}>
      <Image
        src={src}
        alt=""
        fill
        sizes="(min-width: 1024px) 240px, (min-width: 640px) 25vw, 33vw"
        className="object-cover"
        priority={index < 3}
        onError={() => setFailed(true)}
        unoptimized={!src.includes('res.cloudinary.com')}
      />
    </div>
  );
}

/** A strip of the cook's latest food photos. Falls back to Ollie and Arthur on soft green. */
function Cover({ photos }: { photos: string[] }) {
  return (
    <div className="relative h-36 sm:h-52 lg:h-60 rounded-2xl overflow-hidden bg-pistachio-soft border border-spruce/10">
      {photos.length > 0 ? (
        <>
          <div className="absolute inset-0 flex gap-[3px]">
            {photos.map((src, i) => <CoverTile key={src} src={src} index={i} />)}
          </div>
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-spruce/40 to-transparent" aria-hidden="true" />
        </>
      ) : (
        <Image
          src="/images/branding/ollie_arthur.png"
          alt=""
          width={1006}
          height={728}
          className="absolute right-6 sm:right-10 -bottom-1 w-32 sm:w-44 h-auto"
        />
      )}
    </div>
  );
}

function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="py-14 max-w-md">
      <h2 className="font-display font-semibold text-spruce text-3xl leading-[1.05] tracking-[-0.02em] mb-3 text-balance">{title}</h2>
      {children}
    </div>
  );
}

export default function ProfilePage() {
  const inApp = useInApp();
  const { id } = useParams();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const { user, userProfile } = useAuth();
  const { sendFriendRequest, friends, outgoingRequests, cancelFriendRequest, removeFriend, loading: friendsLoading } = useFriends();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [userStats, setUserStats] = useState<UserStats>({
    recipeCount: 0,
    friendCount: 0,
    followerCount: 0,
    followingCount: 0,
  });
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [recipeSearch, setRecipeSearch] = useState('');
  const [recipeCats, setRecipeCats] = useState<string[]>([]);
  const [recipeSort, setRecipeSort] = useState<RecipeSort>('newest');
  const [shownRecipes, setShownRecipes] = useState(RECIPES_PAGE);
  const [showAllCats, setShowAllCats] = useState(false);
  const [relationship, setRelationship] = useState<UserRelationship | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('recipes');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [profileAccessDenied, setProfileAccessDenied] = useState(false);
  const [profileFriends, setProfileFriends] = useState<ProfileFriend[]>([]);
  const [sentRequestIds, setSentRequestIds] = useState<Set<string>>(new Set());
  const [friendToRemove, setFriendToRemove] = useState<{ id: string; name: string } | null>(null);
  const [friendMenuFor, setFriendMenuFor] = useState<string | null>(null);
  const friendMenuRef = useRef<HTMLDivElement>(null);
  const [friendRecipeCounts, setFriendRecipeCounts] = useState<Record<string, number | null>>({});
  const [isRemovingFriend, setIsRemovingFriend] = useState(false);
  const [categoryToRemove, setCategoryToRemove] = useState<string | null>(null);
  const [isRemovingCategory, setIsRemovingCategory] = useState(false);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [showLeftScroll, setShowLeftScroll] = useState(false);
  const [showRightScroll, setShowRightScroll] = useState(true);
  const [newCategory, setNewCategory] = useState('');
  const tabsContainerRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  
  const isOwnProfile = user?.uid === id;
  
  useEffect(() => {
    if (searchParams.get('upgraded') === 'true') {
      toast.success("You're on Pro! All features are now unlocked.");
      window.history.replaceState({}, '', `/profile/${id}`);
    }
  }, [id, searchParams]);

  useEffect(() => {
    if (tabParam && ['recipes', 'friends', 'categories', 'notifications'].includes(tabParam)) {
      if (tabParam === 'notifications' || tabParam === 'categories') {
        if (isOwnProfile) {
          setActiveTab(tabParam);

          if (tabParam === 'notifications') {
            setTimeout(() => {
              if (notificationsRef.current) {
                const headerOffset = 80;
                const elementPosition = notificationsRef.current.getBoundingClientRect().top;
                const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
                window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
              }
            }, 300);
          }
        }
      } else {
        setActiveTab(tabParam);
      }
    }
  }, [tabParam, isOwnProfile]);
  
  useEffect(() => {
    const loadProfileData = async () => {
      if (!id) return;
      
      setLoading(true);
      setRecipes([]);
      setRecipeSearch('');
      setRecipeCats([]);
      setShownRecipes(RECIPES_PAGE);
      setNotifications([]);
      setUnreadNotificationCount(0);
      setProfileAccessDenied(false);

      try {
        let profileData: UserProfile | null = null;
        try {
          if (user?.uid === id) {
            const raw = await getUserProfile(id as string);
            if (raw) profileData = raw as UserProfile;
          } else {
            profileData = (await getPublicProfile(id as string)) as UserProfile | null;
          }
          if (profileData) setProfile(profileData);
        } catch (profileError) {
          console.error('Error loading user profile:', profileError);
        }

        if (!profileData) {
          setLoading(false);
          return;
        }

        const isOwnProfile = user?.uid === id;

        if (!isOwnProfile) {
          // Always require friendship to view another user's profile
          if (!user) {
            setProfileAccessDenied(true);
            setLoading(false);
            return;
          }

          let relationshipData: UserRelationship = { isFriend: false, isPendingFriend: false, isFollowing: false };
          try {
            relationshipData = await getUserRelationship(user.uid, id as string);
          } catch (e) {
            console.error('Error loading relationship:', e);
          }
          setRelationship(relationshipData);

          if (!relationshipData.isFriend) {
            setProfileAccessDenied(true);
            setLoading(false);
            return;
          }
        }

        const currentUserId = user?.uid;

        try {
          const stats = await getUserStats(id as string);
          setUserStats(stats);
        } catch (statsError) {
          console.error('Error loading user stats:', statsError);
        }

        if (!isOwnProfile) {
          try {
            const token = user ? await user.getIdToken().catch(() => null) : null;
            const friendsRes = await fetch(`/api/users/${id}/friends`, {
              headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
            if (friendsRes.ok) {
              const { friends } = await friendsRes.json();
              setProfileFriends(friends ?? []);
            }
          } catch {
            // Friends list unavailable
          }
        }

        try {
          setRecipes(await getVisibleUserRecipes(id as string, currentUserId));
        } catch (recipesError) {
          console.error('Error loading user recipes:', recipesError);
        }

        if (isOwnProfile) {
          try {
            const userNotifications = await getUserNotifications(id as string);
            setNotifications(userNotifications);
            const unreadCount = await getUnreadNotificationCount(id as string);
            setUnreadNotificationCount(unreadCount);
          } catch (notificationsError) {
            console.error('Error loading notifications:', notificationsError);
          }
        }
      } catch (error) {
        console.error('Error loading profile:', error);
      } finally {
        setLoading(false);
      }
    };
    
    loadProfileData();
  }, [id, user, isOwnProfile]);
  
  /** Fetches your totals and recipes again, so the page is right after you save a recipe or your friends change. */
  const refreshOwnData = useCallback(async () => {
    if (!user || !isOwnProfile) return;
    try {
      const [stats, latest] = await Promise.all([getUserStats(user.uid), getVisibleUserRecipes(user.uid, user.uid)]);
      setUserStats(stats);
      setRecipes(latest);
    } catch (error) {
      console.error('Error refreshing profile:', error);
    }
  }, [user, isOwnProfile]);

  // Search and filters run over the whole cookbook, which is loaded up front.
  const recipeHaystacks = useMemo(() => new Map(recipes.map(r => [r, recipeHaystack(r)])), [recipes]);
  const recipeCategoryCounts = useMemo(() => categoryCounts(recipes), [recipes]);
  const recipeResults = useMemo(
    () => filterRecipes(recipes as (Recipe & { createdAt?: Date | null })[], { search: recipeSearch, categories: recipeCats, sort: recipeSort, haystacks: recipeHaystacks }),
    [recipes, recipeSearch, recipeCats, recipeSort, recipeHaystacks],
  );
  // The same conditions the Recipes tab uses to show its category filter.
  const canFilterByCategory = recipes.length >= 6 && recipeCategoryCounts.length > 1;
  // Your categories with how many recipes use each and a photo, a different one each where possible.
  const customCategories = profile?.customCategories;
  const categoryCards = useMemo(() => {
    const used = new Set<string>();
    return (customCategories ?? []).map(name => {
      const key = name.toLowerCase();
      const filed = recipes.filter(r => (r.categories ?? []).some(c => c.toLowerCase() === key));
      const photos = filed.flatMap(r => (r.imageUrl ? [r.imageUrl] : []));
      const photo = photos.find(p => !used.has(p)) ?? photos[0] ?? null;
      if (photo) used.add(photo);
      return { name, key, count: filed.length, photo };
    });
  }, [customCategories, recipes]);
  useEffect(() => { setShownRecipes(RECIPES_PAGE); }, [recipeSearch, recipeCats, recipeSort]);
  const recipesFiltered = recipeSearch.trim() !== '' || recipeCats.length > 0;
  const clearRecipeFilters = () => { setRecipeSearch(''); setRecipeCats([]); };

  const handleSendFriendRequest = async () => {
    if (!user || !id) return;
    if (userProfile?.tier === 'Free') {
      setShowUpgradeModal(true);
      return;
    }

    try {
      try {
        await sendFriendRequest(id as string);
        toast.success('Friend request sent');
        if (relationship) {
          setRelationship({ ...relationship, isPendingFriend: true });
        }
      } catch (requestError) {
        console.error('Error sending friend request:', requestError);
        
        if (requestError instanceof Error) {
          const errorMessage = requestError.message;
          
          if (errorMessage === 'Friend request already sent') {
            toast.success('Friend request already sent');
            if (relationship) {
              setRelationship({ ...relationship, isPendingFriend: true });
            }
          } else if (errorMessage === 'Already friends with this user') {
            toast.success('You are already friends with this user');
            if (relationship) {
              setRelationship({ ...relationship, isFriend: true });
            }
          } else if (errorMessage === 'This user has already sent you a friend request') {
            toast.success('This user has already sent you a friend request. Check your notifications to accept it.');
          } else if (errorMessage === 'You cannot send a friend request to yourself') {
            toast.error('You cannot send a friend request to yourself');
          } else {
            toast.error(errorMessage || 'Failed to send friend request');
          }
        } else {
          toast.error('Failed to send friend request');
        }
      }
    } catch (error) {
      console.error('Error in handleSendFriendRequest:', error);
      toast.error('An unexpected error occurred');
    }
  };
  
  // Recipe counts for whoever is in the visible friends list. Count queries only.
  const friendIdsKey = (isOwnProfile ? friends : profileFriends).map(f => f.id).sort().join(',');
  useEffect(() => {
    if (activeTab !== 'friends' || !user || !friendIdsKey) return;
    const missing = friendIdsKey.split(',').filter(fid => !(fid in friendRecipeCounts));
    if (missing.length === 0) return;
    let cancelled = false;
    Promise.all(missing.map(async fid => [fid, await getFriendVisibleRecipeCount(fid)] as const)).then(entries => {
      if (!cancelled) setFriendRecipeCounts(prev => ({ ...prev, ...Object.fromEntries(entries) }));
    });
    return () => { cancelled = true; };
    // friendRecipeCounts is read only to skip ids already fetched
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, user, friendIdsKey]);

  // The friends list is live but the totals aren't, so fetch them again when it changes:
  // you accept or remove someone, or they accept you.
  const lastFriendIds = useRef<string | null>(null);
  useEffect(() => {
    if (!isOwnProfile || friendsLoading) return;
    const before = lastFriendIds.current;
    lastFriendIds.current = friendIdsKey;
    if (before !== null && before !== friendIdsKey) refreshOwnData();
  }, [isOwnProfile, friendsLoading, friendIdsKey, refreshOwnData]);

  // Close a friend's menu on outside click or Escape.
  useEffect(() => {
    if (!friendMenuFor) return;
    const onDown = (e: MouseEvent) => {
      if (friendMenuRef.current && !friendMenuRef.current.contains(e.target as Node)) setFriendMenuFor(null);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFriendMenuFor(null); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [friendMenuFor]);

  const handleTabsScroll = () => {
    if (tabsContainerRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = tabsContainerRef.current;
      setShowLeftScroll(scrollLeft > 0);
      setShowRightScroll(scrollLeft < scrollWidth - clientWidth - 5);
    }
  };
  
  useEffect(() => {
    const tabsContainer = tabsContainerRef.current;
    if (tabsContainer) {
      handleTabsScroll();
      tabsContainer.addEventListener('scroll', handleTabsScroll);
      const handleResize = () => handleTabsScroll();
      window.addEventListener('resize', handleResize);
      
      return () => {
        tabsContainer.removeEventListener('scroll', handleTabsScroll);
        window.removeEventListener('resize', handleResize);
      };
    }
  }, []);
  
  useEffect(() => {
    handleTabsScroll();
  }, [activeTab]);

  const handleAddCategory = async () => {
    if (!newCategory.trim() || !profile || !user) return;
    const updated = [...new Set([...(profile.customCategories || []), newCategory.trim()])];
    setProfile(prev => prev ? { ...prev, customCategories: updated } : prev);
    setNewCategory('');
    try {
      await updateUserProfile(user.uid, { customCategories: updated });
    } catch {
      toast.error('Failed to save category');
    }
  };

  const handleConfirmRemoveFriend = async () => {
    if (!friendToRemove) return;
    setIsRemovingFriend(true);
    try {
      await removeFriend(friendToRemove.id);
      toast.success('Friend removed');
      setFriendToRemove(null);
    } catch {
      toast.error('Failed to remove friend');
    } finally {
      setIsRemovingFriend(false);
    }
  };

  const handleConfirmRemoveCategory = async () => {
    if (!categoryToRemove || !profile || !user) return;
    setIsRemovingCategory(true);
    const updated = (profile.customCategories || []).filter(c => c !== categoryToRemove);
    setProfile(prev => prev ? { ...prev, customCategories: updated } : prev);
    try {
      await updateUserProfile(user.uid, { customCategories: updated });
      setCategoryToRemove(null);
    } catch {
      toast.error('Failed to remove category');
      setProfile(prev => prev ? { ...prev, customCategories: [...(prev.customCategories || []), categoryToRemove] } : prev);
    } finally {
      setIsRemovingCategory(false);
    }
  };

  
  const name = profile?.displayName || 'User';

  if (loading) {
    return (
      <div className="min-h-screen bg-mint" aria-busy="true">
        <div className="container mx-auto max-w-6xl px-4 sm:px-6 pt-6 sm:pt-8 animate-pulse">
          <div className="h-36 sm:h-52 lg:h-60 rounded-2xl bg-spruce/10" />
          <div className="px-2 sm:px-6 flex flex-col sm:flex-row sm:items-end gap-5 sm:gap-8 -mt-14 sm:-mt-16">
            <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full bg-spruce/15 ring-[6px] ring-mint" />
            <div className="h-12 w-64 max-w-full bg-spruce/10 rounded-lg sm:mb-3" />
          </div>
          <div className="mt-10 h-12 w-80 max-w-full rounded-full bg-spruce/10" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-[70vh] bg-mint">
        <div className="container mx-auto max-w-6xl px-6 pt-16">
          <EmptyState title="We couldn't find that cook.">
            <p className="text-moss mb-6">This profile doesn&apos;t exist, or it was deleted.</p>
            <InkButton href="/">Back to Syft</InkButton>
          </EmptyState>
        </div>
      </div>
    );
  }

  if (profileAccessDenied) {
    return (
      <div className="min-h-[70vh] bg-mint">
        <div className="container mx-auto max-w-6xl px-6 pt-16 pb-20 flex flex-col sm:flex-row sm:items-center gap-10">
          <Portrait src={profile.photoURL} name={name} />
          <div className="max-w-md">
            <h1 className="font-display font-semibold text-spruce text-[clamp(2.5rem,5vw,3.75rem)] leading-[0.95] tracking-[-0.035em] mb-4 break-words">
              {name}
            </h1>
            <p className="text-moss leading-relaxed mb-7">
              Profiles are private. Add {profile.displayName || 'them'} as a friend to see their recipes.
            </p>
            {user ? (
              relationship?.isPendingFriend ? (
                <button className={pillOutline} disabled>
                  <FiUserCheck className="w-4 h-4" aria-hidden="true" />
                  Request sent
                </button>
              ) : (
                <button className={pillInk} onClick={handleSendFriendRequest}>
                  <FiUserPlus className="w-4 h-4" aria-hidden="true" />
                  Add friend
                </button>
              )
            ) : (
              <InkButton href="/login">Sign in to connect</InkButton>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Prefer photos from further down the cookbook so the cover doesn't repeat the first cards.
  // Prefer photos from past the first row of cards, so the cover doesn't repeat them.
  const withPhotos = [...new Set(recipes.filter(r => r.imageUrl).map(r => r.imageUrl as string))];
  const coverPhotos = withPhotos.length >= 9 ? withPhotos.slice(4, 9) : withPhotos.slice(0, 5);

  const tabs = ([
    { id: 'recipes',       label: 'Recipes',       count: userStats.recipeCount, badge: 0, show: true },
    { id: 'friends',       label: 'Friends',       count: userStats.friendCount, badge: 0, show: isOwnProfile || profile.friendsVisibility === 'public' || !!(relationship?.isFriend) },
    { id: 'categories',    label: 'Categories',    count: null, badge: 0, show: isOwnProfile },
    { id: 'notifications', label: 'Notifications', count: null, badge: unreadNotificationCount, show: isOwnProfile },
  ] as { id: string; label: string; count: number | null; badge: number; show: boolean }[]).filter(t => t.show);

  return (
    <>
      <UpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        reason="social_features"
      />
      <ConfirmModal
        isOpen={!!friendToRemove}
        onClose={() => setFriendToRemove(null)}
        onConfirm={handleConfirmRemoveFriend}
        title={`Remove ${friendToRemove?.name ?? 'this friend'}?`}
        message="They won't be told. You can always add them again."
        confirmLabel="Remove"
        loading={isRemovingFriend}
      />
      <ConfirmModal
        isOpen={!!categoryToRemove}
        onClose={() => setCategoryToRemove(null)}
        onConfirm={handleConfirmRemoveCategory}
        title={`Remove "${categoryToRemove}"?`}
        message="It comes off your list of categories. Recipes filed under it keep it."
        confirmLabel="Remove"
        loading={isRemovingCategory}
      />

      <div className="min-h-screen bg-mint">

        {/* Masthead */}
        <motion.header
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="container mx-auto max-w-6xl px-4 sm:px-6 pt-6 sm:pt-8"
        >
          <Cover photos={coverPhotos} />

          <div className="px-2 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end gap-5 sm:gap-8 -mt-14 sm:-mt-16">
              <Portrait src={profile.photoURL} name={name} />

              <div className="flex-1 min-w-0 flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:pb-2">
                <h1 className="font-display font-semibold text-spruce text-[clamp(2.25rem,5vw,3.5rem)] leading-[1] tracking-[-0.035em] break-words text-balance">
                  {name}
                </h1>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {isOwnProfile ? (
                    <>
                      <Link href="/profile/edit" className={pillOutline}>Edit profile</Link>
                      {/* Phones have it in the tab bar. */}
                      <span className="hidden md:contents"><Link href="/add-recipe" className={pillInk}>Add a recipe</Link></span>
                    </>
                  ) : (
                    <>
                      {relationship && !relationship.isFriend && !relationship.isPendingFriend && (
                        <button className={pillInk} onClick={handleSendFriendRequest}>
                          <FiUserPlus className="w-4 h-4" aria-hidden="true" />
                          Add friend
                        </button>
                      )}
                      {relationship && relationship.isPendingFriend && (
                        <button className={pillOutline} disabled>
                          <FiUserCheck className="w-4 h-4" aria-hidden="true" />
                          Request sent
                        </button>
                      )}
                      {relationship?.isFriend && (
                        <span className="inline-flex items-center gap-2 rounded-full bg-garden/15 text-spruce px-4 py-2 font-bold">
                          <FiUserCheck className="w-4 h-4" aria-hidden="true" />
                          Friends
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {profile.bio && (
              <p className="mt-5 text-lg text-moss leading-relaxed max-w-2xl">{profile.bio}</p>
            )}

            <ul className="mt-5 flex flex-wrap items-center gap-2 text-sm">
              <li className={statChip}>
                <span className="font-bold text-spruce tabular-nums">{userStats.recipeCount}</span>
                {userStats.recipeCount === 1 ? 'recipe' : 'recipes'}
              </li>
              {isOwnProfile && (
                <li className={statChip}>
                  <span className="font-bold text-spruce tabular-nums">{userStats.friendCount}</span>
                  {userStats.friendCount === 1 ? 'friend' : 'friends'}
                </li>
              )}
              {isOwnProfile && (
                profile.tier === 'Free' && inApp ? (
                  <li className={statChip}>Free plan</li>
                ) : profile.tier === 'Free' ? (
                  <li>
                    <Link href="/billing" className={`${statChip} hover:border-spruce/30 transition-colors`}>
                      Free plan <span className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4">Go Pro</span>
                    </Link>
                  </li>
                ) : (
                  <li className={`${statChip} font-bold text-spruce`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-garden" aria-hidden="true" />
                    {profile.tier === 'Pro' ? 'Syft Pro' : profile.tier}
                  </li>
                )
              )}
            </ul>
          </div>
        </motion.header>

        {/* Tabs */}
        <div className="container mx-auto max-w-6xl px-4 sm:px-6 mt-10 relative">
          <div className={`absolute left-4 top-0 bottom-0 w-10 bg-gradient-to-r from-mint to-transparent z-10 pointer-events-none md:hidden transition-opacity duration-200 ${showLeftScroll ? 'opacity-100' : 'opacity-0'}`} />
          <nav ref={tabsContainerRef} role="tablist" aria-label="Profile sections" className="overflow-x-auto hide-scrollbar px-2 sm:px-6">
            <div className="inline-flex gap-1 rounded-full bg-spruce/[0.06] p-1">
              {tabs.map(t => {
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(t.id)}
                    className={`relative rounded-full px-4 sm:px-5 py-2 font-bold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden ${
                      active ? 'text-spruce' : 'text-moss hover:text-spruce'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="profile-tab"
                        className="absolute inset-0 rounded-full bg-white border border-spruce/10 shadow-[0_6px_16px_-8px_rgba(var(--shadow-rgb),0.35)]"
                        transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative flex items-center gap-2">
                      {t.label}
                      {t.count !== null && t.count > 0 && (
                        <span className="text-sm font-normal text-moss tabular-nums">{t.count}</span>
                      )}
                      {t.badge > 0 && (
                        <span className="min-w-5 h-5 px-1.5 rounded-full bg-garden text-white text-xs font-bold flex items-center justify-center tabular-nums">
                          {t.badge}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
          <div className={`absolute right-4 top-0 bottom-0 w-10 bg-gradient-to-l from-mint to-transparent z-10 pointer-events-none md:hidden transition-opacity duration-200 ${showRightScroll ? 'opacity-100' : 'opacity-0'}`} />
        </div>

        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          role="tabpanel"
          className="container mx-auto max-w-6xl px-6 sm:px-12 pt-8 pb-24"
        >

          {activeTab === 'recipes' && (
            recipes.length > 0 ? (
              <>
                {recipes.length >= 6 && (
                  <div className="mb-8 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="relative flex-1 min-w-0 sm:max-w-md">
                        <label htmlFor="cookbook-search" className="sr-only">Search {isOwnProfile ? 'your' : `${name}’s`} recipes</label>
                        <FiSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-moss" aria-hidden="true" />
                        <input
                          id="cookbook-search"
                          type="search"
                          value={recipeSearch}
                          onChange={(e) => setRecipeSearch(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Escape') setRecipeSearch(''); }}
                          placeholder="Search"
                          className={`w-full bg-white border border-spruce/15 rounded-full py-2.5 pl-11 text-spruce placeholder:text-moss/60 focus:outline-none focus:ring-2 focus:ring-garden/25 focus:border-garden transition-colors [&::-webkit-search-cancel-button]:appearance-none ${recipeSearch ? 'pr-10' : 'pr-4'}`}
                        />
                        {recipeSearch && (
                          <button
                            type="button"
                            onClick={() => setRecipeSearch('')}
                            aria-label="Clear search"
                            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-moss hover:text-spruce hover:bg-spruce/5"
                          >
                            <FiX className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <div className="relative shrink-0">
                        <label htmlFor="cookbook-sort" className="sr-only">Sort</label>
                        <select
                          id="cookbook-sort"
                          value={recipeSort}
                          onChange={(e) => setRecipeSort(e.target.value as RecipeSort)}
                          className="appearance-none bg-white border border-spruce/15 rounded-full py-2.5 pl-4 pr-9 text-sm font-bold text-spruce focus:outline-none focus:ring-2 focus:ring-garden/25 focus:border-garden cursor-pointer"
                        >
                          {RECIPE_SORTS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
                        </select>
                        <FiChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-spruce" aria-hidden="true" />
                      </div>
                      <p className="sr-only" aria-live="polite">
                        {recipesFiltered ? `${recipeResults.length} of ${recipes.length} recipes` : ''}
                      </p>
                      {recipesFiltered && (
                        <p className="hidden sm:block text-sm text-moss whitespace-nowrap" aria-hidden="true">
                          <span className="font-bold text-spruce tabular-nums">{recipeResults.length}</span> of {recipes.length}
                        </p>
                      )}
                    </div>

                    {recipeCategoryCounts.length > 1 && (
                      <div role="group" aria-label="Filter by category" className="-mx-6 px-6 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto hide-scrollbar sm:flex-wrap sm:overflow-visible">
                        <button type="button" aria-pressed={recipeCats.length === 0} onClick={() => setRecipeCats([])} className={catChip(recipeCats.length === 0)}>
                          All
                        </button>
                        {recipeCategoryCounts
                          .filter(([key], i) => showAllCats || i < CATEGORY_CHIPS || recipeCats.includes(key))
                          .map(([key, label, n]) => {
                          const active = recipeCats.includes(key);
                          return (
                            <button
                              key={key}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setRecipeCats(prev => active ? prev.filter(c => c !== key) : [...prev, key])}
                              className={catChip(active)}
                            >
                              {label}
                              <span className={`tabular-nums font-normal ${active ? 'text-white/70' : 'text-moss'}`}>{n}</span>
                            </button>
                          );
                        })}
                        {recipeCategoryCounts.length > CATEGORY_CHIPS && (
                          <button
                            type="button"
                            onClick={() => setShowAllCats(v => !v)}
                            aria-expanded={showAllCats}
                            className="shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold text-moss hover:text-spruce transition-colors"
                          >
                            {showAllCats ? 'Fewer' : `+${recipeCategoryCounts.length - CATEGORY_CHIPS} more`}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {recipeResults.length === 0 ? (
                  <EmptyState title="Nothing matches.">
                    <p className="text-moss mb-6">Try fewer words, or another category.</p>
                    <button onClick={clearRecipeFilters} className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4">
                      Clear search and filters
                    </button>
                  </EmptyState>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
                    {recipeResults.slice(0, shownRecipes).map((recipe, i) => (
                      <RecipeCard key={recipe.id} recipe={recipe} priority={i < 3} />
                    ))}
                  </div>
                )}
                {shownRecipes < recipeResults.length && (
                  <div className="mt-10 flex justify-center">
                    <button className={pillOutline} onClick={() => setShownRecipes(n => n + RECIPES_PAGE)}>
                      Show more recipes
                    </button>
                  </div>
                )}
              </>
            ) : isOwnProfile ? (
              <EmptyState title="Your cookbook is empty.">
                <p className="text-moss mb-7">Paste a link, snap a photo, or type one in. It takes about ten seconds.</p>
                <InkButton href="/add-recipe">Add your first recipe</InkButton>
              </EmptyState>
            ) : (
              <EmptyState title="Nothing here yet.">
                <p className="text-moss">{name} hasn&apos;t added any recipes.</p>
              </EmptyState>
            )
          )}

          {activeTab === 'friends' && (
            isOwnProfile && userProfile?.tier === 'Free' ? (
              userProfile?.subscriptionLapsedAt ? (
                <EmptyState title="Your friends are waiting.">
                  <p className={inApp ? 'text-moss' : 'text-moss mb-7'}>
                    {userStats.friendCount > 0 && <>You had {userStats.friendCount} {userStats.friendCount === 1 ? 'friend' : 'friends'} on Pro. </>}
                    {inApp ? 'Restart Pro on the Syft website to reconnect.' : 'Reactivate Pro to reconnect and keep sharing recipes.'}
                  </p>
                  {!inApp && <button className={pillInk} onClick={() => setShowUpgradeModal(true)}>Reactivate Pro</button>}
                </EmptyState>
              ) : (
                <EmptyState title="Friends is a Pro feature.">
                  <p className={inApp ? 'text-moss' : 'text-moss mb-7'}>
                    Add friends, send each other recipes and browse each other&apos;s cookbooks.{inApp && ' You can get Pro on the Syft website.'}
                  </p>
                  {!inApp && <button className={pillInk} onClick={() => setShowUpgradeModal(true)}>Upgrade to Pro</button>}
                </EmptyState>
              )
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                <div className="lg:col-span-7 min-w-0">
                  {(() => {
                    const displayFriends = isOwnProfile ? friends : profileFriends;
                    const canSeeFriends = isOwnProfile || profile.friendsVisibility === 'public' || !!relationship?.isFriend;
                    if (canSeeFriends && displayFriends.length > 0) {
                      return (
                        <ul className="space-y-3">
                          {sortFriends(displayFriends).map(friend => {
                            const name = friend.displayName || 'Someone';
                            const count = friendRecipeCounts[friend.id];
                            const since = 'since' in friend ? (friend as { since?: Date | null }).since : null;
                            const details = [
                              count === undefined || count === null ? null : count === 0 ? 'No recipes yet' : `${count} ${count === 1 ? 'recipe' : 'recipes'}`,
                              since ? `Friends since ${since.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}` : null,
                            ].filter(Boolean).join(' · ');
                            return (
                              <li key={friend.id} className="relative flex items-center gap-1 rounded-2xl border border-spruce/10 bg-white pr-3 shadow-sm transition-colors hover:border-spruce/25 sm:pr-4">
                                <Link
                                  href={`/profile/${friend.id}`}
                                  className="group flex items-center gap-3 sm:gap-4 flex-1 min-w-0 p-4 pr-2 sm:p-5 sm:pr-2 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden"
                                >
                                  <Avatar src={friend.photoURL} name={name} size={48} />
                                  <span className="flex-1 min-w-0">
                                    <span className="block font-display font-semibold text-xl leading-tight tracking-[-0.015em] text-spruce truncate">
                                      {name}
                                    </span>
                                    <span className="block mt-0.5 min-h-5 text-sm text-moss truncate">{details}</span>
                                  </span>
                                  <span className="hidden sm:inline-flex items-center gap-1.5 text-sm font-bold text-spruce opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100">
                                    Cookbook
                                    <FiArrowRight className="w-4 h-4" aria-hidden="true" />
                                  </span>
                                </Link>
                                <div className="shrink-0">
                                  {isOwnProfile ? (
                                    <div className="relative" ref={friendMenuFor === friend.id ? friendMenuRef : undefined}>
                                      <button
                                        type="button"
                                        aria-label={`More for ${name}`}
                                        aria-haspopup="menu"
                                        aria-expanded={friendMenuFor === friend.id}
                                        onClick={() => setFriendMenuFor(friendMenuFor === friend.id ? null : friend.id)}
                                        className="w-10 h-10 rounded-full flex items-center justify-center text-moss hover:text-spruce hover:bg-spruce/5 transition-colors"
                                      >
                                        <FiMoreHorizontal className="w-5 h-5" />
                                      </button>
                                      {friendMenuFor === friend.id && (
                                        <div
                                          role="menu"
                                          className="absolute right-0 top-full mt-1 z-20 min-w-44 rounded-xl bg-white border border-spruce/10 shadow-[0_18px_40px_-18px_rgba(var(--shadow-rgb),0.45)] p-1.5"
                                        >
                                          <Link
                                            role="menuitem"
                                            href={`/profile/${friend.id}`}
                                            className="block rounded-lg px-3 py-2 text-sm font-bold text-spruce hover:bg-pistachio-soft"
                                          >
                                            View cookbook
                                          </Link>
                                          <button
                                            role="menuitem"
                                            type="button"
                                            onClick={() => { setFriendMenuFor(null); setFriendToRemove({ id: friend.id, name }); }}
                                            className="w-full text-left rounded-lg px-3 py-2 text-sm font-bold text-garden hover:bg-pistachio/50"
                                          >
                                            Remove friend
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  ) : friend.id === user?.uid ? null : (
                                  friends.some(f => f.id === friend.id) ? (
                                    <span className="text-sm text-moss px-2">Friends</span>
                                  ) : sentRequestIds.has(friend.id) || outgoingRequests.some(r => r.receiverId === friend.id) ? (
                                    <button className={pillSmall} disabled>
                                      <FiUserCheck className="w-3.5 h-3.5" aria-hidden="true" />Sent
                                    </button>
                                  ) : (
                                    <button
                                      className={pillSmall}
                                      onClick={async () => {
                                        if (userProfile?.tier === 'Free') { setShowUpgradeModal(true); return; }
                                        try {
                                          await sendFriendRequest(friend.id);
                                          setSentRequestIds(prev => new Set([...prev, friend.id]));
                                          toast.success('Friend request sent');
                                        } catch {
                                          toast.error('Failed to send friend request');
                                        }
                                      }}
                                    >
                                      <FiUserPlus className="w-3.5 h-3.5" aria-hidden="true" />Add friend
                                    </button>
                                  )
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      );
                    }
                    return (
                      <EmptyState
                        title={profile.friendsVisibility === 'private' && !isOwnProfile && !relationship?.isFriend
                          ? 'Their friends list is private.'
                          : isOwnProfile ? 'No friends yet.' : 'No friends to show.'}
                      >
                        {isOwnProfile && <p className="text-moss">Search for someone you cook with and send them a request.</p>}
                      </EmptyState>
                    );
                  })()}

                  {isOwnProfile && outgoingRequests.length > 0 && (
                    <div className="mt-12">
                      <h2 className="font-display font-semibold text-spruce text-2xl tracking-[-0.02em] mb-4">Waiting to hear back</h2>
                      <ul className="space-y-3">
                        {outgoingRequests.map(request => (
                          <li key={request.id} className="flex items-center gap-3 sm:gap-4 rounded-2xl border border-spruce/10 bg-white/40 p-4 sm:p-5">
                            <span className="relative shrink-0">
                              <Avatar src={request.receiverPhotoURL} name={request.receiverName || 'User'} size={48} />
                              <span
                                className="absolute -bottom-1.5 -right-1.5 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-garden text-white ring-2 ring-white"
                                aria-hidden="true"
                              >
                                <FiClock className="h-3 w-3" />
                              </span>
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="font-bold text-spruce truncate">{request.receiverName || 'User'}</p>
                              <p className="text-sm text-moss">Request sent</p>
                            </div>
                            <button
                              onClick={() => cancelFriendRequest(request.id)}
                              className={`shrink-0 ${pillSmall}`}
                            >
                              Cancel
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {isOwnProfile && (
                  <aside className="lg:col-span-5 min-w-0">
                    <AddFriend />
                  </aside>
                )}
              </div>
            )
          )}

          {activeTab === 'categories' && isOwnProfile && (
            <div>
              <h2 className="font-display font-semibold text-spruce text-3xl tracking-[-0.02em] mb-2">Your categories</h2>
              <p className="text-moss mb-5">These show up as options when you add or edit a recipe.</p>

              <form
                onSubmit={(e) => { e.preventDefault(); handleAddCategory(); }}
                className="mb-6 rounded-2xl border border-spruce/10 bg-pistachio-soft p-4 sm:p-5"
              >
                <label htmlFor="new-category" className="block mb-2.5 font-bold text-spruce">Add a category</label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    id="new-category"
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="Weeknight dinners, Grandma's..."
                    className="flex-1 min-w-0 bg-white border border-spruce/15 rounded-full py-3 px-5 text-spruce placeholder:text-moss/50 focus:outline-none focus:ring-2 focus:ring-garden/25 focus:border-garden transition-colors"
                  />
                  <button type="submit" className={pillInk} disabled={!newCategory.trim()}>Add category</button>
                </div>
              </form>

              {categoryCards.length > 0 ? (
                <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {categoryCards.map(cat => (
                    <CategoryCard
                      key={cat.name}
                      name={cat.name}
                      count={cat.count}
                      photo={cat.photo}
                      onRemove={() => setCategoryToRemove(cat.name)}
                      onOpen={canFilterByCategory && cat.count > 0
                        ? () => { setRecipeSearch(''); setRecipeCats([cat.key]); setActiveTab('recipes'); }
                        : undefined}
                    />
                  ))}
                </ul>
              ) : (
                <p className="text-moss">No categories yet. Add your first one above.</p>
              )}
            </div>
          )}

          {activeTab === 'notifications' && (
            <div ref={notificationsRef}>
              <div className="flex items-baseline justify-between gap-4 mb-5">
                <h2 className="font-display font-semibold text-spruce text-3xl tracking-[-0.02em]">Notifications</h2>
                {notifications.length > 0 && unreadNotificationCount > 0 && (
                  <button
                    onClick={async () => {
                      await markAllNotificationsAsRead(user!.uid);
                      setUnreadNotificationCount(0);
                      setNotifications(notifications.map(n => ({ ...n, isRead: true })));
                      window.dispatchEvent(new CustomEvent('syft:notifications-read', { detail: { count: 0 } }));
                    }}
                    className="shrink-0 text-sm font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4"
                  >
                    Mark all as read
                  </button>
                )}
              </div>
              {notifications.length > 0 ? (
                <ul className="space-y-3">
                  {notifications.map(notification => (
                    <NotificationItem
                      key={notification.id}
                      notification={notification}
                      onSaved={refreshOwnData}
                      onDelete={(id) => {
                        setNotifications(prev => prev.filter(n => n.id !== id));
                        if (!notification.isRead) {
                          // Tell the navbar outside the state updater: updaters run during
                          // render, and the navbar can't be updated while this page renders.
                          const next = Math.max(0, unreadNotificationCount - 1);
                          setUnreadNotificationCount(next);
                          window.dispatchEvent(new CustomEvent('syft:notifications-read', { detail: { count: next } }));
                        }
                      }}
                    />
                  ))}
                </ul>
              ) : (
                <p className="py-10 border-t-2 border-spruce text-moss">You&apos;re all caught up.</p>
              )}
            </div>
          )}

        </motion.div>
      </div>
    </>
  );
}
