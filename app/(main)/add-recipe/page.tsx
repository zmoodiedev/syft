'use client';

import { useState, useEffect, useCallback, useRef, useMemo, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import RecipeForm from '@/app/components/RecipeForm';
import UpgradeModal from '@/app/components/UpgradeModal';
import ImportLink from '@/app/components/add-recipe/ImportLink';
import ScanRecipe from '@/app/components/add-recipe/ScanRecipe';
import PasteText from '@/app/components/add-recipe/PasteText';
import { MethodId } from '@/app/components/add-recipe/shared';
import MethodPicker from '@/app/components/add-recipe/MethodPicker';
import { useAuth } from '@/app/context/AuthContext';
import { getUserRecipeCount } from '@/app/lib/recipe';
import { TIER_FEATURES } from '@/app/lib/tiers';
import { splitRecipeSections } from '@/app/lib/recipeText';

interface ShareData {
  title: string;
  ingredients: string;
  instructions: string;
  sourceUrl: string;
  urlToImport?: string;
}

/**
 * Web Share Target and the Android app: the share passes title/text/url as query params.
 * Undefined when nothing was shared.
 */
function readShare(searchParams: URLSearchParams): ShareData | undefined {
  const rawText = searchParams.get('text') || '';
  const rawUrl = searchParams.get('url') || '';
  const rawTitle = searchParams.get('title') || '';
  if (!rawText && !rawUrl) return undefined;

  const cleanTitle = rawTitle && !rawTitle.toLowerCase().includes('tiktok') ? rawTitle : '';
  const isTikTokUrl = (u: string) => /tiktok\.com/i.test(u);
  const isJustUrl = /^https?:\/\/\S+$/.test(rawText.trim());
  const urlInText = rawText.match(/https?:\/\/\S+/)?.[0]?.replace(/[.,;!?]+$/, '') ?? '';

  // Prefer: bare URL in text, then a TikTok URL, then a TikTok URL inside the text, then the URL alone.
  const urlToImport =
    isJustUrl              ? rawText.trim() :
    isTikTokUrl(rawUrl)    ? rawUrl :
    isTikTokUrl(urlInText) ? urlInText :
    (rawUrl && !rawText)   ? rawUrl :
    undefined;

  if (urlToImport) return { title: cleanTitle, ingredients: '', instructions: '', sourceUrl: urlToImport, urlToImport };

  const parts = splitRecipeSections(rawText);
  return {
    title: cleanTitle,
    ingredients: parts?.ingredients ?? '',
    instructions: parts ? parts.instructions : rawText.trim(),
    sourceUrl: rawUrl,
  };
}

/** The tab to open on: the one a share needs, or Import for ?method=link, otherwise the blank form. */
function startingMethod(searchParams: URLSearchParams, shareData?: ShareData): MethodId {
  if (!shareData) return searchParams.get('method') === 'link' ? 'link' : 'manual';
  return shareData.urlToImport ? 'link' : 'paste';
}

function AddRecipeContent() {
  const { user, userProfile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  // What another app shared, read on the first draw: a shared link shows the reading screen
  // straight away, so there's no flash of the empty page before it.
  const shareData = useMemo(() => readShare(searchParams), [searchParams]);
  const [method, setMethod] = useState<MethodId>(() => startingMethod(searchParams, shareData));
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const dirtyRef = useRef(false);

  const onDirtyChange = useCallback((dirty: boolean) => { dirtyRef.current = dirty; }, []);

  useEffect(() => {
    if (!user || userProfile?.tier !== 'Free') return;
    getUserRecipeCount(user.uid).then(count => {
      if (count >= TIER_FEATURES['Free'].maxRecipes) setShowUpgradeModal(true);
    });
  }, [user, userProfile]);

  // Another share while already here (a new set of query params): switch to the right tab.
  useEffect(() => {
    if (shareData) setMethod(startingMethod(searchParams, shareData));
  }, [searchParams, shareData]);

  const choose = (id: MethodId) => {
    if (id === method) return;
    if (dirtyRef.current && !window.confirm('You haven’t saved this recipe. Switch anyway and lose it?')) return;
    dirtyRef.current = false;
    setMethod(id);
  };

  return (
    <>
      <UpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => { setShowUpgradeModal(false); router.push('/recipes'); }}
        reason="recipe_limit"
      />

      <div className="min-h-screen bg-mint">
        <div className="container mx-auto max-w-7xl px-6 pt-12 sm:pt-16 pb-16">

          <motion.header initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mb-10">
            <h1 className="font-display font-semibold text-spruce text-[clamp(2.75rem,6vw,4.5rem)] leading-[0.95] tracking-[-0.035em]">
              Add a recipe.
            </h1>
            <p className="mt-4 text-lg text-moss max-w-xl">However you&apos;ve got it, we&apos;ll get it into your cookbook.</p>
          </motion.header>

          {shareData && !shareData.urlToImport && (
            <div role="status" className="mb-8 rounded-xl border-l-4 border-garden bg-garden/10 px-5 py-4 max-w-3xl">
              <p className="font-bold text-spruce">Shared from another app</p>
              <p className="mt-0.5 text-sm text-spruce/80">
                {shareData.ingredients || shareData.instructions
                  ? 'We pulled in what we could from the caption. Check it below, then turn it into a recipe.'
                  : 'Paste the recipe from the caption below.'}
              </p>
            </div>
          )}

          <MethodPicker method={method} onChoose={choose} />

          <motion.div
            key={method}
            id="method-panel"
            role="tabpanel"
            aria-labelledby={`method-${method}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            {method === 'link' && (
              <ImportLink
                initialUrl={shareData?.urlToImport}
                autoSubmit={!!shareData?.urlToImport}
                onSwitchMethod={choose}
                onDirtyChange={onDirtyChange}
              />
            )}
            {method === 'photo' && <ScanRecipe onSwitchMethod={choose} onDirtyChange={onDirtyChange} />}
            {method === 'paste' && (
              <PasteText
                initialTitle={shareData?.title}
                initialIngredients={shareData?.ingredients}
                initialInstructions={shareData?.instructions}
                initialSourceUrl={shareData?.sourceUrl}
                onDirtyChange={onDirtyChange}
              />
            )}
            {method === 'manual' && <RecipeForm onDirtyChange={onDirtyChange} />}
          </motion.div>
        </div>
      </div>
    </>
  );
}

export default function AddRecipe() {
  return (
    <Suspense>
      <AddRecipeContent />
    </Suspense>
  );
}
