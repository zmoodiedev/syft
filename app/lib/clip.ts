// "Save to Syft" bookmarklet: runs on a recipe page in the user's own browser, reads the
// recipe data the page publishes (schema.org Recipe in JSON-LD), and opens Syft with it.
// Works on sites that block our server, because nothing is fetched by Syft.

import type { Recipe } from '@/app/components/RecipeForm';
import { parseIngredientText, parseInstructionText } from '@/app/lib/recipeText';

/** What the bookmarklet hands over, in the URL fragment (never sent to a server). */
export type ClipPayload =
  | {
      kind: 'recipe';
      url: string;
      name: string;
      ingredients: string[];
      steps: string[];
      servings?: string;
      prepTime?: string;
      cookTime?: string;
      image?: string;
      categories?: string[];
    }
  | { kind: 'text'; url: string; text: string };

/**
 * The bookmarklet itself. Plain ES2017 so it runs on any page. Kept small: browsers cap
 * bookmark length, and it has to survive being dragged to a bookmarks bar.
 */
function bookmarkletSource(origin: string): string {
  return `(()=>{const S=${JSON.stringify(origin)};
const A=x=>Array.isArray(x)?x:x==null?[]:[x];
const isR=o=>A(o&&o['@type']).some(t=>String(t).toLowerCase()==='recipe');
let r=null;
document.querySelectorAll('script[type="application/ld+json"]').forEach(s=>{if(r)return;try{const q=[JSON.parse(s.textContent)];while(q.length&&!r){const o=q.shift();if(Array.isArray(o)){q.push(...o);continue}if(!o||typeof o!=='object')continue;if(isR(o)){r=o;break}if(o['@graph'])q.push(o['@graph']);if(o.mainEntity)q.push(o.mainEntity)}}catch(e){}});
const P=new DOMParser(),X=h=>P.parseFromString(String(h),'text/html').body.textContent||'',T=h=>X(X(h)).replace(/\\s+/g,' ').trim();
let p;
if(r){const st=[];const w=i=>{if(!i)return;if(typeof i==='string'){st.push(T(i));return}if(Array.isArray(i)){i.forEach(w);return}if(i.itemListElement){if(i.name)st.push(T(i.name)+':');w(i.itemListElement);return}if(i.text)st.push(T(i.text));else if(i.name)st.push(T(i.name))};w(r.recipeInstructions);
const im=A(r.image)[0];
p={kind:'recipe',url:location.href,name:T(r.name||document.title),ingredients:A(r.recipeIngredient).map(T),steps:st,servings:T(A(r.recipeYield)[0]||''),prepTime:r.prepTime||'',cookTime:r.cookTime||'',image:typeof im==='string'?im:im&&im.url||'',categories:A(r.recipeCategory).map(T)}}
else{const sel=String(getSelection()||'').trim();p={kind:'text',url:location.href,text:(sel.length>40?sel:document.body.innerText).slice(0,12000)}}
const u=S+'/add-recipe/clip#'+encodeURIComponent(JSON.stringify(p));
if(!window.open(u,'_blank'))location.href=u})()`;
}

export function buildBookmarklet(origin: string): string {
  const code = bookmarkletSource(origin).replace(/\n/g, '');
  return 'javascript:' + encodeURIComponent(code);
}

/** Reads and checks a payload from the URL fragment. Anything odd is treated as no payload. */
export function readClip(hash: string): ClipPayload | null {
  if (!hash || hash.length < 3) return null;
  try {
    const data = JSON.parse(decodeURIComponent(hash.replace(/^#/, '')));
    if (!data || typeof data !== 'object' || typeof data.url !== 'string') return null;
    if (!/^https?:\/\//i.test(data.url)) data.url = '';
    const str = (v: unknown, max = 500) => (typeof v === 'string' ? v.slice(0, max) : '');
    const list = (v: unknown, max = 200) => (Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, max).map(x => x.slice(0, 2000)) : []);
    if (data.kind === 'text') {
      const text = str(data.text, 60000);
      return text ? { kind: 'text', url: str(data.url, 2000), text } : null;
    }
    if (data.kind === 'recipe') {
      return {
        kind: 'recipe',
        url: str(data.url, 2000),
        name: str(data.name, 300),
        ingredients: list(data.ingredients),
        steps: list(data.steps),
        servings: str(data.servings, 100),
        prepTime: str(data.prepTime, 50),
        cookTime: str(data.cookTime, 50),
        image: /^https:\/\//i.test(str(data.image, 2000)) ? str(data.image, 2000) : '',
        categories: list(data.categories, 10).map(c => c.slice(0, 40)),
      };
    }
  } catch { /* not ours */ }
  return null;
}

/** ISO 8601 durations ("PT1H30M") to how Syft writes times ("1 hr 30 mins"). */
function formatDuration(iso?: string): string {
  if (!iso) return '';
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i.exec(iso.trim());
  if (!m || (!m[1] && !m[2] && !m[3])) return iso;
  const hours = Number(m[1] || 0) * 24 + Number(m[2] || 0);
  const mins = Number(m[3] || 0);
  const h = hours ? `${hours} ${hours === 1 ? 'hr' : 'hrs'}` : '';
  const n = mins ? `${mins} mins` : '';
  return [h, n].filter(Boolean).join(' ');
}

/** A clipped recipe as the recipe form's starting data. */
export function clipToRecipe(c: Extract<ClipPayload, { kind: 'recipe' }>): Recipe {
  return {
    name: c.name,
    servings: c.servings || '',
    prepTime: formatDuration(c.prepTime),
    cookTime: formatDuration(c.cookTime),
    ingredients: parseIngredientText(c.ingredients.join('\n')),
    instructions: parseInstructionText(c.steps.join('\n')),
    imageUrl: c.image || undefined,
    categories: c.categories,
    sourceUrl: c.url,
  };
}
