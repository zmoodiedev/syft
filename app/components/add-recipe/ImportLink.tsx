'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { FiLink, FiExternalLink } from 'react-icons/fi';
import Link from 'next/link';
import { useAuth } from '@/app/context/AuthContext';
import RecipeForm, { Recipe } from '@/app/components/RecipeForm';
import { BackLink, PanelIntro, ProblemNotice, MethodId } from './shared';
import ReadPastedText from './ReadPastedText';

interface ScrapedRecipe {
  name: string;
  servings: string;
  prepTime: string;
  cookTime: string;
  ingredients: { type: 'item'; id: string; item: string; amount: string; unit: string }[];
  instructions: string[];
  imageUrl?: string;
  categories?: string[];
  sourceUrl: string;
}

const looksLikeUrl = (s: string) => /^https?:\/\/\S+\.\S+/i.test(s.trim());
const hostOf = (s: string) => { try { return new URL(s).hostname.replace(/^www\./, ''); } catch { return 'that page'; } };

export default function ImportLink({
  initialUrl,
  autoSubmit,
  onSwitchMethod,
  onDirtyChange,
}: {
  initialUrl?: string;
  autoSubmit?: boolean;
  onSwitchMethod: (id: MethodId) => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { user } = useAuth();
  const [url, setUrl] = useState(initialUrl || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<ScrapedRecipe | null>(null);
  const [canPaste, setCanPaste] = useState(false);
  // The site refused our server. The user can still copy the recipe from their own browser.
  const [blocked, setBlocked] = useState<{ host: string; url: string; message: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setCanPaste(typeof navigator !== 'undefined' && !!navigator.clipboard?.readText); }, []);

  const doImport = useCallback(async (raw: string) => {
    const target = raw.trim();
    if (!target || !user) return;
    if (!looksLikeUrl(target)) {
      setError('That doesn’t look like a link. It should start with https://');
      return;
    }
    setLoading(true);
    setError(null);
    setBlocked(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/scrape-recipe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ url: target }),
      });
      const data = await res.json();
      if (!res.ok && data.blocked) {
        setBlocked({ host: data.host || hostOf(target), url: target, message: data.error });
        return;
      }
      if (!res.ok) throw new Error(data.error || 'We couldn’t import that page.');
      setRecipe(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We couldn’t import that page. Check the link and try again.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const autoRan = useRef(false);
  useEffect(() => {
    if (autoSubmit && initialUrl && user && !autoRan.current) {
      autoRan.current = true;
      doImport(initialUrl);
    }
  }, [autoSubmit, initialUrl, user, doImport]);

  const pasteFromClipboard = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) return;
      setUrl(text);
      if (looksLikeUrl(text)) doImport(text);
      else inputRef.current?.focus();
    } catch {
      inputRef.current?.focus();
    }
  };

  if (recipe) {
    return (
      <div>
        <BackLink onClick={() => { setRecipe(null); setBlocked(null); onDirtyChange?.(false); }}>Import a different link</BackLink>
        <p className="mb-8 text-steel">
          Imported from <span className="font-bold text-cast-iron break-all">{hostOf(recipe.sourceUrl || url)}</span>.
          Tidy anything up, then save.
        </p>
        <RecipeForm initialData={recipe as unknown as Recipe} onDirtyChange={onDirtyChange} />
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <PanelIntro title="Import a link.">
        Paste the address of any recipe page. We&apos;ll pull out the ingredients and steps and leave the life story behind.
      </PanelIntro>

      {error && (
        <ProblemNotice title="That didn’t work" onSwitchMethod={onSwitchMethod} suggest={['photo', 'paste']}>
          {error}
        </ProblemNotice>
      )}

      <form
        onSubmit={e => { e.preventDefault(); doImport(url); }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <label htmlFor="recipe-url" className="sr-only">Recipe link</label>
        <div className="relative flex-1 min-w-0">
          <FiLink className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-steel" aria-hidden="true" />
          <input
            ref={inputRef}
            id="recipe-url"
            type="url"
            inputMode="url"
            autoComplete="off"
            value={url}
            onChange={e => { setUrl(e.target.value); if (error) setError(null); if (blocked) setBlocked(null); }}
            placeholder="https://"
            disabled={loading}
            className={`w-full bg-white border border-cast-iron/15 rounded-full py-4 pl-13 ${canPaste ? 'pr-24' : 'pr-5'} text-lg text-cast-iron placeholder:text-steel/50 focus:outline-none focus:ring-2 focus:ring-light-green/25 focus:border-light-green transition-colors disabled:opacity-60`}
          />
          {canPaste && !url && !loading && (
            <button
              type="button"
              onClick={pasteFromClipboard}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-cream px-4 py-2 text-sm font-bold text-cast-iron hover:bg-tomato/15 transition-colors"
            >
              Paste
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={loading || !url.trim()}
          className="shrink-0 inline-flex items-center justify-center gap-2 rounded-full bg-cast-iron text-cream px-8 py-4 text-lg font-bold shadow-[0_14px_30px_-12px_rgba(44,26,14,0.55)] transition-all duration-300 enabled:hover:-translate-y-0.5 disabled:opacity-50 disabled:shadow-none"
        >
          {loading && <span className="inline-block w-4 h-4 border-2 border-cream border-t-transparent rounded-full animate-spin" aria-hidden="true" />}
          {loading ? 'Importing...' : 'Import'}
        </button>
      </form>

      {blocked ? (
        <section role="alert" aria-labelledby="blocked-title" className="mt-8 rounded-2xl bg-cream border-2 border-cast-iron/10 p-5 sm:p-7">
          <h3 id="blocked-title" className="font-display font-semibold text-cast-iron text-2xl leading-tight tracking-[-0.02em]">
            {blocked.host} won&rsquo;t let us in.
          </h3>
          <p className="mt-2 text-steel leading-relaxed max-w-xl">
            Your browser can still open it. Copy the recipe from the page and paste it below, and we&rsquo;ll sort out the
            ingredients and steps. Copying the whole page is fine, we skip the ads and comments.
          </p>
          <a
            href={blocked.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 font-bold text-cast-iron underline decoration-tomato decoration-2 underline-offset-4 hover:decoration-cast-iron"
          >
            Open the page <FiExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>

          <div className="mt-5">
            <ReadPastedText
              sourceUrl={blocked.url}
              onRecipe={r => setRecipe(r as unknown as ScrapedRecipe)}
              secondary={
                <button
                  type="button"
                  onClick={() => onSwitchMethod('photo')}
                  className="text-sm font-bold text-steel hover:text-cast-iron transition-colors"
                >
                  Or scan a screenshot
                </button>
              }
            />
          </div>
          <p className="mt-6 hidden sm:block text-sm text-steel">
            On a computer? The <Link href="/save-to-syft" className="font-bold text-cast-iron underline decoration-tomato decoration-2 underline-offset-4">Save to Syft button</Link> grabs recipes like this in one click.
          </p>
        </section>
      ) : (
        <p className="mt-5 text-sm text-steel" aria-live="polite">
          {loading ? 'Reading the page. This usually takes a few seconds.' : (
            <>
              Works with most recipe sites and TikTok. You can tidy anything up before saving.
              <span className="hidden sm:inline"> On a computer, the <Link href="/save-to-syft" className="font-bold text-cast-iron underline decoration-tomato decoration-2 underline-offset-4">Save to Syft button</Link> is even quicker.</span>
            </>
          )}
        </p>
      )}
    </div>
  );
}
