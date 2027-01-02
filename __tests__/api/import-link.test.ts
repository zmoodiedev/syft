/**
 * @jest-environment node
 *
 * Importing a recipe from a pasted link.
 */
const mockSafeFetch = jest.fn();
const mockClaude = jest.fn();

jest.mock('@/lib/firebase-admin', () => ({ db: {}, auth: { verifyIdToken: async () => ({ uid: 'sam' }) } }));
jest.mock('@/lib/error-log', () => ({ reportError: jest.fn() }));
jest.mock('@/lib/ai-usage', () => ({ recordAiUsage: jest.fn() }));
jest.mock('@/lib/rate-limit', () => ({ checkRateLimit: async () => null, IMPORTS_PER_DAY: 50 }));
jest.mock('@/lib/safe-fetch', () => ({
  PRIVATE_ADDRESS: 'private',
  validateRecipeUrl: async (url: string) => url,
  safeFetch: (...a: unknown[]) => mockSafeFetch(...a),
}));
jest.mock('@anthropic-ai/sdk', () => ({
  __esModule: true,
  default: class { messages = { create: (...a: unknown[]) => mockClaude(...a) }; },
}));

import { POST } from '@/app/api/scrape-recipe/route';
import { refusesUs } from '@/app/lib/refusingSites';

const URL_ = 'https://example.com/soup';
const importLink = async (url = URL_) => {
  const res = await POST(new Request('http://x/api/scrape-recipe', {
    method: 'POST', headers: { Authorization: 'Bearer t' }, body: JSON.stringify({ url }),
  }));
  return { status: res.status, body: await res.json() };
};
const page = (html: string, status = 200) =>
  mockSafeFetch.mockImplementation(async () => ({ response: new Response(html, { status }), url: URL_ }));
const data = (json: unknown, rest = '') =>
  page(`<html><body>${rest}<script type="application/ld+json">${typeof json === 'string' ? json : JSON.stringify(json)}</script></body></html>`);

const SOUP = {
  '@type': 'Recipe', name: 'Soup', recipeYield: ['4', '4 servings'], prepTime: 'PT10M', cookTime: 'PT1H30M',
  recipeIngredient: ['1 1/2 cups lentils', 'Salt'],
  recipeInstructions: [{ '@type': 'HowToStep', text: 'Boil the lentils.' }, 'Serve.'],
  image: [{ '@type': 'ImageObject', url: 'https://example.com/soup.jpg' }],
};
const texts = (steps: { type: string; text?: string; label?: string }[]) => steps.map(s => (s.type === 'section' ? `# ${s.label}` : s.text));

beforeEach(() => { jest.clearAllMocks(); });

test.each([
  ['on its own', SOUP],
  ['in a list', [{ '@type': 'WebSite' }, SOUP]],
  ['in a @graph', { '@graph': [{ '@type': 'WebPage' }, SOUP] }],
  ['as the page\'s main entity', { '@type': 'WebPage', mainEntity: SOUP }],
  ['with two types', { ...SOUP, '@type': ['Recipe', 'NewsArticle'] }],
])('finds the recipe %s', async (_, json) => {
  data(json);
  const { status, body } = await importLink();
  expect(status).toBe(200);
  expect(body).toMatchObject({ name: 'Soup', servings: '4', prepTime: '10 mins', cookTime: '1 hr 30 mins', imageUrl: 'https://example.com/soup.jpg', sourceUrl: URL_ });
  expect(body.ingredients).toMatchObject([{ amount: '1 1/2', unit: 'cups', item: 'lentils' }, { amount: '', item: 'Salt' }]);
  expect(texts(body.instructions)).toEqual(['Boil the lentils.', 'Serve.']);
  expect(mockClaude).not.toHaveBeenCalled();
});

test('keeps steps that are grouped in sections, with the section names', async () => {
  data({ ...SOUP, recipeInstructions: [
    { '@type': 'HowToSection', name: 'Dough', itemListElement: [{ '@type': 'HowToStep', text: 'Mix.' }, { '@type': 'HowToStep', text: 'Chill.' }] },
    { '@type': 'HowToSection', name: 'Baking:', itemListElement: [{ '@type': 'HowToStep', text: 'Bake.' }] },
  ] });
  expect(texts((await importLink()).body.instructions)).toEqual(['# Dough', 'Mix.', 'Chill.', '# Baking', 'Bake.']);
});

test('leaves out a heading that only repeats the recipe\'s name', async () => {
  data({ ...SOUP, recipeInstructions: [{ '@type': 'HowToSection', name: 'Soup', itemListElement: [{ '@type': 'HowToStep', text: 'Stir.' }] }] });
  expect(texts((await importLink()).body.instructions)).toEqual(['Stir.']);
});

test.each([
  ['P0Y0M0DT0H20M0.000S', '20 mins'], ['P0DT1H5M', '1 hr 5 mins'], ['PT2H', '2 hrs'], ['P1DT2H', '26 hrs'], ['PT0S', ''], ['20 minutes', '20 minutes'],
])('writes the time %s as "%s"', async (time, shown) => {
  data({ ...SOUP, cookTime: time });
  expect((await importLink()).body.cookTime).toBe(shown);
});

test('splits steps published as one block, and cleans up encoded text', async () => {
  data({ ...SOUP, name: 'Mac &amp;amp; Cheese', recipeInstructions: '<p>Boil it.</p><p>Eat &amp; enjoy.</p>' });
  const { body } = await importLink();
  expect(body.name).toBe('Mac & Cheese');
  expect(texts(body.instructions)).toEqual(['Boil it.', 'Eat & enjoy.']);
});

test('copes with raw line breaks inside the page data', async () => {
  data(JSON.stringify(SOUP).replace('Boil the lentils.', 'Boil\nthe lentils.'));
  expect(texts((await importLink()).body.instructions)[0]).toBe('Boil the lentils.');
});

test('a real page that mentions JavaScript isn\'t treated as a refusal', async () => {
  data(SOUP, '<noscript>Please enable JavaScript</noscript>');
  expect((await importLink()).status).toBe(200);
});

test('a page with nothing but a robot check is a refusal', async () => {
  page('<html><body><h1>Access Denied</h1></body></html>');
  expect(await importLink()).toMatchObject({ status: 422, body: { blocked: true, host: 'example.com' } });
  page('', 402);
  expect(await importLink()).toMatchObject({ status: 422, body: { blocked: true } });
});

test('a page without published data keeps whole words in its steps', async () => {
  page(`<html><body><h1>Toast</h1><ul class="ingredients"><li>2 slices bread</li></ul><ol class="instructions"><li>Add the bread to the pan, then spread the butter.</li></ol></body></html>`);
  expect((await importLink()).body.instructions).toEqual(['Add the bread to the pan, then spread the butter.']);
});

test('sites that always refuse are never fetched', async () => {
  expect(await importLink('https://www.allrecipes.com/recipe/1/')).toMatchObject({ status: 422, body: { blocked: true, host: 'allrecipes.com' } });
  expect(mockSafeFetch).not.toHaveBeenCalled();
});

test('only the listed sites count as refusing', () => {
  expect(refusesUs('https://cooking.nytimes.com/recipes/1')).toBe(true);
  expect(refusesUs('https://www.nytimes.com/')).toBe(false);
  expect(refusesUs('https://notallrecipes.com/')).toBe(false);
  expect(refusesUs('https://example.com/?from=allrecipes.com')).toBe(false);
  expect(refusesUs('nope')).toBe(false);
});
