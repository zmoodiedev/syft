'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { db } from '@/app/lib/firebase';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { useAuth } from '@/app/context/AuthContext';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import UpgradeModal, { UpgradeReason } from '@/app/components/UpgradeModal';
import ConfirmModal from '@/app/components/ConfirmModal';
import { toast } from 'react-hot-toast';
import { useFriends } from '@/app/context/FriendsContext';
import { FiEdit3, FiShare2, FiLock, FiArrowLeft, FiArrowUpRight, FiCheck, FiX, FiBookmark, FiLink } from 'react-icons/fi';
import { useWakeLock } from '@/app/hooks/useWakeLock';
import { getUserRelationship, getPublicProfile } from '@/app/lib/user';
import { getUserRecipeCount, createRecipeViaApi, RecipeLimitError } from '@/app/lib/recipe';
import { TIER_FEATURES } from '@/app/lib/tiers';
import { displayAmount, scaleServings } from '@/app/lib/recipeText';
import { InkButton } from '@/app/components/editorial/ui';
import { useInApp } from '@/app/hooks/useInApp';
import { cookbookHref, forgetRecipe } from '@/app/lib/cookbook';

interface FriendItem {
  id: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface Ingredient {
  type?: 'item';
  amount: string;
  unit: string;
  item: string;
  id: string;
  groupName?: string;
}

interface SectionBlock {
  type: 'section';
  id: string;
  label: string;
}

interface Instruction {
  type?: 'item';
  text: string;
  id: string;
  groupName?: string;
}

type IngredientEntry = Ingredient | SectionBlock;
type InstructionEntry = Instruction | SectionBlock;

interface Recipe {
  id: string;
  name: string;
  servings?: string;
  prepTime: string;
  cookTime: string;
  ingredients: IngredientEntry[];
  instructions: InstructionEntry[] | string[];
  categories?: string[];
  imageUrl?: string;
  userId: string;
  sourceUrl?: string;
  originalRecipeId?: string;
  originalCreator?: string;
  originalCreatorName?: string;
  visibility?: string;
  locked?: boolean;
}

const SCALES = [0.5, 1, 2, 3] as const;
const scaleLabel = (f: number) => (f === 0.5 ? '½×' : `${f}×`);

const pillInk =
  'inline-flex items-center justify-center gap-2 rounded-full bg-garden text-white px-5 py-2.5 font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] transition-all duration-300 enabled:hover:-translate-y-0.5 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden';
const pillOutline =
  'inline-flex items-center justify-center gap-2 rounded-full border-2 border-spruce/20 text-spruce px-4 sm:px-5 py-2 font-bold transition-colors hover:border-spruce/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden';

const hostOf = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return null; }
};

function normaliseIngredients(raw: IngredientEntry[]): IngredientEntry[] {
  if (!raw || raw.length === 0) return [];
  if (raw.some(e => e.type === 'section' || (e as Ingredient).type === 'item')) return raw;
  const result: IngredientEntry[] = [];
  let lastGroup = '';
  for (const entry of raw as Ingredient[]) {
    const group = entry.groupName?.trim() || '';
    if (group && group !== lastGroup) result.push({ type: 'section', id: `s-${group}`, label: group });
    lastGroup = group;
    result.push(entry);
  }
  return result;
}

function normaliseInstructions(raw: InstructionEntry[] | string[]): InstructionEntry[] {
  if (!raw || raw.length === 0) return [];
  if (typeof raw[0] === 'string') {
    return (raw as string[]).map((text, i) => ({ type: 'item' as const, text, id: `step-${i}` }));
  }
  const entries = raw as InstructionEntry[];
  if (entries.some(e => e.type === 'section' || (e as Instruction).type === 'item')) return entries;
  const result: InstructionEntry[] = [];
  let lastGroup = '';
  for (const entry of entries as Instruction[]) {
    const group = entry.groupName?.trim() || '';
    if (group && group !== lastGroup) result.push({ type: 'section', id: `s-${group}`, label: group });
    lastGroup = group;
    result.push(entry);
  }
  return result;
}

function Message({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="container mx-auto max-w-7xl px-6 pt-16 pb-24 min-h-[60vh]">
      <div className="max-w-md">
        <h1 className="font-display font-semibold text-spruce text-[clamp(2.25rem,4vw,3rem)] leading-[1] tracking-[-0.03em] mb-4 text-balance">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export default function RecipeDetail() {
  const params = useParams();
  const slug = typeof params.slug === 'string' ? params.slug : params.slug?.[0];
  const { user, loading: authLoading, userProfile } = useAuth();
  const { friends, shareRecipeWithFriend } = useFriends();
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [makingLink, setMakingLink] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<UpgradeReason>('recipe_sharing');
  const inApp = useInApp();
  const openUpgrade = (reason: UpgradeReason) => { setUpgradeReason(reason); setShowUpgradeModal(true); };
  // The photo URL that failed to load, so a broken image shows a placeholder instead.
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const [recipeOwnerInfo, setRecipeOwnerInfo] = useState<{
    displayName: string | null;
    recipeVisibility: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredFriends, setFilteredFriends] = useState<FriendItem[]>([]);
  const [shareFrequency, setShareFrequency] = useState<Record<string, number>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [needsAuthentication, setNeedsAuthentication] = useState(false);

  const { isActive: wakeLockActive, isSupported: wakeLockSupported, toggle: toggleWakeLock } = useWakeLock();

  // Cooking aids. Local only, nothing here is saved.
  const [scale, setScale] = useState<number>(1);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [doneSteps, setDoneSteps] = useState<Set<string>>(new Set());
  const toggleIn = (set: Set<string>, key: string) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  };

  useEffect(() => {
    if (!isShareModalOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setIsShareModalOpen(false); setSearchQuery(''); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isShareModalOpen]);

  useEffect(() => {
    if (authLoading) return;



    const fetchRecipe = async () => {
      if (!slug) return;
      try {
        setLoading(true);
        const recipeRef = doc(db, 'recipes', slug);
        let recipeSnap;
        try {
          recipeSnap = await getDoc(recipeRef);
          if (recipeSnap.exists()) {
            const recipeData = { id: recipeSnap.id, ...recipeSnap.data() } as Recipe;

            const isOwner = user ? recipeData.userId === user.uid : false;

            // The owner's name, for "saved from" credit on copies. Public fields only.
            if (!isOwner && recipeData.userId) {
              getPublicProfile(recipeData.userId).then(owner => {
                if (owner) setRecipeOwnerInfo({ displayName: owner.displayName, recipeVisibility: String(recipeData.visibility ?? 'friends') });
              });
            }

            if (recipeData.visibility) {
              const visibilityStr = String(recipeData.visibility).toLowerCase();
              if (isOwner) {
                setRecipe(recipeData);
                setError('');
              } else if (visibilityStr === 'private') {
                // Private, but the owner may have sent it to this person.
                const sharedWith = (recipeData as Recipe & { sharedWith?: string[] }).sharedWith;
                if (user && Array.isArray(sharedWith) && sharedWith.includes(user.uid)) {
                  setRecipe(recipeData);
                  setError('');
                } else {
                  setError('This recipe is private');
                }
              } else if (user) {
                // 'friends' or legacy 'public' — require friendship
                const relationshipData = await getUserRelationship(user.uid, recipeData.userId);
                if (!relationshipData.isFriend) {
                  setError('This recipe is only visible to friends of the owner');
                } else {
                  setRecipe(recipeData);
                  setError('');
                }
              } else {
                setError('Sign in to view this recipe');
              }
              setLoading(false);
              return;
            }

            // No visibility set: only the owner can read these (see the Firestore rules).
            if (isOwner) {
              setRecipe(recipeData);
              setError('');
            } else {
              setError('This recipe is private');
              if (!user) setNeedsAuthentication(true);
            }
          } else {
            setError('Recipe not found');
          }
        } catch (error) {
          console.error('Firebase error when fetching recipe:', error);
          if (!user) {
            setNeedsAuthentication(true);
            setLoading(false);
            return;
          }
        }
      } catch (err) {
        console.error('Error fetching recipe:', err);
        setError('Error loading recipe. You may need to log in to view this recipe.');
        if (!user) setNeedsAuthentication(true);
      } finally {
        setLoading(false);
      }
    };

    fetchRecipe();
  }, [slug, user, authLoading]);

  useEffect(() => {
    if (!user) return;
    getDocs(query(collection(db, 'sharedRecipes'), where('senderId', '==', user.uid)))
      .then(snap => {
        const counts: Record<string, number> = {};
        // Already has a link? Show it, so it can be copied again or turned off.
        const link = snap.docs.find(d => d.data().kind === 'link' && d.data().recipeId === slug);
        setShareUrl(link ? `${window.location.origin}/recipes/shared/${link.id}` : null);
        snap.docs.forEach(d => {
          const id = d.data().receiverId as string;
          if (id) counts[id] = (counts[id] ?? 0) + 1;
        });
        setShareFrequency(counts);
      })
      .catch(() => {});
  }, [user, slug]);

  useEffect(() => {
    if (!friends.length) return;
    if (!searchQuery.trim()) {
      const sorted = [...(friends as FriendItem[])].sort(
        (a, b) => (shareFrequency[b.id] ?? 0) - (shareFrequency[a.id] ?? 0)
      );
      setFilteredFriends(sorted.slice(0, 3));
      return;
    }
    const q = searchQuery.toLowerCase().trim();
    const filtered = (friends as FriendItem[]).filter(friend =>
      (friend.displayName?.toLowerCase() || '').includes(q) ||
      (friend.email?.toLowerCase() || '').includes(q)
    ).slice(0, 3);
    setFilteredFriends(filtered);
  }, [searchQuery, friends, shareFrequency]);

  const handleDelete = async () => {
    if (!user || !recipe || !slug) return;
    setIsDeleting(true);
    try {
      // The server deletes the recipe, its shares, and its photo unless a saved copy still uses it.
      const token = await user.getIdToken();
      const res = await fetch('/api/recipes/delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ recipeId: slug }),
      });
      if (!res.ok) throw new Error('Failed to delete recipe');
      setShowDeleteConfirm(false);
      toast.success('Recipe deleted');
      forgetRecipe(String(slug));
      router.push('/recipes');
    } catch (error) {
      console.error('Error deleting recipe:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete recipe');
    } finally {
      setIsDeleting(false);
    }
  };

  const isOwner = user && recipe && user.uid === recipe.userId;

  const handleShareRecipe = async (friendId: string) => {
    if (!recipe) return;
    try {
      await shareRecipeWithFriend(recipe.id, recipe.name, recipe.imageUrl, friendId);
      setShareFrequency(prev => ({ ...prev, [friendId]: (prev[friendId] ?? 0) + 1 }));
      toast.success('Sent');
      setIsShareModalOpen(false);
      setSearchQuery('');
    } catch (error: unknown) {
      console.error('Error sharing recipe in component:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      toast.error(`Failed to share recipe: ${errorMessage}`);
    }
  };

  const handleSaveRecipe = async () => {
    if (!user || !recipe) return;
    setIsSaving(true);
    try {
      const tier = userProfile?.tier ?? 'Free';
      const limit = TIER_FEATURES[tier as keyof typeof TIER_FEATURES]?.maxRecipes ?? 15;
      const count = await getUserRecipeCount(user.uid);
      if (count >= limit) {
        toast.error(`You've reached the ${limit}-recipe limit on the ${tier} plan.${inApp ? ' You can get Pro on the Syft website.' : ' Upgrade to Pro for unlimited recipes.'}`);
        setIsSaving(false);
        return;
      }

      // The copy is yours: drop the original's id, who it was sent to, its lock and its
      // categories (theirs aren't yours; the copy starts unfiled).
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id, sharedWith, locked, ...recipeWithoutId } = recipe as typeof recipe & { sharedWith?: string[] };
      const newId = await createRecipeViaApi(user, {
        ...recipeWithoutId,
        categories: [],
        originalRecipeId: id,
        originalCreator: recipe.userId,
        originalCreatorName: recipeOwnerInfo?.displayName || 'Unknown user',
      });
      toast.success('Saved to your cookbook');
      router.push(`/recipes/${newId}`);
    } catch (error) {
      if (error instanceof RecipeLimitError) {
        openUpgrade('recipe_limit');
        return;
      }
      console.error('Error saving recipe:', error);
      toast.error('Failed to save recipe to your collection');
    } finally {
      setIsSaving(false);
    }
  };

  const isFree = userProfile?.tier === 'Free';
  const openShare = () => {
    // On Free there's nothing to share with, but a link made on Pro can still be turned off.
    if (isFree && !shareUrl) openUpgrade('recipe_sharing');
    else setIsShareModalOpen(true);
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Link copied');
    } catch {
      // Some browsers block the clipboard after a network wait. The link stays in the box to copy by hand.
      toast('Copy the link from the box');
    }
  };

  // Owners can make a public link: anyone with it sees the recipe, even without Syft.
  const makeShareLink = async () => {
    if (!user || !recipe) return;
    setMakingLink(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ recipeId: recipe.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.id) throw new Error(data.error || 'No link');
      const url = `${window.location.origin}/recipes/shared/${data.id}`;
      setShareUrl(url);
      await copyText(url);
    } catch (error) {
      console.error('Error making share link:', error);
      toast.error('The link didn’t work. Try again.');
    } finally {
      setMakingLink(false);
    }
  };

  const turnOffLink = async () => {
    if (!user || !recipe) return;
    setMakingLink(true);
    try {
      const res = await fetch('/api/share', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ recipeId: recipe.id }),
      });
      if (!res.ok) throw new Error('Link still on');
      setShareUrl(null);
      toast.success('Link turned off');
      if (isFree) setIsShareModalOpen(false);
    } catch (error) {
      console.error('Error turning off share link:', error);
      toast.error('The link is still on. Try again.');
    } finally {
      setMakingLink(false);
    }
  };

  if (needsAuthentication && !user && !loading) {
    return (
      <div className="bg-mint">
        <Message title="Sign in to see this recipe.">
          <p className="text-moss mb-7">Recipes on Syft are shared between friends. Sign in to check if you have access.</p>
          <InkButton href={'/login?redirect=' + encodeURIComponent(`/recipes/${slug}`)}>Sign in</InkButton>
        </Message>
      </div>
    );
  }

  const renderIngredients = (raw: IngredientEntry[]) => {
    const entries = normaliseIngredients(raw);
    return (
      <ul>
        {entries.map((entry, i) => {
          if (entry.type === 'section') {
            return (
              <li key={entry.id || `section-${i}`} className="pt-6 first:pt-0 pb-2">
                <h3 className="font-display text-lg font-semibold text-spruce tracking-[-0.01em]">{entry.label}</h3>
              </li>
            );
          }
          const ing = entry as Ingredient;
          const key = ing.id || `ing-${i}`;
          const isChecked = checked.has(key);
          const amount = [displayAmount(ing.amount || '', scale), ing.unit].filter(Boolean).join(' ');
          return (
            <li key={key} className="border-b border-spruce/10 last:border-b-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={isChecked}
                onClick={() => setChecked(prev => toggleIn(prev, key))}
                className="w-full flex items-start gap-3 py-2.5 text-left group"
              >
                <span
                  aria-hidden="true"
                  className={`mt-[3px] w-[18px] h-[18px] shrink-0 rounded-full border-2 flex items-center justify-center transition-colors ${
                    isChecked ? 'bg-garden border-garden text-white' : 'border-spruce/25 group-hover:border-spruce/50'
                  }`}
                >
                  {isChecked && <FiCheck className="w-3 h-3" strokeWidth={3} />}
                </span>
                <span className={`leading-snug transition-colors ${isChecked ? 'text-moss/60 line-through decoration-spruce/30' : 'text-spruce/85'}`}>
                  {amount && <span className={`font-bold ${isChecked ? '' : 'text-spruce'}`}>{amount} </span>}
                  {ing.item}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  };

  const renderInstructions = (raw: InstructionEntry[] | string[]) => {
    const entries = normaliseInstructions(raw);
    let stepNum = 0;
    return (
      <ol>
        {entries.map((entry, i) => {
          if (entry.type === 'section') {
            return (
              <li key={(entry as SectionBlock).id || `section-${i}`} className="pt-10 first:pt-0 pb-3 border-b-2 border-spruce/20 mb-2">
                <h3 className="font-display text-2xl font-semibold text-spruce tracking-[-0.02em]">{(entry as SectionBlock).label}</h3>
              </li>
            );
          }
          const ins = entry as Instruction;
          stepNum++;
          const key = ins.id || `step-${i}`;
          const done = doneSteps.has(key);
          return (
            <li key={key} className="border-b border-spruce/10 last:border-b-0">
              <button
                type="button"
                aria-pressed={done}
                aria-label={`Step ${stepNum}${done ? ', done' : ''}. ${ins.text}`}
                onClick={() => setDoneSteps(prev => toggleIn(prev, key))}
                className="w-full grid grid-cols-[2.75rem_1fr] sm:grid-cols-[3.5rem_1fr] gap-2 py-6 text-left group"
              >
                <span
                  aria-hidden="true"
                  className={`font-display font-semibold text-3xl sm:text-4xl leading-none tabular-nums transition-colors ${done ? 'text-garden' : 'text-garden'}`}
                >
                  {done ? <FiCheck className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={2.5} /> : stepNum}
                </span>
                <span className={`text-lg leading-relaxed transition-opacity ${done ? 'text-moss opacity-60' : 'text-spruce/90'}`}>
                  {ins.text}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    );
  };

  const isPrivate = String(recipe?.visibility ?? '').toLowerCase() === 'private';
  const host = recipe?.sourceUrl ? hostOf(recipe.sourceUrl) : null;
  const meta = recipe
    ? ([
        recipe.prepTime && { label: 'Prep', value: recipe.prepTime },
        recipe.cookTime && { label: 'Cook', value: recipe.cookTime },
        recipe.servings && { label: 'Serves', value: scaleServings(recipe.servings, scale) },
      ].filter(Boolean) as { label: string; value: string }[])
    : [];
  const categories = recipe?.categories ? [...new Set(recipe.categories)] : [];
  const anyProgress = checked.size > 0 || doneSteps.size > 0;

  return (
    <>
    <UpgradeModal
      isOpen={showUpgradeModal}
      onClose={() => setShowUpgradeModal(false)}
      reason={upgradeReason}
    />
    <ConfirmModal
      isOpen={showDeleteConfirm}
      onClose={() => setShowDeleteConfirm(false)}
      onConfirm={handleDelete}
      title="Delete this recipe?"
      message="It's gone for good, along with any links you've shared to it. Copies friends saved stay with them."
      confirmLabel="Delete"
      loading={isDeleting}
    />
    <div className="min-h-screen bg-mint">
      {loading ? (
        <div className="container mx-auto max-w-7xl px-6 pt-12 pb-24" aria-busy="true">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="h-16 w-4/5 rounded-xl bg-spruce/10 animate-pulse" />
              <div className="h-16 w-1/2 rounded-xl bg-spruce/10 animate-pulse" />
              <div className="h-20 w-full rounded-xl bg-spruce/10 animate-pulse mt-8" />
            </div>
            <div className="lg:col-span-5 aspect-[4/3] rounded-[6px] bg-spruce/10 animate-pulse" />
          </div>
        </div>
      ) : error ? (
        <Message title={error.endsWith('.') ? error : `${error}.`}>
          <Link href={cookbookHref(user?.uid)} className="inline-flex items-center gap-1.5 font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4">
            Back to my recipes
          </Link>
        </Message>
      ) : recipe ? (
        <article>
          {/* Masthead */}
          <header className="container mx-auto max-w-7xl px-6 pt-8 sm:pt-10 pb-12 lg:pb-16">
            {user && (
              <Link href={cookbookHref(user?.uid)} className="inline-flex items-center gap-1.5 text-sm font-bold text-moss hover:text-spruce transition-colors">
                <FiArrowLeft className="w-4 h-4" aria-hidden="true" />
                My recipes
              </Link>
            )}

            <div className={`mt-6 grid grid-cols-1 gap-10 lg:gap-14 items-center ${recipe.imageUrl ? 'lg:grid-cols-12' : ''}`}>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className={`min-w-0 ${recipe.imageUrl ? 'lg:col-span-7' : 'max-w-4xl'}`}
              >
                <h1 className="font-display font-semibold text-spruce text-[clamp(2.5rem,6vw,5rem)] leading-[0.95] tracking-[-0.035em] text-balance break-words">
                  {recipe.name}
                </h1>

                {(recipe.originalCreatorName || (!isOwner && recipeOwnerInfo?.displayName) || (isOwner && isPrivate)) && (
                  <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-moss">
                    {recipe.originalCreatorName && <span>Saved from {recipe.originalCreatorName}</span>}
                    {!isOwner && recipeOwnerInfo?.displayName && <span>By {recipeOwnerInfo.displayName}</span>}
                    {isOwner && isPrivate && (
                      <span className="inline-flex items-center gap-1.5">
                        <FiLock className="w-3.5 h-3.5" aria-hidden="true" />
                        Only you can see this
                      </span>
                    )}
                  </p>
                )}

                {meta.length > 0 && (
                  <dl className="mt-8 grid border-t-2 border-spruce border-b border-b-spruce/15" style={{ gridTemplateColumns: `repeat(${meta.length}, minmax(0, 1fr))` }}>
                    {meta.map((m, i) => (
                      <div key={m.label} className={`py-4 ${i > 0 ? 'pl-4 sm:pl-6 border-l border-spruce/15' : ''}`}>
                        <dt className="text-sm text-moss">{m.label}</dt>
                        <dd className="mt-1 font-display text-xl sm:text-2xl font-semibold text-spruce leading-tight break-words">{m.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}

                <div className="mt-8 flex flex-wrap items-center gap-2 sm:gap-3">
                  {!isOwner && user && (
                    <button onClick={handleSaveRecipe} disabled={isSaving} className={pillInk}>
                      <FiBookmark className="w-4 h-4" aria-hidden="true" />
                      {isSaving ? 'Saving...' : 'Save to my cookbook'}
                    </button>
                  )}
                  {isOwner && !recipe.locked && (
                    <Link href={`/recipes/edit/${recipe.id}`} className={pillOutline}>
                      <FiEdit3 className="w-4 h-4" aria-hidden="true" />
                      Edit
                    </Link>
                  )}
                  {user && (
                    <button onClick={openShare} className={pillOutline}>
                      <FiShare2 className="w-4 h-4" aria-hidden="true" />
                      Send to a friend
                    </button>
                  )}
                  {isOwner && !recipe.locked && (
                    <button onClick={() => setShowDeleteConfirm(true)} className="px-2 sm:px-3 py-2 font-bold text-moss hover:text-paprika-deep transition-colors">
                      Delete
                    </button>
                  )}
                </div>

                {(host || categories.length > 0) && (
                  <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-moss">
                    {categories.length > 0 && <span>Filed under {categories.join(', ')}</span>}
                    {host && (
                      <a
                        href={recipe.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4"
                      >
                        Original on {host}
                        <FiArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </p>
                )}
              </motion.div>

              {recipe.imageUrl && (
                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.1 }}
                  className="lg:col-span-5 relative order-first lg:order-none max-w-md lg:max-w-none"
                >
                  <div className="relative rotate-[1.5deg] bg-white p-2.5 sm:p-3 rounded-[6px] border border-spruce/10 shadow-[0_40px_80px_-36px_rgba(var(--shadow-rgb),0.55)]">
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 -rotate-2 w-24 h-6 bg-pistachio border border-garden/20 z-10" aria-hidden="true" />
                    <div className="relative aspect-[4/3] lg:aspect-[4/5] overflow-hidden rounded-[3px] bg-pistachio-soft">
                      {failedImage === recipe.imageUrl ? (
                        <div role="img" aria-label={`${recipe.name}, photo unavailable`} className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                          <span className="font-display font-semibold text-garden/40 text-[clamp(6rem,14vw,10rem)] leading-none" aria-hidden="true">
                            {recipe.name.charAt(0).toUpperCase()}
                          </span>
                          <span className="text-sm text-moss" aria-hidden="true">Photo unavailable</span>
                        </div>
                      ) : (
                        <Image
                          src={recipe.imageUrl}
                          alt={recipe.name}
                          fill
                          sizes="(min-width: 1024px) 40vw, 100vw"
                          priority
                          className="object-cover"
                          unoptimized={!recipe.imageUrl.includes('res.cloudinary.com')}
                          onError={() => setFailedImage(recipe.imageUrl ?? null)}
                        />
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          </header>

          {isOwner && recipe.locked && (
            <div className="container mx-auto max-w-7xl px-6 mb-10">
              <div role="status" className="rounded-xl border-l-4 border-garden bg-pistachio/50 px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
                <div className="flex-1">
                  <p className="font-bold text-spruce">This recipe is read-only.</p>
                  <p className="mt-0.5 text-sm text-spruce/80">
                    You have more than {TIER_FEATURES['Free'].maxRecipes} recipes and Pro has ended.{inApp ? ' You can restart it on the Syft website.' : ' Upgrade to edit, delete or add recipes again.'}
                  </p>
                </div>
                {!inApp && <button onClick={() => openUpgrade('reactivate')} className={`${pillInk} shrink-0 self-start sm:self-auto`}>Upgrade</button>}
              </div>
            </div>
          )}

          {/* The recipe */}
          <div className="border-t-2 border-spruce">
            <div className="container mx-auto max-w-7xl px-6 pt-12 pb-24 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14">

              <aside className="lg:col-span-4 min-w-0">
                <div className="lg:sticky lg:top-6 rounded-[6px] bg-pistachio-soft border border-spruce/10 p-5 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 mb-5">
                    <h2 className="font-display font-semibold text-spruce text-[1.75rem] leading-none tracking-[-0.02em]">Ingredients</h2>
                    <div role="group" aria-label="Scale the recipe" className="flex items-center rounded-full bg-mint border border-spruce/10 p-0.5">
                      {SCALES.map(f => (
                        <button
                          key={f}
                          type="button"
                          aria-pressed={scale === f}
                          onClick={() => setScale(f)}
                          className={`min-w-8 sm:min-w-9 px-1.5 sm:px-2 py-1 rounded-full text-sm font-bold tabular-nums transition-colors ${
                            scale === f ? 'bg-garden text-white' : 'text-moss hover:text-spruce'
                          }`}
                        >
                          {scaleLabel(f)}
                        </button>
                      ))}
                    </div>
                  </div>
                  {renderIngredients(recipe.ingredients)}
                  <p className="mt-5 text-sm text-moss">
                    {scale !== 1 ? `Amounts shown at ${scaleLabel(scale)}. ` : ''}Tap an ingredient to tick it off.
                  </p>
                </div>
              </aside>

              <section className="lg:col-span-8 min-w-0" aria-labelledby="method-h">
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pb-4 border-b-2 border-spruce">
                  <h2 id="method-h" className="font-display font-semibold text-spruce text-[1.75rem] leading-none tracking-[-0.02em]">Method</h2>
                  <div className="flex items-center gap-5 text-sm">
                    {anyProgress && (
                      <button
                        type="button"
                        onClick={() => { setChecked(new Set()); setDoneSteps(new Set()); }}
                        className="font-bold text-moss hover:text-spruce transition-colors"
                      >
                        Start over
                      </button>
                    )}
                    {wakeLockSupported && (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={wakeLockActive}
                        onClick={toggleWakeLock}
                        className="inline-flex items-center gap-2.5 font-bold text-spruce"
                      >
                        <span
                          aria-hidden="true"
                          className={`relative w-10 h-6 rounded-full transition-colors ${wakeLockActive ? 'bg-garden' : 'bg-spruce/20'}`}
                        >
                          <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${wakeLockActive ? 'translate-x-4' : ''}`} />
                        </span>
                        Keep screen on
                      </button>
                    )}
                  </div>
                </div>
                {renderInstructions(recipe.instructions)}
                <p className="mt-6 text-sm text-moss">Tap a step to mark it done.</p>
              </section>
            </div>
          </div>
        </article>
      ) : (
        <Message title="Recipe not found.">
          <Link href={cookbookHref(user?.uid)} className="inline-flex items-center gap-1.5 font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4">
            Back to my recipes
          </Link>
        </Message>
      )}

      {isShareModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-spruce/50 flex items-end sm:items-center justify-center sm:p-4"
          onClick={e => { if (e.target === e.currentTarget) { setIsShareModalOpen(false); setSearchQuery(''); } }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="share-h" className="bg-mint w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 shadow-2xl">
            <div className="flex items-start justify-between gap-4 mb-2">
              <h2 id="share-h" className="font-display font-semibold text-spruce text-2xl tracking-[-0.02em]">{isOwner ? 'Share this recipe' : 'Send to a friend'}</h2>
              <button
                onClick={() => { setIsShareModalOpen(false); setSearchQuery(''); }}
                aria-label="Close"
                className="-mt-1 -mr-2 w-9 h-9 rounded-full flex items-center justify-center text-moss hover:text-spruce hover:bg-spruce/5"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>
            {isOwner && (
              <div className="mt-3 mb-6 rounded-2xl bg-white border border-spruce/10 p-4">
                <p className="font-bold text-spruce">Share a link</p>
                <p className="mt-0.5 text-sm text-moss">
                  Anyone with it can see this recipe, even without Syft.{isPrivate ? ' That includes this private one.' : ''}
                </p>
                {shareUrl ? (
                  <>
                  <div className="mt-3 flex items-center gap-2">
                    <label htmlFor="share-url" className="sr-only">Share link</label>
                    <input
                      id="share-url"
                      readOnly
                      value={shareUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="flex-1 min-w-0 bg-mint border border-spruce/15 rounded-full py-2 px-4 text-sm text-spruce focus:outline-none focus:ring-2 focus:ring-garden/25"
                    />
                    <button onClick={() => copyText(shareUrl)} className="shrink-0 rounded-full bg-garden text-white px-4 py-2 text-sm font-bold">
                      Copy
                    </button>
                  </div>
                  <button
                    onClick={turnOffLink}
                    disabled={makingLink}
                    className="mt-2 py-1 text-sm font-bold text-paprika-deep hover:underline disabled:opacity-60"
                  >
                    Turn off link
                  </button>
                  </>
                ) : (
                  <button
                    onClick={makeShareLink}
                    disabled={makingLink}
                    className="mt-3 inline-flex items-center gap-2 rounded-full bg-garden text-white px-4 py-2 text-sm font-bold transition-transform enabled:hover:-translate-y-0.5 disabled:opacity-60"
                  >
                    <FiLink className="w-4 h-4" aria-hidden="true" />
                    {makingLink ? 'Making a link...' : 'Copy link'}
                  </button>
                )}
              </div>
            )}

            {!isFree && (<>
            {isOwner && <p className="font-bold text-spruce">Or send it to a friend</p>}
            <p className="text-sm text-moss mb-5">They&apos;ll get a notification and can save it to their cookbook.</p>

            <label htmlFor="share-search" className="sr-only">Search friends</label>
            <input
              id="share-search"
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your friends"
              className="w-full bg-white border border-spruce/15 rounded-full py-3 px-5 text-spruce placeholder:text-moss/50 focus:outline-none focus:ring-2 focus:ring-garden/25 focus:border-garden transition-colors mb-4"
            />

            <ul className="max-h-64 overflow-y-auto border-t border-spruce/15">
              {filteredFriends.length > 0 ? (
                filteredFriends.map(friend => (
                  <li key={friend.id} className="flex items-center gap-3 py-3 border-b border-spruce/15">
                    <span className="w-10 h-10 rounded-full bg-pistachio/70 flex items-center justify-center overflow-hidden shrink-0">
                      {friend.photoURL ? (
                        <Image src={friend.photoURL} alt="" width={40} height={40} className="object-cover h-full w-full" />
                      ) : (
                        <span className="font-display font-semibold text-garden">{friend.displayName?.charAt(0).toUpperCase() || '?'}</span>
                      )}
                    </span>
                    <span className="flex-1 min-w-0 font-bold text-spruce truncate">{friend.displayName || 'Unknown user'}</span>
                    <button
                      onClick={() => handleShareRecipe(friend.id)}
                      className="shrink-0 rounded-full bg-garden text-white px-4 py-1.5 text-sm font-bold transition-transform hover:-translate-y-0.5"
                    >
                      Send
                    </button>
                  </li>
                ))
              ) : (
                <li className="py-8 text-center text-moss">
                  {searchQuery ? 'No friends match that.' : 'No friends to send it to yet.'}
                </li>
              )}
            </ul>
            {friends.length > 3 && !searchQuery && (
              <p className="mt-3 text-sm text-moss">Showing the friends you send to most. Search to find the other {friends.length - 3}.</p>
            )}
            </>)}
          </div>
        </div>
      )}
    </div>
    </>
  );
}
