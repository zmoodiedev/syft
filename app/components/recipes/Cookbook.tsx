'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { FiChevronDown, FiGrid, FiList, FiSearch, FiX } from 'react-icons/fi';
import { TbArrowsSort } from 'react-icons/tb';
import RecipeCard from '@/app/components/RecipeCard';
import RecipeListItem from '@/app/components/RecipeListItem';
import { InkButton } from '@/app/components/editorial/ui';
import { totalMinutes } from '@/app/lib/recipeMeta';
import { filtersFromQuery, filtersToQuery, recallCookbook, rememberCookbook, type CookbookRecipe } from '@/app/lib/cookbook';

/** How many recipes to draw at a time. The whole cookbook is loaded; this only limits rendering. */
const BATCH = 24;
/** Categories shown before "more". */
const TOP_CATEGORIES = 7;

type SortId = 'newest' | 'az' | 'quickest';
type ViewId = 'cards' | 'list';

const SORTS: { id: SortId; label: string; phrase: string }[] = [
  { id: 'newest', label: 'Newest', phrase: 'newest first' },
  { id: 'az', label: 'A to Z', phrase: 'A to Z' },
  { id: 'quickest', label: 'Quickest', phrase: 'quickest first' },
];

const VIEWS = [['cards', FiGrid, 'Cards'], ['list', FiList, 'List']] as const;

const grid = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-7 sm:gap-x-6 sm:gap-y-10';
const control = 'h-12 rounded-full border border-spruce/15 bg-white text-spruce';
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden';
const textButton = `font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4 ${focusRing}`;
const messageTitle = 'font-display font-semibold text-spruce text-3xl tracking-[-0.02em] mb-3';

// Read as the page first draws, so the saved view doesn't flicker in. AuthContext never
// draws pages on the server, but guard against it anyway.
const saved = (key: string) => (typeof window === 'undefined' ? null : localStorage.getItem(key));

function savedView(): ViewId {
  const v = saved('syft:recipes-view');
  if (v === 'cards' || v === 'list') return v;
  return typeof window !== 'undefined' && window.innerWidth < 768 ? 'list' : 'cards';
}
const savedSort = (): SortId => SORTS.find(s => s.id === saved('syft:recipes-sort'))?.id ?? 'newest';

function Skeleton({ view }: { view: ViewId }) {
  return view === 'cards' ? (
    <div className={grid}>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="animate-pulse">
          <div className="aspect-square sm:aspect-[4/3] rounded-[6px] bg-spruce/10" />
          <div className="mt-3 h-5 rounded-full bg-spruce/10 w-3/4" />
          <div className="mt-2 h-3.5 rounded-full bg-spruce/10 w-2/5" />
        </div>
      ))}
    </div>
  ) : (
    <div className="border-t border-spruce/15">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 py-3 border-b border-spruce/15 animate-pulse">
          <div className="w-16 h-16 rounded-[5px] bg-spruce/10 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-5 rounded-full bg-spruce/10 w-2/3" />
            <div className="h-3.5 rounded-full bg-spruce/10 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface CookbookProps {
  uid: string;
  recipes: CookbookRecipe[];
  loading: boolean;
  loadError: boolean;
  /** A banner to show above the recipes, such as the free limit. */
  notice?: React.ReactNode;
}

/** My recipes: search, sort, filter and browse a whole cookbook. */
export default function Cookbook({ uid, recipes, loading, loadError, notice }: CookbookProps) {
  const params = useSearchParams();
  const [{ search, categories: selected }, setFilters] = useState(() => filtersFromQuery(params));
  const [sort, setSort] = useState<SortId>(savedSort);
  const [view, setView] = useState<ViewId>(savedView);
  const [allCategories, setAllCategories] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const loaderRef = useRef<HTMLDivElement>(null);

  const setSearch = (value: string) => setFilters(f => ({ ...f, search: value }));
  const setSelected = (categories: string[]) => setFilters(f => ({ ...f, categories }));
  const toggleCategory = (c: string) =>
    setSelected(selected.includes(c) ? selected.filter(x => x !== c) : [...selected, c]);
  const clearAll = () => setFilters({ search: '', categories: [] });
  const chooseView = (v: ViewId) => { setView(v); localStorage.setItem('syft:recipes-view', v); };
  const chooseSort = (s: SortId) => { setSort(s); localStorage.setItem('syft:recipes-sort', s); };

  // Keep the filters in the address. The short wait is for Safari, which limits how often it can change.
  const query = filtersToQuery({ search, categories: selected });
  const written = useRef(query);
  useEffect(() => {
    rememberCookbook(uid, { query });
    if (query === written.current) return;
    const timer = setTimeout(() => {
      written.current = query;
      window.history.replaceState(null, '', query ? `/recipes?${query}` : '/recipes');
    }, 300);
    return () => clearTimeout(timer);
  }, [uid, query]);

  // The address changed without us, such as tapping My recipes to start over: follow it.
  useEffect(() => {
    const next = filtersFromQuery(new URLSearchParams(window.location.search));
    const nextQuery = filtersToQuery(next);
    if (window.location.pathname !== '/recipes' || nextQuery === written.current) return;
    written.current = nextQuery;
    setFilters(next);
  }, [params]);

  // "/" jumps to search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable;
      if (e.key === '/' && !typing) { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Categories are matched without caring about capitals, so "snack" and "Snack" are one.
  // Each shows under its most-used spelling, most-used category first.
  const categories = useMemo(() => {
    const found = new Map<string, { count: number; spellings: Map<string, number> }>();
    for (const r of recipes) {
      for (const c of new Set(r.categories)) {
        const entry = found.get(c.toLowerCase()) ?? { count: 0, spellings: new Map() };
        entry.count++;
        entry.spellings.set(c, (entry.spellings.get(c) ?? 0) + 1);
        found.set(c.toLowerCase(), entry);
      }
    }
    return [...found.entries()]
      .map(([key, { count, spellings }]) => ({ key, count, label: [...spellings].sort((a, b) => b[1] - a[1])[0][0] }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [recipes]);
  const canCollapse = categories.length > TOP_CATEGORIES + 1;
  const shownCategories = canCollapse && !allCategories
    ? categories.filter((c, i) => i < TOP_CATEGORIES || selected.includes(c.key))
    : categories;

  const results = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const list = recipes.filter(r =>
      (selected.length === 0 || r.categories.some(c => selected.includes(c.toLowerCase()))) &&
      words.every(w => r.haystack.includes(w))
    );
    const byName = (a: CookbookRecipe, b: CookbookRecipe) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    if (sort === 'az') return list.sort(byName);
    if (sort === 'quickest') {
      const time = (r: CookbookRecipe) => totalMinutes(r.prepTime, r.cookTime) ?? Number.MAX_SAFE_INTEGER;
      return list.sort((a, b) => time(a) - time(b) || byName(a, b));
    }
    return list.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0) || byName(a, b));
  }, [recipes, selected, search, sort]);

  // How far down the list is drawn. A new search, filter or sort starts from the top again.
  const batchKey = `${sort}|${query}`;
  const [batch, setBatch] = useState(() => recallCookbook(uid).shown ?? { key: batchKey, count: BATCH });
  const shown = batch.key === batchKey ? batch.count : BATCH;
  const hasMore = shown < results.length;
  useEffect(() => { rememberCookbook(uid, { shown: { key: batchKey, count: shown } }); }, [uid, batchKey, shown]);
  useEffect(() => {
    const el = loaderRef.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setBatch({ key: batchKey, count: shown + BATCH });
    }, { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, batchKey, shown]);
  const visible = useMemo(() => results.slice(0, shown), [results, shown]);

  // In list view sorted A to Z, group rows under their first letter.
  const letterGroups = useMemo(() => {
    if (view !== 'list' || sort !== 'az') return null;
    const groups: [string, CookbookRecipe[]][] = [];
    for (const r of visible) {
      const ch = r.name.trim().charAt(0).toUpperCase();
      const letter = /[A-Z]/.test(ch) ? ch : '#';
      const last = groups[groups.length - 1];
      if (last && last[0] === letter) last[1].push(r);
      else groups.push([letter, [r]]);
    }
    return groups;
  }, [view, sort, visible]);

  const total = recipes.length;
  const filtering = search.trim() !== '' || selected.length > 0;
  const noun = total === 1 ? 'recipe' : 'recipes';
  const sortInfo = SORTS.find(s => s.id === sort)!;
  const summary = loading || loadError ? ''
    : total === 0 ? 'Nothing saved yet.'
    : filtering ? `${results.length} of ${total} ${noun}`
    : total === 1 ? '1 recipe' : `${total} ${noun}, ${sortInfo.phrase}`;

  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-4 py-2 text-sm font-bold leading-none transition-colors ${focusRing} ${
      active ? 'border-garden bg-garden text-white' : 'border-spruce/15 text-spruce hover:border-spruce/40'
    }`;
  const nextView = VIEWS.find(([id]) => id !== view)!;
  const NextViewIcon = nextView[1];

  return (
    <div className="container mx-auto max-w-7xl px-6 pt-8 sm:pt-12 pb-24">
      {/* On computers the title and controls share a row. On phones this wrapper steps aside
          (contents), so the controls can stick to the top for the whole length of the page. */}
      <div className="contents lg:flex lg:items-end lg:justify-between lg:gap-10">
        <div>
          <h1 className="font-display font-semibold text-spruce text-[clamp(2.5rem,6vw,4.25rem)] leading-[0.95] tracking-[-0.04em]">
            My recipes.
          </h1>
          <p className="mt-2 sm:mt-3 text-moss min-h-6" aria-live="polite">{summary}</p>
        </div>

        {(loading || total > 0) && (
          <div className="sticky top-0 z-20 -mx-6 px-6 py-3 bg-mint flex items-center gap-2 lg:static lg:mx-0 lg:p-0 lg:w-[34rem] lg:shrink-0">
            <div className="relative flex-1 min-w-0">
              <FiSearch className="pointer-events-none absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-moss" aria-hidden="true" />
              <label htmlFor="recipe-search" className="sr-only">Search your recipes by name or ingredient</label>
              <input
                ref={searchRef}
                id="recipe-search"
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                value={search}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Escape') setSearch('');
                  if (e.key === 'Escape' || e.key === 'Enter') e.currentTarget.blur();
                }}
                placeholder="Search recipes"
                className={`w-full ${control} pl-10 sm:pl-11 ${search ? 'pr-11' : 'pr-3'} placeholder:text-moss/70 focus:outline-none focus:ring-2 focus:ring-garden/25 focus:border-garden transition-colors [&::-webkit-search-cancel-button]:appearance-none`}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => { setSearch(''); searchRef.current?.focus(); }}
                  aria-label="Clear search"
                  className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-moss hover:text-spruce hover:bg-spruce/5 ${focusRing}`}
                >
                  <FiX className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* The real select lies invisibly over the button, so phones open their own picker. */}
            <div className={`relative shrink-0 ${control} w-12 sm:w-auto sm:px-4 flex items-center justify-center gap-2 text-sm font-bold transition-colors hover:border-spruce/40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-garden/40`}>
              <TbArrowsSort className="sm:hidden w-5 h-5" aria-hidden="true" />
              <span className="hidden sm:inline" aria-hidden="true">{sortInfo.label}</span>
              <FiChevronDown className="hidden sm:block w-4 h-4" aria-hidden="true" />
              <select
                aria-label="Sort recipes"
                value={sort}
                onChange={e => chooseSort(e.target.value as SortId)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              >
                {SORTS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>

            <button
              type="button"
              onClick={() => chooseView(nextView[0])}
              aria-label={`Show as ${nextView[2].toLowerCase()}`}
              className={`sm:hidden shrink-0 ${control} w-12 flex items-center justify-center ${focusRing}`}
            >
              <NextViewIcon className="w-5 h-5" aria-hidden="true" />
            </button>
            <div role="group" aria-label="View" className={`hidden sm:flex shrink-0 items-center p-1 ${control}`}>
              {VIEWS.map(([id, Icon, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  aria-label={label}
                  title={label}
                  onClick={() => chooseView(id)}
                  className={`h-full px-3 rounded-full flex items-center transition-colors ${focusRing} ${view === id ? 'bg-pistachio-soft text-spruce' : 'text-moss/70 hover:text-spruce'}`}
                >
                  <Icon className="w-[1.1rem] h-[1.1rem]" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {categories.length > 0 && (
        <div
          role="group"
          aria-label="Filter by category"
          className={`-mx-6 px-6 mt-1 lg:mt-8 flex gap-2 sm:flex-wrap ${allCategories ? 'flex-wrap' : 'overflow-x-auto hide-scrollbar sm:overflow-visible'}`}
        >
          <button type="button" aria-pressed={selected.length === 0} onClick={() => setSelected([])} className={chip(selected.length === 0)}>All</button>
          {shownCategories.map(({ key, label }) => (
            <button key={key} type="button" aria-pressed={selected.includes(key)} onClick={() => toggleCategory(key)} className={chip(selected.includes(key))}>
              {label}
            </button>
          ))}
          {canCollapse && (
            <button type="button" aria-expanded={allCategories} onClick={() => setAllCategories(o => !o)} className={`shrink-0 px-2 text-sm ${textButton}`}>
              {allCategories ? 'Show fewer' : `${categories.length - shownCategories.length} more`}
            </button>
          )}
        </div>
      )}

      <div className="mt-6 sm:mt-8">
        {notice}

        {loading ? <Skeleton view={view} /> : loadError ? (
          <div className="max-w-md py-10">
            <h2 className={messageTitle}>Your recipes didn&apos;t load.</h2>
            <p className="text-moss mb-6">Check your connection and try again.</p>
            <button type="button" onClick={() => window.location.reload()} className={textButton}>Reload</button>
          </div>
        ) : total === 0 ? (
          <div className="border-t-2 border-spruce pt-12 max-w-lg">
            <h2 className="font-display font-semibold text-spruce text-4xl tracking-[-0.03em] mb-3">Your cookbook is empty.</h2>
            <p className="text-moss mb-8">Paste a link, snap a photo of a recipe card, or type one in. It takes about ten seconds.</p>
            <InkButton href="/add-recipe">Add your first recipe</InkButton>
          </div>
        ) : results.length === 0 ? (
          <div className="py-10 max-w-md">
            <h2 className={messageTitle}>Nothing matches.</h2>
            <p className="text-moss mb-6 break-words">
              {search.trim() ? <>No recipe mentions &ldquo;{search.trim()}&rdquo;{selected.length > 0 ? ' in those categories' : ''}.</> : 'No recipes in those categories.'}
            </p>
            <button type="button" onClick={clearAll} className={textButton}>
              Clear {search.trim() && selected.length > 0 ? 'search and filters' : search.trim() ? 'search' : 'filters'}
            </button>
          </div>
        ) : view === 'cards' ? (
          <div className={grid}>
            {visible.map((recipe, i) => <RecipeCard key={recipe.id} recipe={recipe} priority={i < 4} compact />)}
          </div>
        ) : letterGroups ? (
          <div className="space-y-8">
            {letterGroups.map(([letter, group]) => (
              <section key={letter} aria-label={letter}>
                <h2 className="font-display font-semibold text-garden text-2xl leading-none pb-2 border-b-2 border-spruce">{letter}</h2>
                {group.map((recipe, i) => <RecipeListItem key={recipe.id} recipe={recipe} index={i} />)}
              </section>
            ))}
          </div>
        ) : (
          <div className="border-t border-spruce/15">
            {visible.map((recipe, i) => <RecipeListItem key={recipe.id} recipe={recipe} index={i} />)}
          </div>
        )}

        {!loading && hasMore && (
          <div ref={loaderRef} className="pt-10 flex justify-center">
            <button
              type="button"
              onClick={() => setBatch({ key: batchKey, count: shown + BATCH })}
              className={`rounded-full border-2 border-spruce/20 px-5 py-2 font-bold text-spruce hover:border-spruce/50 transition-colors ${focusRing}`}
            >
              Show more
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
