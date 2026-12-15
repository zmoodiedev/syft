/** Small display helpers shared by recipe cards, list rows and sorting. */

/** "15 mins", "1 hr 30 min", "1.5 hours", "45" → minutes. Null if it can't tell. */
export function toMinutes(value?: string): number | null {
  if (!value) return null;
  const t = value.toLowerCase().trim();
  if (/^\d+$/.test(t)) return parseInt(t, 10);
  let total = 0;
  let matched = false;
  const hours = t.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/);
  const mins = t.match(/(\d+)\s*(?:m|min|mins|minute|minutes)\b/);
  if (hours) { total += parseFloat(hours[1]) * 60; matched = true; }
  if (mins) { total += parseInt(mins[1], 10); matched = true; }
  return matched ? Math.round(total) : null;
}

export function formatMinutes(m: number): string {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} hr ${r} min` : `${h} hr`;
}

/** Prep + cook in minutes, or null when either is unreadable or both are missing. */
export function totalMinutes(prep?: string, cook?: string): number | null {
  const parts = [prep, cook].filter((p): p is string => !!p && !!p.trim());
  if (parts.length === 0) return null;
  const mins = parts.map(toMinutes);
  if (!mins.every((m): m is number => m !== null)) return null;
  const total = mins.reduce((a, b) => a + b, 0);
  return total > 0 ? total : null;
}

/** "35 min" when the times add up, otherwise the times as written. */
export function timeLabel(prep?: string, cook?: string): string | null {
  const parts = [prep, cook].filter((p): p is string => !!p && !!p.trim());
  if (parts.length === 0) return null;
  const total = totalMinutes(prep, cook);
  return total !== null ? formatMinutes(total) : parts.join(' + ');
}

/** "Serves 4" for a plain number, otherwise as written ("1 serving"). */
export function servingsLabel(servings?: string): string | null {
  const s = servings?.trim();
  if (!s) return null;
  return /^\d+(\s*[-–]\s*\d+)?$/.test(s) ? `Serves ${s}` : s;
}

/** "35 min · Serves 4" */
export function recipeMetaLine(r: { prepTime?: string; cookTime?: string; servings?: string }): string {
  return [timeLabel(r.prepTime, r.cookTime), servingsLabel(r.servings)].filter(Boolean).join(' · ');
}
