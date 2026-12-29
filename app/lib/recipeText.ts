/**
 * Plain-text recipe parsing, shared by the recipe form, the "paste text" flow and the share target.
 * Amounts are kept exactly as written ("1 1/2", "½", "2-3"), never converted to decimals.
 */

export type ParsedIngredientBlock =
  | { type: 'item'; id: string; amount: string; unit: string; item: string }
  | { type: 'section'; id: string; label: string };

export type ParsedInstructionBlock =
  | { type: 'item'; id: string; text: string }
  | { type: 'section'; id: string; label: string };

export const genId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const UNITS = [
  'cups', 'cup', 'c.',
  'tablespoons', 'tablespoon', 'tbsp.', 'tbsp', 'tbs', 'T',
  'teaspoons', 'teaspoon', 'tsp.', 'tsp', 't',
  'fluid ounces', 'fl oz', 'ounces', 'ounce', 'oz.', 'oz',
  'pounds', 'pound', 'lbs', 'lb.', 'lb',
  'kilograms', 'kilogram', 'kg',
  'grams', 'gram', 'g',
  'milliliters', 'millilitres', 'milliliter', 'millilitre', 'ml',
  'liters', 'litres', 'liter', 'litre', 'l',
  'quarts', 'quart', 'qt', 'pints', 'pint', 'pt',
  'pinches', 'pinch', 'dashes', 'dash', 'handfuls', 'handful',
  'cloves', 'clove', 'slices', 'slice', 'pieces', 'piece',
  'cans', 'can', 'packages', 'package', 'pkg', 'sticks', 'stick',
  'bunches', 'bunch', 'sprigs', 'sprig', 'heads', 'head',
];

const NUM = '(?:\\d+(?:[.,]\\d+)?(?:\\s*\\/\\s*\\d+)?|[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])';
const AMOUNT_RE = new RegExp(`^((?:${NUM}\\s*)+(?:(?:-|–|to)\\s*(?:${NUM}\\s*)+)?)`, 'i');
const BULLET_RE = /^\s*(?:[-–•*▢□☐●◦·]|\d+[.)](?=\s))\s*/;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const UNIT_RES = UNITS.map(u => new RegExp(`^(${escape(u)})(?=\\s|$)`, u.length === 1 ? '' : 'i'));

/** "1 1/2 cups flour, sifted" → { amount: "1 1/2", unit: "cups", item: "flour, sifted" } */
export function parseIngredientLine(line: string): { amount: string; unit: string; item: string } {
  let rest = line.replace(BULLET_RE, '').trim();
  let amount = '';
  const a = rest.match(AMOUNT_RE);
  if (a && a[1].trim()) {
    amount = a[1].trim();
    rest = rest.slice(a[0].length).trim();
  }
  let unit = '';
  if (amount) {
    for (const re of UNIT_RES) {
      const m = rest.match(re);
      if (m) {
        unit = m[1];
        rest = rest.slice(m[0].length).trim();
        break;
      }
    }
  }
  rest = rest.replace(/^of\s+/i, '');
  return { amount, unit, item: rest };
}

/** Joins an ingredient back into the single line a person would write. */
export function formatIngredient(b: { amount?: string; unit?: string; item?: string }): string {
  return [b.amount, b.unit, b.item].map(s => (s || '').trim()).filter(Boolean).join(' ');
}

/** "For the sauce:" / "Topping:" style lines become section headings. */
export function sectionLabel(line: string): string | null {
  const t = line.trim();
  if (!t || t.length > 50) return null;
  if (/^\d/.test(t)) return null;
  if (/:$/.test(t)) return t.replace(/:$/, '').trim();
  return null;
}

const lines = (text: string) =>
  text.replace(/\r\n/g, '\n').split('\n').map(l => l.trim()).filter(Boolean);

export function parseIngredientText(text: string): ParsedIngredientBlock[] {
  return lines(text).map((line): ParsedIngredientBlock => {
    const label = sectionLabel(line);
    if (label) return { type: 'section', id: genId(), label };
    const p = parseIngredientLine(line);
    return { type: 'item', id: genId(), ...p, item: p.item || line };
  });
}

export function cleanStep(line: string): string {
  return line
    .replace(/^\s*(?:step\s*\d+\s*[:.)-]?|\d+\s*[.):-])\s*/i, '')
    .replace(/^\s*[-–•*]\s*/, '')
    .trim();
}

export function parseInstructionText(text: string): ParsedInstructionBlock[] {
  return lines(text).map((line): ParsedInstructionBlock => {
    const label = sectionLabel(line);
    if (label) return { type: 'section', id: genId(), label };
    return { type: 'item', id: genId(), text: cleanStep(line) || line };
  });
}

/**
 * Finds "Ingredients" and "Instructions/Method/Directions" headings in one blob of text.
 * Returns null when there are no headings to split on.
 */
export function splitRecipeSections(text: string): { ingredients: string; instructions: string } | null {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  const ingHead = /(?:^|\n)[ \t]*(?:ingredients?|what you[''’]?ll need)[ \t]*:?[ \t]*\n/i;
  const insHead = /(?:^|\n)[ \t]*(?:directions?|steps?|instructions?|method|preparation|how to(?:\s+make)?|to\s+make)[ \t]*:?[ \t]*\n/i;
  const ing = normalized.match(ingHead);
  const ins = normalized.match(insHead);
  if (!ing && !ins) return null;

  const ingStart = ing ? (ing.index ?? 0) + ing[0].length : -1;
  const insStart = ins ? (ins.index ?? 0) + ins[0].length : -1;
  const ingEnd = ins && ing && (ins.index ?? 0) > (ing.index ?? 0) ? ins.index : undefined;
  const insEnd = ing && ins && (ing.index ?? 0) > (ins.index ?? 0) ? ing.index : undefined;

  return {
    ingredients: ing ? normalized.slice(ingStart, ingEnd).trim() : '',
    instructions: ins ? normalized.slice(insStart, insEnd).trim() : '',
  };
}

/* ---------- amounts: display and scaling ---------- */

const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅕': 1 / 5, '⅖': 2 / 5, '⅗': 3 / 5, '⅘': 4 / 5,
  '⅙': 1 / 6, '⅚': 5 / 6, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8,
};

const NICE_FRACTIONS: [number, string][] = [
  [0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'],
  [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, ''],
];

/** Reads one quantity like "1 1/2", "1½", "0.5" or "3/4". Returns null if it isn't one. */
function readQuantity(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (!t) return null;
  let m = t.match(/^(\d+)?\s*([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])$/);
  if (m) return (m[1] ? parseInt(m[1], 10) : 0) + UNICODE_FRACTIONS[m[2]];
  m = t.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
  if (m) return (m[1] ? parseInt(m[1], 10) : 0) + parseInt(m[2], 10) / parseInt(m[3], 10);
  if (/^\d+(?:\.\d+)?$/.test(t)) return parseFloat(t);
  return null;
}

/** 1.5 → "1½", 0.333 → "⅓", 2.2 → "2.2" */
export function formatQuantity(n: number): string {
  const whole = Math.floor(n + 1e-9);
  const frac = n - whole;
  let best = NICE_FRACTIONS[0];
  for (const f of NICE_FRACTIONS) if (Math.abs(frac - f[0]) < Math.abs(frac - best[0])) best = f;
  if (Math.abs(frac - best[0]) <= 0.04) {
    const w = best[0] === 1 ? whole + 1 : whole;
    if (!best[1]) return String(w);
    return w ? `${w}${best[1]}` : best[1];
  }
  return String(Math.round(n * 100) / 100);
}

/** Pretty-prints an amount as written ("1 1/2" → "1½"), scaling it when factor isn't 1. */
export function displayAmount(amount: string, factor = 1): string {
  const raw = amount.trim();
  if (!raw) return '';
  const range = raw.split(/\s*(?:-|–|to)\s*/);
  const parts = range.map(readQuantity);
  if (parts.every((p): p is number => p !== null)) {
    return parts.map(p => formatQuantity(p * factor)).join('–');
  }
  if (factor !== 1) return raw;
  return raw
    .replace(/(\d+)\s*\/\s*(\d+)/g, (all, a, b) => {
      const v = parseInt(a, 10) / parseInt(b, 10);
      const nice = NICE_FRACTIONS.find(f => Math.abs(f[0] - v) < 0.01 && f[1]);
      return nice ? nice[1] : all;
    })
    .replace(/(\d)\s+([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/g, '$1$2');
}

/** Scales a servings string like "4" or "4-6". Leaves anything else alone. */
export function scaleServings(servings: string, factor: number): string {
  if (factor === 1) return servings;
  const s = displayAmount(servings, factor);
  return s && s !== servings.trim() ? s : servings;
}
