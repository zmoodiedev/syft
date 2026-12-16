'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import RecipeForm, { Recipe } from '@/app/components/RecipeForm';
import ReadPastedText from '@/app/components/add-recipe/ReadPastedText';
import { BackLink, PanelIntro } from '@/app/components/add-recipe/shared';
import { readClip, clipToRecipe, ClipPayload } from '@/app/lib/clip';

const hostOf = (s: string) => { try { return new URL(s).hostname.replace(/^www\./, ''); } catch { return ''; } };

// Where the "Save to Syft" bookmarklet lands. The recipe arrives in the URL fragment,
// which the browser never sends to a server.
export default function ClipPage() {
  const [clip, setClip] = useState<ClipPayload | null | undefined>(undefined);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const clipLoaded = useRef(false);

  useEffect(() => {
    const load = () => {
      // A later clip into an open tab only changes the fragment. Keep the current one if it's empty.
      const c = readClip(window.location.hash);
      if (!c && window.location.hash === '' && clipLoaded.current) return;
      clipLoaded.current = true;
      setClip(c);
      setRecipe(c?.kind === 'recipe' ? clipToRecipe(c) : null);
      // Drop the payload from the address bar so a refresh or a copied link doesn't carry it.
      if (window.location.hash) history.replaceState(null, '', window.location.pathname);
    };
    load();
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, []);

  if (clip === undefined) return <div className="min-h-[60vh] bg-eggshell" />;

  return (
    <div className="bg-eggshell min-h-screen">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="container mx-auto max-w-6xl px-6 pt-12 pb-24"
      >
        {recipe ? (
          <div>
            {clip?.kind === 'text' && (
              <BackLink onClick={() => setRecipe(null)}>Back to the text</BackLink>
            )}
            <p className="mb-8 text-steel">
              {hostOf(clip?.url ?? '') && <>Saved from <span className="font-bold text-cast-iron break-all">{hostOf(clip?.url ?? '')}</span>. </>}
              Tidy anything up, then save.
            </p>
            <RecipeForm initialData={recipe} />
          </div>
        ) : clip?.kind === 'text' ? (
          <div className="max-w-3xl">
            <PanelIntro title="Almost there.">
              {hostOf(clip.url) || 'This page'} doesn&rsquo;t label its recipes, so we grabbed the page text instead. Check it looks
              right, trim anything you don&rsquo;t need, then pull out the recipe.
            </PanelIntro>
            <ReadPastedText sourceUrl={clip.url} initialText={clip.text} onRecipe={setRecipe} />
          </div>
        ) : (
          <div className="max-w-xl">
            <PanelIntro title="Nothing to save here.">
              This page fills itself in when you use the Save to Syft button on a recipe page.
            </PanelIntro>
            <div className="flex flex-wrap gap-x-6 gap-y-3 font-bold">
              <Link href="/add-recipe" className="text-cast-iron underline decoration-tomato decoration-2 underline-offset-4">Add a recipe</Link>
              <Link href="/save-to-syft" className="text-cast-iron underline decoration-tomato decoration-2 underline-offset-4">Get the button</Link>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
