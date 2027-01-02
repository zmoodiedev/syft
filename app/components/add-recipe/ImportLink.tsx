'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { IMPORTS_PER_DAY } from '@/app/lib/limits';
import { FiLink } from 'react-icons/fi';
import { useAuth } from '@/app/context/AuthContext';
import RecipeForm, { Recipe } from '@/app/components/RecipeForm';
import { BackLink, PanelIntro, ProblemNotice, MethodId } from './shared';
import { useRouter } from 'next/navigation';
import { importFromServer, isImportFailure, ImportHelp, hostOf, type ImportFailure } from './importFromLink';
import SaveToSyftCard from './SaveToSyftCard';
import { ReadingRecipe } from '@/app/components/editorial/forms';
import { useInApp } from '@/app/hooks/useInApp';
import { readOnPhone } from '@/app/lib/nativeApp';

const looksLikeUrl = (s: string) => /^https?:\/\/\S+\.\S+/i.test(s.trim());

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
  // A shared link is imported as soon as the page knows who's signed in. Cover the screen until then.
  const [waiting, setWaiting] = useState(!!(autoSubmit && initialUrl));
  const [error, setError] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [canPaste, setCanPaste] = useState(false);
  // We couldn't read the page (often the site refuses our server). Shows the other ways in.
  const [blocked, setBlocked] = useState<ImportFailure | null>(null);
  const inApp = useInApp();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setCanPaste(typeof navigator !== 'undefined' && !!navigator.clipboard?.readText); }, []);

  /**
   * In the app, links are read on the phone, like sharing, since many sites block our server.
   * `serverOnly` is for links that arrive in the address (?url=): social posts, and the app's own
   * fallback when the phone couldn't read a page, which mustn't send it back to the phone.
   */
  const doImport = useCallback(async (raw: string, serverOnly = false) => {
    const target = raw.trim();
    if (!target || !user) return;
    if (!looksLikeUrl(target)) {
      setWaiting(false);
      setError('That doesn’t look like a link. It should start with https://');
      return;
    }
    setLoading(true);
    setError(null);
    setBlocked(null);
    // The app covers the screen with its reading screen and opens the form when it's done.
    if (!serverOnly) {
      if (await readOnPhone(target)) return;
      // In the app, the recipe gets a page of its own, like a share: the clip page reads it there.
      if (inApp) { router.push(`/add-recipe/clip?import=${encodeURIComponent(target)}`); return; }
    }
    try {
      setRecipe(await importFromServer(user, target));
    } catch (err) {
      setBlocked(isImportFailure(err) ? err : { host: hostOf(target), url: target, refused: false });
    } finally {
      setLoading(false);
      setWaiting(false);
    }
  }, [user, inApp, router]);

  const autoRan = useRef(false);
  useEffect(() => {
    if (autoSubmit && initialUrl && user && !autoRan.current) {
      autoRan.current = true;
      doImport(initialUrl, true);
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
        <p className="mb-8 text-moss">
          Imported from <span className="font-bold text-spruce break-all">{hostOf(recipe.sourceUrl || url)}</span>.
          Tidy anything up, then save.
        </p>
        <RecipeForm initialData={recipe} onDirtyChange={onDirtyChange} />
      </div>
    );
  }

  const tips: { title: string; body: React.ReactNode }[] = [
    {
      title: 'Recipe sites',
      body: inApp
        ? 'Most of them work. If yours doesn’t, you can paste the text instead.'
        : 'Lots of them work, but some big ones, like Allrecipes, won’t let us in. You can paste the text from those.',
    },
    { title: 'TikTok', body: 'Works when the recipe is written in the caption.' },
    {
      title: 'Instagram and others',
      body: <>Copy the caption, then <button type="button" onClick={() => onSwitchMethod('paste')} className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4">paste the text</button>.</>,
    },
    ...(inApp ? [{
      title: 'Even quicker',
      body: <>On the recipe page in Chrome, tap <span className="font-bold text-spruce">Share</span>, then <span className="font-bold text-spruce">Save to Syft</span>.</>,
    }] : []),
  ];

  return (
    <div>
      {(loading || waiting) && <ReadingRecipe host={url || initialUrl ? hostOf(url || initialUrl || '') : undefined} />}
      {/* Needs a mouse and a bookmarks bar, so not on phones and tablets. The app has its own share button. */}
      {!inApp && <div className="hidden md:pointer-fine:block mb-14"><SaveToSyftCard /></div>}
      <div className="max-w-3xl">
        <PanelIntro title="Import a link.">
          Paste the address of a recipe page. We&apos;ll keep the ingredients and steps, and you can tidy anything up before saving.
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
            <FiLink className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-moss" aria-hidden="true" />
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
              className={`w-full bg-white border border-field rounded-full py-4 pl-13 ${canPaste ? 'pr-24' : 'pr-5'} text-lg text-spruce placeholder:text-moss/75 focus:outline-none focus:ring-2 focus:ring-garden/40 focus:border-garden transition-colors disabled:opacity-60`}
            />
            {canPaste && !url && !loading && (
              <button
                type="button"
                onClick={pasteFromClipboard}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-pistachio-soft px-4 py-2 text-sm font-bold text-spruce hover:bg-pistachio/70 transition-colors"
              >
                Paste
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading || !url.trim()}
            className="shrink-0 inline-flex items-center justify-center gap-2 rounded-full bg-garden text-white px-8 py-4 text-lg font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] transition-all duration-300 enabled:hover:-translate-y-0.5 disabled:opacity-50 disabled:shadow-none"
          >
            {loading && <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" aria-hidden="true" />}
            {loading ? 'Importing...' : 'Import'}
          </button>
        </form>

        {blocked ? (
          <ImportHelp
            failure={blocked}
            onRecipe={setRecipe}
            secondary={
              <button
                type="button"
                onClick={() => onSwitchMethod('photo')}
                className="text-sm font-bold text-moss hover:text-spruce transition-colors"
              >
                Or scan a screenshot
              </button>
            }
          />
        ) : (
          <>
            <p className="sr-only" aria-live="polite">{loading ? 'Reading the page. This usually takes a few seconds.' : ''}</p>
            <dl className="mt-10 border-t border-spruce/15">
              {tips.map(tip => (
                <div key={tip.title} className="border-b border-spruce/15 py-4 sm:grid sm:grid-cols-[10rem_1fr] sm:gap-6">
                  <dt className="font-bold text-spruce">{tip.title}</dt>
                  <dd className="mt-0.5 sm:mt-0 text-moss leading-relaxed">{tip.body}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm text-moss">Up to {IMPORTS_PER_DAY} imports a day.</p>
          </>
        )}
      </div>
    </div>
  );
}
