import { cookbookHref, filtersFromQuery, filtersToQuery, forgetRecipe, recallCookbook, rememberCookbook, type CookbookRecipe } from '@/app/lib/cookbook';

const recipe = (id: string) => ({ id, name: id, prepTime: '', cookTime: '', categories: [], userId: 'me', haystack: id }) as CookbookRecipe;

describe('filters in the address', () => {
  it('come back the same, including awkward characters', () => {
    const filters = { search: 'mac & cheese', categories: ['main course', 'bbq, grill'] };
    expect(filtersFromQuery(new URLSearchParams(filtersToQuery(filters)))).toEqual(filters);
  });
  it('are empty when nothing is set', () => {
    expect(filtersToQuery({ search: '  ', categories: [] })).toBe('');
    expect(filtersFromQuery(new URLSearchParams(''))).toEqual({ search: '', categories: [] });
  });
  it('ignore capitals and repeats in categories', () => {
    expect(filtersFromQuery(new URLSearchParams('category=Snack&category=snack')).categories).toEqual(['snack']);
  });
});

describe('remembering the cookbook', () => {
  it('links back to the last search, for the same person only', () => {
    rememberCookbook('me', { query: 'q=soup', recipes: [recipe('a'), recipe('b')] });
    expect(cookbookHref('me')).toBe('/recipes?q=soup');
    expect(cookbookHref('someone-else')).toBe('/recipes');
    expect(cookbookHref(undefined)).toBe('/recipes');
  });
  it('drops a deleted recipe', () => {
    forgetRecipe('a');
    expect(recallCookbook('me').recipes?.map(r => r.id)).toEqual(['b']);
  });
  it('starts fresh for another person', () => {
    expect(recallCookbook('someone-else').recipes).toBeUndefined();
    expect(cookbookHref('me')).toBe('/recipes');
  });
});
