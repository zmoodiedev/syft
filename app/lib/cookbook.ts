/** What My recipes remembers while the app is open, so coming back to it keeps your place. */

export interface CookbookRecipe {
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

/** Search text and chosen categories (lowercase), kept in the address so Back and reload keep them. */
export interface CookbookFilters {
  search: string;
  categories: string[];
}

export function filtersToQuery({ search, categories }: CookbookFilters): string {
  const params = new URLSearchParams();
  if (search.trim()) params.set('q', search.trim());
  for (const c of categories) params.append('category', c);
  return params.toString();
}

export function filtersFromQuery(params: { get(k: string): string | null; getAll(k: string): string[] }): CookbookFilters {
  return { search: params.get('q') ?? '', categories: [...new Set(params.getAll('category').map(c => c.toLowerCase()))] };
}

interface Memory { uid: string; recipes?: CookbookRecipe[]; query: string; shown?: { key: string; count: number } }
let memory: Memory | null = null;

const forUser = (uid: string): Memory => {
  if (memory?.uid !== uid) memory = { uid, query: '' };
  return memory!;
};

export const recallCookbook = (uid: string): Readonly<Memory> => forUser(uid);
export const rememberCookbook = (uid: string, changes: Partial<Omit<Memory, 'uid'>>) => { Object.assign(forUser(uid), changes); };

/** Call after deleting a recipe, so it doesn't show for a moment on the way back. */
export function forgetRecipe(id: string) {
  if (memory?.recipes) memory.recipes = memory.recipes.filter(r => r.id !== id);
}

/** Where "My recipes" links on a recipe go: back to the same search and filters. */
export const cookbookHref = (uid?: string): string =>
  uid && memory?.uid === uid && memory.query ? `/recipes?${memory.query}` : '/recipes';
