'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { FiLink, FiCamera, FiClipboard, FiEdit3 } from 'react-icons/fi';
import RecipeForm from '@/app/components/RecipeForm';
import UpgradeModal from '@/app/components/UpgradeModal';
import ImportLink from '@/app/components/add-recipe/ImportLink';
import ScanRecipe from '@/app/components/add-recipe/ScanRecipe';
import PasteText from '@/app/components/add-recipe/PasteText';
import { MethodId } from '@/app/components/add-recipe/shared';
import { useAuth } from '@/app/context/AuthContext';
import { getUserRecipeCount } from '@/app/lib/recipe';
import { TIER_FEATURES } from '@/app/lib/tiers';
import { splitRecipeSections } from '@/app/lib/recipeText';

const METHODS: { id: MethodId; icon: React.ElementType; title: string; note: string }[] = [
  { id: 'link',   icon: FiLink,      title: 'Import a link',  note: 'From any recipe site' },
  { id: 'photo',  icon: FiCamera,    title: 'Scan a photo',   note: 'A card, page or screenshot' },
  { id: 'paste',  icon: FiClipboard, title: 'Paste the text', note: 'From a note or caption' },
  { id: 'manual', icon: FiEdit3,     title: 'Type it in',     note: 'Start from a blank page' },
];

interface ShareData {
  title: string;
  ingredients: string;
  instructions: string;
  sourceUrl: string;
  urlToImport?: string;
}

function AddRecipeContent() {
  const { user, userProfile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [method, setMethod] = useState<MethodId>('link');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [shareData, setShareData] = useState<ShareData | undefined>(undefined);
  const dirtyRef = useRef(false);

  const onDirtyChange = useCallback((dirty: boolean) => { dirtyRef.current = dirty; }, []);

  useEffect(() => {
    if (!user || userProfile?.tier !== 'Free') return;
    getUserRecipeCount(user.uid).then(count => {
      if (count >= TIER_FEATURES['Free'].maxRecipes) setShowUpgradeModal(true);
    });
  }, [user, userProfile]);

  // Web Share Target: the OS share sheet passes title/text/url as query params.
  useEffect(() => {
    const rawText = searchParams.get('text') || '';
    const rawUrl = searchParams.get('url') || '';
    const rawTitle = searchParams.get('title') || '';
    if (!rawText && !rawUrl) return;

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

    if (urlToImport) {
      setShareData({ title: cleanTitle, ingredients: '', instructions: '', sourceUrl: urlToImport, urlToImport });
      setMethod('link');
      return;
    }

    const parts = splitRecipeSections(rawText);
    setShareData({
      title: cleanTitle,
      ingredients: parts?.ingredients ?? '',
      instructions: parts ? parts.instructions : rawText.trim(),
      sourceUrl: rawUrl,
    });
    setMethod('paste');
  }, [searchParams]);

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

      <div className="min-h-screen bg-eggshell">
        <div className="container mx-auto max-w-7xl px-6 pt-12 sm:pt-16 pb-16">

          <motion.header initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mb-10">
            <h1 className="font-display font-semibold text-cast-iron text-[clamp(2.75rem,6vw,4.5rem)] leading-[0.95] tracking-[-0.035em]">
              Add a recipe.
            </h1>
            <p className="mt-4 text-lg text-steel max-w-xl">However you&apos;ve got it, we&apos;ll get it into your cookbook.</p>
          </motion.header>

          {shareData && (
            <div role="status" className="mb-8 rounded-xl border-l-4 border-light-green bg-light-green/10 px-5 py-4 max-w-3xl">
              <p className="font-bold text-cast-iron">Shared from another app</p>
              <p className="mt-0.5 text-sm text-cast-iron/80">
                {shareData.urlToImport
                  ? 'We’re importing the recipe from that link now.'
                  : shareData.ingredients || shareData.instructions
                  ? 'We pulled in what we could from the caption. Check it below, then turn it into a recipe.'
                  : 'Paste the recipe from the caption below.'}
              </p>
            </div>
          )}

          <div role="tablist" aria-label="How do you want to add it?" className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-12">
            {METHODS.map(m => {
              const active = method === m.id;
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  role="tab"
                  id={`method-${m.id}`}
                  aria-selected={active}
                  aria-controls="method-panel"
                  onClick={() => choose(m.id)}
                  className={`group text-left rounded-2xl border-2 p-3.5 sm:p-5 flex items-center gap-3 sm:block transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato ${
                    active
                      ? 'bg-white border-cast-iron shadow-[0_18px_40px_-24px_rgba(44,26,14,0.5)]'
                      : 'border-cast-iron/10 hover:border-cast-iron/30 hover:bg-white/60'
                  }`}
                >
                  <span className={`w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-full flex items-center justify-center sm:mb-3 transition-colors ${
                    active ? 'bg-tomato text-white' : 'bg-tomato/15 text-tomato'
                  }`}>
                    <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                  </span>
                  <span className="block font-bold text-cast-iron leading-tight text-[0.95rem] sm:text-base">{m.title}</span>
                  <span className="hidden sm:block mt-0.5 text-sm text-steel">{m.note}</span>
                </button>
              );
            })}
          </div>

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
