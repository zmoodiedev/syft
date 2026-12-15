'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useAuth } from '@/app/context/AuthContext';
import { db } from '@/app/lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import RecipeCard from '@/app/components/RecipeCard';
import RecipeListItem from '@/app/components/RecipeListItem';
import ProtectedRoute from '@/app/components/ProtectedRoute';
import { FiGrid, FiList, FiSearch, FiX, FiPlus, FiChevronDown } from 'react-icons/fi';
import { TIER_FEATURES } from '@/app/lib/tiers';
import { totalMinutes } from '@/app/lib/recipeMeta';
import RecipeLimitBanner from '@/app/components/RecipeLimitBanner';
import LapsedBanner from '@/app/components/LapsedBanner';
import UpgradeModal, { UpgradeReason } from '@/app/components/UpgradeModal';
import { InkButton } from '@/app/components/editorial/ui';

/** How many recipes to draw at a time. The whole cookbook is loaded; this only limits rendering. */
const BATCH = 24;

type SortId = 'newest' | 'az' | 'quickest';
type ViewId = 'cards' | 'list';

const SORTS: { id: SortId; label: string }[] = [
  { id: 'newest', label: 'Newest' },
  { id: 'az', label: 'A to Z' },
  { id: 'quickest', label: 'Quickest' },
];

interface Recipe {
  id: string;
  name: string;
  servings?: string;
  prepTime: string;
  cookTime: string;
  createdAt?: Date;
  categories: string[];
  imageUrl?: string;
  userId: string;
  visibility?: string;
  locked?: boolean;
  /** Lowercased name, categories and ingredients, for search. */
  haystack: string;
}

function buildHaystack(data: Record<string, unknown>): string {
  const parts: string[] = [String(data.name ?? '')];
  if (Array.isArray(data.categories)) parts.push(...data.categories.map(String));
  if (Array.isArray(data.ingredients)) {
    for (const ing of data.ingredients as Record<string, unknown>[]) {
      if (ing && typeof ing === 'object' && ing.type !== 'section' && typeof ing.item === 'string') parts.push(ing.item);
    }
  }
  return parts.join(' \n ').toLowerCase();
}

const skeletonCard = (
  <div className="animate-pulse">
    <div className="aspect-[4/3] rounded-[6px] bg-cast-iron/10" />
    <div className="mt-3 h-5 rounded-full bg-cast-iron/10 w-3/4" />
    <div className="mt-2 h-3.5 rounded-full bg-cast-iron/10 w-2/5" />
  </div>
);

const skeletonRow = (
  <div className="flex items-center gap-4 py-3 border-b border-cast-iron/15 animate-pulse">
    <div className="w-16 h-16 rounded-[5px] bg-cast-iron/10 shrink-0" />
    <div className="flex-1 space-y-2">
      <div className="h-5 rounded-full bg-cast-iron/10 w-2/3" />
      <div className="h-3.5 rounded-full bg-cast-iron/10 w-1/3" />
    </div>
  </div>
);

export default function RecipesPage() {
  const { user, userProfile } = useAuth();
  const router = useRouter();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<UpgradeReason>('recipe_limit');
  const openUpgrade = (reason: UpgradeReason) => { setUpgradeReason(reason); setShowUpgradeModal(true); };
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortId>('newest');
  const [view, setView] = useState<ViewId>('cards');
  const [shown, setShown] = useState(BATCH);
  const searchRef = useRef<HTMLInputElement>(null);
  const loaderRef = useRef<HTMLDivElement>(null);

  // Remember view and sort. Phones start in list view.
  useEffect(() => {
    const v = localStorage.getItem('syft:recipes-view');
    const s = localStorage.getItem('syft:recipes-sort');
    setView(v === 'cards' || v === 'list' ? v : window.innerWidth < 768 ? 'list' : 'cards');
    if (s === 'newest' || s === 'az' || s === 'quickest') setSort(s);
  }, []);
  const chooseView = (v: ViewId) => { setView(v); localStorage.setItem('syft:recipes-view', v); };
  const chooseSort = (s: SortId) => { setSort(s); localStorage.setItem('syft:recipes-sort', s); };

  // Load the whole cookbook once so search, filters and sorting cover every recipe.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDocs(query(collection(db, 'recipes'), where('userId', '==', user.uid)));
        if (cancelled) return;
        setRecipes(snap.docs.map(d => {
          const data = d.data();
          return {
            id: d.id,
            name: data.name ?? 'Untitled',
            servings: data.servings,
            prepTime: data.prepTime ?? '',
            cookTime: data.cookTime ?? '',
            createdAt: data.createdAt?.toDate?.(),
            categories: Array.isArray(data.categories) ? data.categories : [],
            imageUrl: data.imageUrl,
            userId: data.userId,
            visibility: data.visibility,
            locked: data.locked,
            haystack: buildHaystack(data),
          };
        }));
      } catch (error) {
        console.error('Error fetching recipes:', error);
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  // "/" jumps to search, Escape clears it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable;
      if (e.key === '/' && !typing) { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Categories are matched without caring about capitals, so "snack" and "Snack" are one.
  // Each shows under its most-used spelling.
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const spellings = new Map<string, Map<string, number>>();
    for (const r of recipes) {
      for (const key of new Set(r.categories.map(c => c.toLowerCase()))) counts.set(key, (counts.get(key) ?? 0) + 1);
      for (const c of r.categories) {
        const m = spellings.get(c.toLowerCase()) ?? new Map<string, number>();
        m.set(c, (m.get(c) ?? 0) + 1);
        spellings.set(c.toLowerCase(), m);
      }
    }
    const label = (key: string) => [...(spellings.get(key) ?? new Map()).entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? key;
    return [...counts.entries()]
      .map(([key, n]) => [key, label(key), n] as const)
      .sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1]));
  }, [recipes]);

  const results = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const list = recipes.filter(r =>
      (selected.length === 0 || r.categories.some(c => selected.includes(c.toLowerCase()))) &&
      words.every(w => r.haystack.includes(w))
    );
    const byName = (a: Recipe, b: Recipe) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    if (sort === 'az') return list.sort(byName);
    if (sort === 'quickest') {
      return list.sort((a, b) => {
        const ta = totalMinutes(a.prepTime, a.cookTime) ?? Infinity;
        const tb = totalMinutes(b.prepTime, b.cookTime) ?? Infinity;
        return ta - tb || byName(a, b);
      });
    }
    return list.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0) || byName(a, b));
  }, [recipes, selected, search, sort]);

  // New search or filter: start from the top again.
  useEffect(() => { setShown(BATCH); }, [search, selected, sort]);

  // Draw more as the end comes into view.
  const hasMore = shown < results.length;
  useEffect(() => {
    const el = loaderRef.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setShown(n => n + BATCH);
    }, { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, results.length]);

  const visible = results.slice(0, shown);
  const filtering = search.trim() !== '' || selected.length > 0;
  const total = recipes.length;

  const toggleCategory = (c: string) =>
    setSelected(prev => (prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]));
  const clearAll = () => { setSearch(''); setSelected([]); };

  const addRecipe = () => {
    const atLimit = userProfile?.tier === 'Free' && total >= TIER_FEATURES['Free'].maxRecipes;
    if (atLimit) openUpgrade('recipe_limit');
    else router.push('/add-recipe');
  };

  // In list view sorted A to Z, group rows under their first letter.
  const letterGroups = useMemo(() => {
    if (view !== 'list' || sort !== 'az') return null;
    const groups: [string, Recipe[]][] = [];
    for (const r of visible) {
      const ch = r.name.trim().charAt(0).toUpperCase();
      const letter = /[A-Z]/.test(ch) ? ch : '#';
      const last = groups[groups.length - 1];
      if (last && last[0] === letter) last[1].push(r);
      else groups.push([letter, [r]]);
    }
    return groups;
  }, [view, sort, visible]);

  const chip = (active: boolean) =>
    `shrink-0 inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-1.5 text-sm font-bold transition-colors ${
      active ? 'bg-cast-iron border-cast-iron text-cream' : 'bg-eggshell border-cast-iron/15 text-cast-iron hover:border-cast-iron/40'
    }`;

  return (
    <ProtectedRoute>
      <UpgradeModal isOpen={showUpgradeModal} onClose={() => setShowUpgradeModal(false)} reason={upgradeReason} />
      <div className="min-h-screen bg-eggshell">
        <div className="container mx-auto max-w-7xl px-6 pt-10 sm:pt-14 pb-24">

          {/* Masthead */}
          <motion.header
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="flex flex-col gap-5 mb-8"
          >
            <div>
              <h1 className="font-display font-semibold text-cast-iron text-[clamp(2.75rem,6vw,4.75rem)] leading-[0.95] tracking-[-0.04em]">
                My recipes.
              </h1>
              <p className="mt-3 text-steel min-h-6" aria-live="polite">
                {loading ? '' : total === 0 ? 'Nothing saved yet.'
                  : filtering ? `${results.length} of ${total} ${total === 1 ? 'recipe' : 'recipes'}`
                  : `${total} ${total === 1 ? 'recipe' : 'recipes'} in your cookbook`}
              </p>
            </div>
            <button
              onClick={addRecipe}
              className="md:hidden self-start inline-flex items-center gap-2 rounded-full bg-cast-iron text-cream pl-2 pr-5 py-2 font-bold shadow-[0_14px_30px_-12px_rgba(44,26,14,0.55)] transition-all duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tomato"
            >
              <span className="w-6 h-6 rounded-full bg-tomato flex items-center justify-center"><FiPlus className="w-4 h-4" aria-hidden="true" /></span>
              Add a recipe
            </button>
          </motion.header>

          {userProfile?.tier === 'Free' && userProfile?.subscriptionLapsedAt ? (
            <LapsedBanner lockedCount={recipes.filter(r => r.locked).length} onReactivateClick={() => openUpgrade('reactivate')} />
          ) : userProfile?.tier === 'Free' ? (
            <RecipeLimitBanner count={total} limit={TIER_FEATURES['Free'].maxRecipes} onUpgradeClick={() => openUpgrade(total >= TIER_FEATURES['Free'].maxRecipes ? 'recipe_limit' : 'upgrade')} />
          ) : null}

          {(loading || total > 0) && (
            <div className="border-t-2 border-cast-iron pt-5 mb-8 space-y-4">
              {/* Search, sort, view */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[min(100%,16rem)]">
                  <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-steel" aria-hidden="true" />
                  <label htmlFor="recipe-search" className="sr-only">Search your recipes</label>
                  <input
                    ref={searchRef}
                    id="recipe-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Escape') { setSearch(''); (e.target as HTMLInputElement).blur(); } }}
                    placeholder="Search name or ingredient"
                    className="w-full bg-white border border-cast-iron/15 rounded-full py-2.5 pl-11 pr-11 text-cast-iron placeholder:text-steel/60 focus:outline-none focus:ring-2 focus:ring-light-green/25 focus:border-light-green transition-colors [&::-webkit-search-cancel-button]:appearance-none"
                  />
                  {search ? (
                    <button
                      type="button"
                      onClick={() => { setSearch(''); searchRef.current?.focus(); }}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-steel hover:text-cast-iron hover:bg-cast-iron/5"
                    >
                      <FiX className="w-4 h-4" />
                    </button>
                  ) : (
                    <kbd className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 items-center justify-center rounded-md border border-cast-iron/15 text-xs text-steel font-sans" aria-hidden="true">/</kbd>
                  )}
                </div>

                <div className="flex items-center gap-3 ml-auto">
                  <label className="sr-only" htmlFor="recipe-sort">Sort</label>
                  <div className="relative">
                    <select
                      id="recipe-sort"
                      value={sort}
                      onChange={(e) => chooseSort(e.target.value as SortId)}
                      className="appearance-none bg-white border border-cast-iron/15 rounded-full py-2.5 pl-4 pr-9 text-sm font-bold text-cast-iron focus:outline-none focus:ring-2 focus:ring-light-green/25 focus:border-light-green cursor-pointer"
                    >
                      {SORTS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                    <FiChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cast-iron" aria-hidden="true" />
                  </div>

                  <div role="group" aria-label="View" className="flex items-center rounded-full bg-white border border-cast-iron/15 p-1">
                    {([['cards', FiGrid, 'Cards'], ['list', FiList, 'List']] as const).map(([id, Icon, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={view === id}
                        onClick={() => chooseView(id)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold transition-colors ${
                          view === id ? 'bg-cast-iron text-cream' : 'text-steel hover:text-cast-iron'
                        }`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                        <span className="hidden sm:inline">{label}</span>
                        <span className="sm:hidden sr-only">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Categories */}
              {categoryCounts.length > 0 && (
                <div role="group" aria-label="Filter by category" className="-mx-6 px-6 flex gap-2 overflow-x-auto hide-scrollbar sm:flex-wrap sm:overflow-visible">
                  <button type="button" aria-pressed={selected.length === 0} onClick={() => setSelected([])} className={chip(selected.length === 0)}>
                    All
                  </button>
                  {categoryCounts.map(([key, c, n]) => {
                    const active = selected.includes(key);
                    return (
                      <button key={key} type="button" aria-pressed={active} onClick={() => toggleCategory(key)} className={chip(active)}>
                        {c}
                        <span className={`tabular-nums font-normal ${active ? 'text-cream/70' : 'text-steel'}`}>{n}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Results */}
          {loading ? (
            view === 'cards' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
                {Array.from({ length: 6 }).map((_, i) => <div key={i}>{skeletonCard}</div>)}
              </div>
            ) : (
              <div className="border-t border-cast-iron/15">{Array.from({ length: 6 }).map((_, i) => <div key={i}>{skeletonRow}</div>)}</div>
            )
          ) : loadError ? (
            <div className="max-w-md py-10">
              <h2 className="font-display font-semibold text-cast-iron text-3xl tracking-[-0.02em] mb-3">Your recipes didn&apos;t load.</h2>
              <p className="text-steel mb-6">Check your connection and try again.</p>
              <button onClick={() => window.location.reload()} className="font-bold text-cast-iron underline decoration-tomato decoration-2 underline-offset-4">Reload</button>
            </div>
          ) : total === 0 ? (
            <div className="border-t-2 border-cast-iron pt-12 max-w-lg">
              <h2 className="font-display font-semibold text-cast-iron text-4xl tracking-[-0.03em] mb-3">Your cookbook is empty.</h2>
              <p className="text-steel mb-8">Paste a link, snap a photo of a recipe card, or type one in. It takes about ten seconds.</p>
              <InkButton href="/add-recipe">Add your first recipe</InkButton>
            </div>
          ) : results.length === 0 ? (
            <div className="py-12 max-w-md">
              <h2 className="font-display font-semibold text-cast-iron text-3xl tracking-[-0.02em] mb-3">Nothing matches.</h2>
              <p className="text-steel mb-6">
                {search.trim() ? <>No recipe mentions &ldquo;{search.trim()}&rdquo;{selected.length > 0 ? ' in those categories' : ''}.</> : 'No recipes in those categories.'}
              </p>
              <button onClick={clearAll} className="font-bold text-cast-iron underline decoration-tomato decoration-2 underline-offset-4">
                Clear {search.trim() && selected.length > 0 ? 'search and filters' : search.trim() ? 'search' : 'filters'}
              </button>
            </div>
          ) : view === 'cards' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
              {visible.map((recipe, i) => <RecipeCard key={recipe.id} recipe={recipe} priority={i < 3} />)}
            </div>
          ) : letterGroups ? (
            <div className="space-y-8">
              {letterGroups.map(([letter, group]) => (
                <section key={letter} aria-label={letter}>
                  <h2 className="font-display font-semibold text-tomato text-2xl leading-none pb-2 border-b-2 border-cast-iron">{letter}</h2>
                  {group.map((recipe, i) => <RecipeListItem key={recipe.id} recipe={recipe} index={i} />)}
                </section>
              ))}
            </div>
          ) : (
            <div className="border-t-2 border-cast-iron">
              {visible.map((recipe, i) => <RecipeListItem key={recipe.id} recipe={recipe} index={i} />)}
            </div>
          )}

          {!loading && hasMore && (
            <div ref={loaderRef} className="pt-10 flex justify-center">
              <button
                onClick={() => setShown(n => n + BATCH)}
                className="rounded-full border-2 border-cast-iron/20 px-5 py-2 font-bold text-cast-iron hover:border-cast-iron/50 transition-colors"
              >
                Show more
              </button>
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}
