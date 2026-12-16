'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import RecipeForm, { Recipe } from '@/app/components/RecipeForm';
import ReadPastedText, { readRecipeText } from '@/app/components/add-recipe/ReadPastedText';
import { PanelIntro } from '@/app/components/add-recipe/shared';
import { readClip, clipToRecipe, ClipPayload } from '@/app/lib/clip';
import { useAuth } from '@/app/context/AuthContext';
import { Spinner, ReadingRecipe } from '@/app/components/editorial/forms';
import { importFromServer, isImportFailure, ImportHelp, type ImportFailure } from '@/app/components/add-recipe/importFromLink';

const hostOf = (s: string) => { try { return new URL(s).hostname.replace(/^www\./, ''); } catch { return ''; } };

/** Placeholder for the recipe form, so there's something on screen while we work. */
function Scaffold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <Spinner light={false} />
        <h1 className="font-display font-semibold text-cast-iron text-[clamp(1.75rem,3vw,2.25rem)] leading-tight tracking-[-0.02em]">{title}</h1>
      </div>
      <p className="mt-2 text-steel">{children}</p>
      <div className="mt-10 space-y-8 animate-pulse" aria-hidden="true">
        <div className="h-12 rounded-xl bg-cast-iron/[0.07]" />
        <div className="grid grid-cols-3 gap-4">
          <div className="h-12 rounded-xl bg-cast-iron/[0.07]" />
          <div className="h-12 rounded-xl bg-cast-iron/[0.07]" />
          <div className="h-12 rounded-xl bg-cast-iron/[0.07]" />
        </div>
        <div className="space-y-3">
          <div className="h-4 w-32 rounded-full bg-cast-iron/[0.07]" />
          <div className="h-10 rounded-xl bg-cast-iron/[0.07]" />
          <div className="h-10 rounded-xl bg-cast-iron/[0.07]" />
          <div className="h-10 w-4/5 rounded-xl bg-cast-iron/[0.07]" />
        </div>
        <div className="space-y-3">
          <div className="h-4 w-28 rounded-full bg-cast-iron/[0.07]" />
          <div className="h-20 rounded-xl bg-cast-iron/[0.07]" />
          <div className="h-20 rounded-xl bg-cast-iron/[0.07]" />
        </div>
      </div>
    </div>
  );
}

// Where "Save to Syft" lands, from the bookmarklet or the Android app's share sheet. The recipe
// arrives in the URL fragment, which the browser never sends to a server. The app opens this
// page with ?reading=<url> first, while it reads the shared page, then hands over the recipe.
// With ?import=<url> (social posts, and links the phone couldn't read) our server reads it here.
export default function ClipPage() {
  const { user } = useAuth();
  const [clip, setClip] = useState<ClipPayload | null | undefined>(undefined);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  // Page text with no recipe data: we have Claude read it straight away instead of asking.
  const [autoRead, setAutoRead] = useState<'running' | 'failed' | null>(null);
  const [autoError, setAutoError] = useState<string | null>(null);
  const clipLoaded = useRef(false);
  // ?import=<url>: our server is reading it (running), or couldn't (the failure).
  const [importing, setImporting] = useState<string | null>(null);
  const [importFailed, setImportFailed] = useState<ImportFailure | null>(null);

  useEffect(() => {
    const load = () => {
      // A later clip into an open tab only changes the fragment. Keep the current one if it's empty.
      const c = readClip(window.location.hash);
      const params = new URLSearchParams(window.location.search);
      const readingFrom = params.get('reading');
      const importUrl = params.get('import');
      if (!c && importUrl && !clipLoaded.current) {
        clipLoaded.current = true;
        setImporting(importUrl);
        setClip(null);
        history.replaceState(null, '', window.location.pathname);
        return;
      }
      if (!c && readingFrom && !clipLoaded.current) {
        setReading(readingFrom);
        setClip(null);
        return;
      }
      if (!c && window.location.hash === '' && clipLoaded.current) return;
      clipLoaded.current = true;
      setReading(null);
      setImporting(null);
      setImportFailed(null);
      setClip(c);
      setRecipe(c?.kind === 'recipe' ? clipToRecipe(c) : null);
      setAutoRead(c?.kind === 'text' ? 'running' : null);
      setAutoError(null);
      // Drop the payload from the address bar so a refresh or a copied link doesn't carry it.
      if (window.location.hash || window.location.search) history.replaceState(null, '', window.location.pathname);
    };
    load();
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, []);

  useEffect(() => {
    if (autoRead !== 'running' || clip?.kind !== 'text' || !user) return;
    let cancelled = false;
    readRecipeText(user, clip.text, clip.url)
      .then(r => { if (!cancelled) { setRecipe(r); setAutoRead(null); } })
      .catch(err => {
        if (cancelled) return;
        setAutoError(err instanceof Error ? err.message : 'We couldn’t find a recipe in that text.');
        setAutoRead('failed');
      });
    return () => { cancelled = true; };
  }, [autoRead, clip, user]);

  useEffect(() => {
    if (!importing || !user) return;
    let cancelled = false;
    importFromServer(user, importing)
      .then(r => { if (!cancelled) { setRecipe(r); setImporting(null); } })
      .catch(err => {
        if (cancelled) return;
        setImportFailed(isImportFailure(err) ? err : { host: hostOf(importing), url: importing, refused: false });
        setImporting(null);
      });
    return () => { cancelled = true; };
  }, [importing, user]);

  const host = hostOf(reading ?? importFailed?.url ?? recipe?.sourceUrl ?? clip?.url ?? '');

  let content: React.ReactNode;
  if (importing) {
    // Same as the app's own reading screen, which it hands over to.
    content = <ReadingRecipe host={hostOf(importing) || undefined} />;
  } else if (clip === undefined || reading) {
    content = (
      <Scaffold title="Reading the recipe.">
        {host ? <>Pulling it from <span className="font-bold text-cast-iron break-all">{host}</span>. </> : null}
        This takes a few seconds.
      </Scaffold>
    );
  } else if (recipe) {
    content = (
      <div>
        <p className="mb-8 text-steel">
          {host && <>Saved from <span className="font-bold text-cast-iron break-all">{host}</span>. </>}
          Tidy anything up, then save.
        </p>
        <RecipeForm initialData={recipe} />
      </div>
    );
  } else if (importFailed) {
    content = (
      <div className="max-w-3xl">
        <ImportHelp
          failure={importFailed}
          onRecipe={setRecipe}
          secondary={
            <Link href="/add-recipe" className="text-sm font-bold text-steel hover:text-cast-iron transition-colors">
              Or add it another way
            </Link>
          }
        />
      </div>
    );
  } else if (clip?.kind === 'text' && autoRead === 'running') {
    content = (
      <Scaffold title="Sorting out the recipe.">
        {host || 'This page'} doesn&rsquo;t label its recipe, so we&rsquo;re picking out the ingredients and steps. Nearly there.
      </Scaffold>
    );
  } else if (clip?.kind === 'text') {
    content = (
      <div className="max-w-3xl">
        <PanelIntro title="We couldn’t pick out the recipe.">
          Here&rsquo;s the text we grabbed from {host || 'the page'}. Trim it down to the recipe and try again.
        </PanelIntro>
        <ReadPastedText sourceUrl={clip.url} initialText={clip.text} initialError={autoError} onRecipe={setRecipe} />
      </div>
    );
  } else {
    content = (
      <div className="max-w-xl">
        <PanelIntro title="Nothing to save here.">
          This page fills itself in when you use the Save to Syft button on a recipe page.
        </PanelIntro>
        <div className="flex flex-wrap gap-x-6 gap-y-3 font-bold">
          <Link href="/add-recipe" className="text-cast-iron underline decoration-tomato decoration-2 underline-offset-4">Add a recipe</Link>
          <Link href="/save-to-syft" className="text-cast-iron underline decoration-tomato decoration-2 underline-offset-4">Get the button</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-eggshell min-h-screen">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="container mx-auto max-w-6xl px-6 pt-12 pb-24"
      >
        {content}
      </motion.div>
    </div>
  );
}
