'use client';

import Link from 'next/link';
import type { User } from 'firebase/auth';
import { FiExternalLink } from 'react-icons/fi';
import type { Recipe } from '@/app/components/RecipeForm';
import ReadPastedText from './ReadPastedText';
import { useInApp } from '@/app/hooks/useInApp';
import { SERVER_HANDLED } from '@/app/lib/nativeApp';
import { refusesUs } from '@/app/lib/refusingSites';

export const hostOf = (s: string) => { try { return new URL(s).hostname.replace(/^www\./, ''); } catch { return 'that page'; } };

/** Why a link couldn't be imported, for ImportHelp. */
export interface ImportFailure {
  host: string;
  url: string;
  /** The site refused our server (rather than having no recipe we could find). */
  refused: boolean;
  reason?: string;
}

/** Has our server read the recipe at a link. Throws an ImportFailure if it can't. */
export async function importFromServer(user: User, url: string): Promise<Recipe> {
  // No point making anyone wait for a site that always turns us away.
  if (refusesUs(url)) throw { host: hostOf(url), url, refused: true } satisfies ImportFailure;
  let res: Response;
  let data: Record<string, unknown>;
  try {
    const token = await user.getIdToken();
    res = await fetch('/api/scrape-recipe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ url }),
    });
    data = await res.json();
  } catch {
    throw { host: hostOf(url), url, refused: false } satisfies ImportFailure;
  }
  if (!res.ok) {
    throw {
      host: typeof data.host === 'string' ? data.host : hostOf(url),
      url,
      refused: !!data.blocked,
      reason: typeof data.error === 'string' ? data.error : undefined,
    } satisfies ImportFailure;
  }
  return data as unknown as Recipe;
}

export const isImportFailure = (e: unknown): e is ImportFailure =>
  typeof e === 'object' && e !== null && 'host' in e && 'url' in e && 'refused' in e;

/** What to do when a link couldn't be read: the other ways to get the recipe in. */
export function ImportHelp({
  failure,
  onRecipe,
  secondary,
}: {
  failure: ImportFailure;
  onRecipe: (r: Recipe) => void;
  secondary?: React.ReactNode;
}) {
  const inApp = useInApp();
  const social = SERVER_HANDLED.test(failure.url);
  return (
    <section role="alert" aria-labelledby="blocked-title" className="mt-8 rounded-2xl bg-pistachio-soft border-2 border-spruce/10 p-5 sm:p-7">
      <h3 id="blocked-title" className="font-display font-semibold text-spruce text-2xl leading-tight tracking-[-0.02em]">
        {failure.refused ? <>{failure.host} won&rsquo;t let us in.</> : <>We couldn&rsquo;t read {failure.host}.</>}
      </h3>
      {failure.reason && !failure.refused && (
        <p className="mt-2 text-sm text-moss/80 max-w-xl">{failure.reason}</p>
      )}
      {social ? (
        <p className="mt-2 text-moss leading-relaxed max-w-xl">
          Copy the caption from the post and paste it below. We&rsquo;ll sort out the ingredients and steps.
        </p>
      ) : inApp ? (
        <p className="mt-2 text-moss leading-relaxed max-w-xl">
          Try sharing it instead. Open the page in Chrome, tap <span className="font-bold text-spruce">Share</span>,
          then <span className="font-bold text-spruce">Save to Syft</span>. Or copy the recipe from the page and paste it below.
        </p>
      ) : (
        <>
          <p className="mt-2 hidden md:pointer-fine:block text-moss leading-relaxed max-w-xl">
            Your browser can still open it. Go to the page and click <span className="font-bold text-spruce">Save to Syft</span> in
            your bookmarks bar. No button yet?{' '}
            <Link href="/save-to-syft" className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4">Add it to your browser</Link>.
            Or copy the recipe from the page and paste it below.
          </p>
          <p className="mt-2 md:pointer-fine:hidden text-moss leading-relaxed max-w-xl">
            Your browser can still open it. Copy the recipe from the page and paste it below, and we&rsquo;ll sort out the
            ingredients and steps. Copying the whole page is fine, we skip the ads and comments.
          </p>
        </>
      )}
      <a
        href={failure.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-1.5 font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4 hover:decoration-spruce"
      >
        {social ? 'Open the post' : 'Open the page'} <FiExternalLink className="w-4 h-4" aria-hidden="true" />
      </a>

      <div className="mt-5">
        <ReadPastedText sourceUrl={failure.url} onRecipe={onRecipe} secondary={secondary} />
      </div>
    </section>
  );
}
