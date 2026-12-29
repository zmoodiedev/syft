import { totalMinutes } from '@/app/lib/recipeMeta';

export type RecipeSort = 'newest' | 'az' | 'quickest';

export const RECIPE_SORTS: { id: RecipeSort; label: string }[] = [
  { id: 'newest', label: 'Newest' },
  { id: 'az', label: 'A to Z' },
  { id: 'quickest', label: 'Quickest' },
];

interface Searchable {
  name: string;
  categories?: string[];
  ingredients?: unknown;
  prepTime?: string;
  cookTime?: string;
  createdAt?: Date | null;
}

/** Lowercased name, categories and ingredient names, for matching search words. */
export function recipeHaystack(r: Searchable): string {
  const parts: string[] = [r.name ?? '', ...(r.categories ?? [])];
  if (Array.isArray(r.ingredients)) {
    for (const ing of r.ingredients as Record<string, unknown>[]) {
      if (ing && typeof ing === 'object' && ing.type !== 'section' && typeof ing.item === 'string') parts.push(ing.item);
    }
  }
  return parts.join(' \n ').toLowerCase();
}

/**
 * Categories with how many recipes use each, most used first. Matched without caring
 * about capitals ("snack" and "Snack" are one) and shown under the most-used spelling.
 * Returns [key, label, count].
 */
export function categoryCounts(recipes: Searchable[]): (readonly [string, string, number])[] {
  const counts = new Map<string, number>();
  const spellings = new Map<string, Map<string, number>>();
  for (const r of recipes) {
    const cats = r.categories ?? [];
    for (const key of new Set(cats.map(c => c.toLowerCase()))) counts.set(key, (counts.get(key) ?? 0) + 1);
    for (const c of cats) {
      const m = spellings.get(c.toLowerCase()) ?? new Map<string, number>();
      m.set(c, (m.get(c) ?? 0) + 1);
      spellings.set(c.toLowerCase(), m);
    }
  }
  const label = (key: string) => [...(spellings.get(key) ?? new Map<string, number>()).entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? key;
  return [...counts.entries()]
    .map(([key, n]) => [key, label(key), n] as const)
    .sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1]));
}

/** Filter by search words (all must match) and category keys (any), then sort. */
export function filterRecipes<T extends Searchable>(
  recipes: T[],
  opts: { search: string; categories: string[]; sort: RecipeSort; haystacks: Map<T, string> },
): T[] {
  const words = opts.search.toLowerCase().split(/\s+/).filter(Boolean);
  const list = recipes.filter(r =>
    (opts.categories.length === 0 || (r.categories ?? []).some(c => opts.categories.includes(c.toLowerCase()))) &&
    words.every(w => (opts.haystacks.get(r) ?? '').includes(w))
  );
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  if (opts.sort === 'az') return list.sort(byName);
  if (opts.sort === 'quickest') {
    return list.sort((a, b) =>
      (totalMinutes(a.prepTime, a.cookTime) ?? Infinity) - (totalMinutes(b.prepTime, b.cookTime) ?? Infinity) || byName(a, b));
  }
  return list.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0) || byName(a, b));
}
