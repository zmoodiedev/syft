import * as cheerio from 'cheerio';
import { clipToRecipe } from '@/app/lib/clip';
import type { Recipe } from '@/app/components/RecipeForm';

// Reads the recipe a page publishes for search engines (schema.org Recipe in JSON-LD). Save to Syft
// does the same in the browser (extractorSource in app/lib/clip.ts), so keep the two in step.

type Json = Record<string, unknown>;

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v == null ? [] : [v]);
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Plain text, one line. Some sites encode their text twice ("&amp;frac12;"), so decode twice. */
function plain(v: unknown): string {
  if (typeof v !== 'string' && typeof v !== 'number') return '';
  const decode = (s: string) => cheerio.load(s, null, false).text();
  return decode(decode(String(v))).replace(/\s+/g, ' ').trim();
}

/** The Recipe in a block of page data, which can be on its own, in a list, or nested in the page. */
function findRecipe(data: unknown): Json | null {
  const queue: unknown[] = [data];
  while (queue.length) {
    const item = queue.shift();
    if (Array.isArray(item)) { queue.push(...item); continue; }
    if (!isObject(item)) continue;
    if (list(item['@type']).some(t => String(t).toLowerCase() === 'recipe')) return item;
    queue.push(item['@graph'], item.mainEntity);
  }
  return null;
}

/** Every step in order. Steps can sit in named sections, which become "Name:" lines (headings in the form). */
function steps(v: unknown): string[] {
  if (typeof v === 'string') return v.split(/\n|<br\s*\/?>|<\/(?:p|li|div)>/i).map(plain).filter(Boolean);
  if (Array.isArray(v)) return v.flatMap(steps);
  if (!isObject(v)) return [];
  if (v.itemListElement) {
    const name = plain(v.name).replace(/:$/, '');
    return [...(name ? [`${name}:`] : []), ...steps(v.itemListElement)];
  }
  const text = plain(v.text) || plain(v.name);
  return text ? [text] : [];
}

function parse(json: string): unknown {
  // Some sites leave raw line breaks inside their text, which isn't valid JSON.
  try { return JSON.parse(json.replace(/[\u0000-\u001f]+/g, ' ')); } catch { return null; }
}

/** The recipe in a page's own data, ready for the recipe form. Null if the page doesn't have one. */
export function recipeFromPageData($: cheerio.CheerioAPI, url: string): Recipe | null {
  for (const script of $('script[type="application/ld+json"]').toArray()) {
    const found = findRecipe(parse($(script).html() ?? ''));
    if (!found) continue;
    const ingredients = list(found.recipeIngredient).map(plain).filter(Boolean);
    const instructions = steps(found.recipeInstructions);
    const name = plain(found.name);
    if (!name || (!ingredients.length && !instructions.length)) continue;
    const image = list(found.image)[0];
    const servings = plain(list(found.recipeYield)[0]);
    const time = (v: unknown) => (typeof v === 'string' ? v : '');
    return clipToRecipe({
      kind: 'recipe',
      url,
      name,
      ingredients,
      steps: instructions,
      servings: servings.match(/\d+/)?.[0] ?? servings,
      prepTime: time(found.prepTime),
      cookTime: time(found.cookTime),
      image: typeof image === 'string' ? image : isObject(image) && typeof image.url === 'string' ? image.url : '',
    });
  }
  return null;
}

const REFUSALS = /access denied|please enable javascript|bot detection|security check|redirect count exceeded/i;

/**
 * True if the site sent a "prove you're human" page instead of the real one. Real pages can use the
 * same words (a "please enable JavaScript" note, say), so only a page with little else on it counts.
 */
export function looksRefused($: cheerio.CheerioAPI, html: string): boolean {
  if (!REFUSALS.test(html)) return false;
  const body = $('body').clone();
  body.find('script, style, noscript').remove();
  return body.text().replace(/\s+/g, ' ').trim().length < 1500;
}
