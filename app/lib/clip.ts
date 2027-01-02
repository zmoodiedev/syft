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
    }
  | { kind: 'text'; url: string; text: string };

/**
 * Reads the recipe on the current page and evaluates to the payload. Plain ES2017 so it runs on
 * any page. Shared by the bookmarklet and the Android app's share target, so keep it small:
 * browsers cap bookmark length.
 */
export function extractorSource(): string {
  // 1. schema.org Recipe in JSON-LD. 2. The same as microdata. 3. Markup from the big recipe
  // plugins (WP Recipe Maker, Tasty Recipes, Mediavine Create). All three become one shape.
  // 4. Otherwise the text of the recipe section (the block around "Ingredients"), or the page.
  return `(()=>{const A=x=>Array.isArray(x)?x:x==null?[]:[x];
const isR=o=>A(o&&o['@type']).some(t=>String(t).toLowerCase()==='recipe');
let r=null;
document.querySelectorAll('script[type="application/ld+json"]').forEach(s=>{if(r)return;try{const q=[JSON.parse(s.textContent)];while(q.length&&!r){const o=q.shift();if(Array.isArray(o)){q.push(...o);continue}if(!o||typeof o!=='object')continue;if(isR(o)){r=o;break}if(o['@graph'])q.push(o['@graph']);if(o.mainEntity)q.push(o.mainEntity)}}catch(e){}});
const $=(e,s)=>[...e.querySelectorAll(s)],tx=e=>(e.innerText||e.textContent||'').trim(),V=e=>e?(e.getAttribute('content')||e.getAttribute('datetime')||tx(e)):'';
if(!r){const m=document.querySelector('[itemtype*="schema.org/Recipe" i]');if(m){const g=n=>$(m,'[itemprop="'+n+'"]');const st=[];g('recipeInstructions').forEach(e=>{const li=$(e,'li');if(li.length)li.forEach(l=>st.push(tx(l)));else tx(e).split(/\\n+/).forEach(x=>st.push(x))});const im=g('image')[0];r={name:V(g('name')[0]),recipeIngredient:g('recipeIngredient').concat(g('ingredients')).map(V),recipeInstructions:st,recipeYield:V(g('recipeYield')[0]),prepTime:V(g('prepTime')[0]),cookTime:V(g('cookTime')[0]),image:im?(im.getAttribute('src')||V(im)):''}}}
if(!r){for(const k of[['.wprm-recipe-container','.wprm-recipe-name','.wprm-recipe-ingredient','.wprm-recipe-instruction-text','.wprm-recipe-servings'],['.tasty-recipes','.tasty-recipes-title','.tasty-recipes-ingredients li','.tasty-recipes-instructions li','.tasty-recipes-yield'],['.mv-create-card','.mv-create-title','.mv-create-ingredients li','.mv-create-instructions li','.mv-create-yield']]){const c=document.querySelector(k[0]);if(!c)continue;const ing=$(c,k[2]).map(tx);if(!ing.length)continue;const im=c.querySelector('img');r={name:tx(c.querySelector(k[1])||document.createElement('b')),recipeIngredient:ing,recipeInstructions:$(c,k[3]).map(tx),recipeYield:tx(c.querySelector(k[4])||document.createElement('b')),image:im?im.currentSrc||im.src:''};break}}
const P=new DOMParser(),X=h=>P.parseFromString(String(h),'text/html').body.textContent||'',T=h=>X(X(h)).replace(/\\s+/g,' ').trim();
let p;
if(r){const st=[];const w=i=>{if(!i)return;if(typeof i==='string'){if(T(i))st.push(T(i));return}if(Array.isArray(i)){i.forEach(w);return}if(i.itemListElement){if(i.name)st.push(T(i.name)+':');w(i.itemListElement);return}if(i.text)st.push(T(i.text));else if(i.name)st.push(T(i.name))};w(r.recipeInstructions);
const im=A(r.image)[0];
p={kind:'recipe',url:location.href,name:T(r.name||document.title),ingredients:A(r.recipeIngredient).map(T).filter(Boolean),steps:st,servings:T(A(r.recipeYield)[0]||''),prepTime:r.prepTime||'',cookTime:r.cookTime||'',image:typeof im==='string'?im:im&&im.url||''}}
else{const sel=String(getSelection()||'').trim();let b=null;if(sel.length<=40){for(const h of $(document.body,'h1,h2,h3,h4,h5,h6,strong,b,p,span,div,li,dt,th')){const s=tx(h);if(s.length>40||!/^ingredients\\b/i.test(s))continue;let e=h;while(e&&e!==document.body){const s2=tx(e);if(s2.length>15000)break;if(e!==h&&/(instructions|directions|method|steps|preparation)/i.test(s2)){b=s2;break}e=e.parentElement}if(b)break}}
p={kind:'text',url:location.href,text:(document.title+'\\n\\n'+(sel.length>40?sel:b||document.body.innerText)).slice(0,12000)}}
return p})()`;
}

/** The bookmarklet: run the extractor, then open Syft with the result. */
function bookmarkletSource(origin: string): string {
  return `(()=>{const S=${JSON.stringify(origin)};
const p=${extractorSource()};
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
      };
    }
  } catch { /* not ours */ }
  return null;
}

/** ISO 8601 durations ("PT1H30M") to how Syft writes times ("1 hr 30 mins"). */
function formatDuration(iso?: string): string {
  if (!iso) return '';
  if (!/^P[\dT]/i.test(iso.trim())) return iso;
  // Some sites write out every part, even the empty ones: "P0Y0M0DT0H20M0.000S".
  const m = /^P(?:\d+Y)?(?:\d+M(?=.*T))?(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i.exec(iso.trim());
  if (!m) return '';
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
    // Some sites put all the steps under one heading that just repeats the recipe's name.
    instructions: parseInstructionText(c.steps.filter(step => step !== `${c.name}:`).join('\n')),
    imageUrl: c.image || undefined,
    sourceUrl: c.url,
  };
}
