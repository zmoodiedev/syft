'use client';

import { scrollBehavior } from '@/app/lib/scroll';
import { useState } from 'react';
import type { User } from 'firebase/auth';
import { useAuth } from '@/app/context/AuthContext';
import type { Recipe } from '@/app/components/RecipeForm';

/** Sends recipe text to the server, which has Claude sort it into a recipe. */
export async function readRecipeText(user: User, text: string, sourceUrl: string): Promise<Recipe> {
  const token = await user.getIdToken();
  const res = await fetch('/api/scrape-recipe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ text, sourceUrl }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'We couldn’t find a recipe in that text.');
  return data;
}

/**
 * A box for recipe text copied from a page Syft can't fetch. Claude sorts it into
 * ingredients and steps; the original link is kept as the recipe's source.
 */
export default function ReadPastedText({
  sourceUrl,
  initialText = '',
  onRecipe,
  secondary,
  initialError = null,
}: {
  sourceUrl: string;
  initialText?: string;
  onRecipe: (recipe: Recipe) => void;
  /** An extra action shown beside the button, e.g. "Or scan a screenshot". */
  secondary?: React.ReactNode;
  /** Shown straight away, e.g. when an automatic read already failed. */
  initialError?: string | null;
}) {
  const { user } = useAuth();
  const [text, setText] = useState(initialText);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  const read = async () => {
    if (!user || !text.trim()) return;
    setReading(true);
    setError(null);
    try {
      onRecipe(await readRecipeText(user, text, sourceUrl));
      window.scrollTo({ top: 0, behavior: scrollBehavior() });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We couldn’t find a recipe in that text.');
    } finally {
      setReading(false);
    }
  };

  return (
    <div>
      <label htmlFor="pasted-recipe-text" className="block font-bold text-spruce">The recipe</label>
      <textarea
        id="pasted-recipe-text"
        value={text}
        onChange={e => { setText(e.target.value); if (error) setError(null); }}
        disabled={reading}
        rows={8}
        placeholder="Paste it here"
        className="mt-2 w-full min-h-[12rem] bg-white border border-field rounded-2xl py-4 px-5 text-spruce leading-relaxed placeholder:text-moss/75 focus:outline-none focus:ring-2 focus:ring-garden/40 focus:border-garden transition-colors resize-y disabled:opacity-60"
      />
      {error && <p role="alert" className="mt-3 text-sm font-bold text-paprika-deep">{error}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button
          type="button"
          onClick={read}
          disabled={reading || !text.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-garden text-white px-6 py-3 font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] transition-all duration-300 enabled:hover:-translate-y-0.5 disabled:opacity-50 disabled:shadow-none"
        >
          {reading && <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" aria-hidden="true" />}
          {reading ? 'Reading...' : 'Pull out the recipe'}
        </button>
        {secondary}
      </div>
    </div>
  );
}
