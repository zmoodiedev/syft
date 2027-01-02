'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { FiArrowUpRight, FiBookmark } from 'react-icons/fi';
import { useAuth } from '@/app/context/AuthContext';
import UpgradeModal from '@/app/components/UpgradeModal';
import ReportRecipe from '@/app/components/safety/ReportRecipe';
import { InkButton } from '@/app/components/editorial/ui';
import { Spinner } from '@/app/components/editorial/forms';
import { displayAmount } from '@/app/lib/recipeText';

interface Ingredient { type?: 'item'; amount?: string; unit?: string; item: string; id?: string; groupName?: string }
interface Instruction { type?: 'item'; text: string; id?: string; groupName?: string }
interface SectionBlock { type: 'section'; id?: string; label: string }
type IngredientEntry = Ingredient | SectionBlock;
type InstructionEntry = Instruction | SectionBlock;

interface SharedRecipe {
  id: string;
  name: string;
  servings?: string;
  prepTime?: string;
  cookTime?: string;
  ingredients?: IngredientEntry[];
  instructions?: InstructionEntry[] | string[];
  categories?: string[];
  imageUrl?: string;
  sourceUrl?: string;
  sourceName?: string;
  userId: string;
}

interface ShareView { kind: 'link' | 'friend'; senderName: string | null; recipe: SharedRecipe }

const pillInk =
  'inline-flex items-center justify-center gap-2 rounded-full bg-garden text-white px-6 py-3 font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] transition-all duration-300 enabled:hover:-translate-y-0.5 hover:-translate-y-0.5 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden';

/** Older recipes stored groups as groupName on each line. Turn those into section headings. */
function withSections<T extends { groupName?: string; type?: string }>(raw: (T | SectionBlock)[]): (T | SectionBlock)[] {
  if (raw.some(e => e.type === 'section' || e.type === 'item')) return raw;
  const out: (T | SectionBlock)[] = [];
  let last = '';
  for (const e of raw as T[]) {
    const g = e.groupName?.trim() || '';
    if (g && g !== last) out.push({ type: 'section', label: g });
    last = g;
    out.push(e);
  }
  return out;
}

function hostOf(url?: string) {
  try { return url ? new URL(url).hostname.replace(/^www\./, '') : null; } catch { return null; }
}

export default function SharedRecipePage() {
  const { shareId } = useParams();
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [view, setView] = useState<ShareView | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  // The photo URL that failed to load, so a broken image shows a placeholder instead.
  const [failedImage, setFailedImage] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    const id = typeof shareId === 'string' ? shareId : shareId?.[0];
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const token = user ? await user.getIdToken().catch(() => null) : null;
        const res = await fetch(`/api/share/${encodeURIComponent(id)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (cancelled) return;
        if (!res.ok) { setNotFound(true); return; }
        setView(await res.json());
      } catch {
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [shareId, user, authLoading]);

  const recipe = view?.recipe;
  const sender = view?.senderName || 'A friend';
  const isOwner = !!user && !!recipe && user.uid === recipe.userId;

  const handleSave = async () => {
    if (!recipe) return;
    if (!user) { router.push('/signup'); return; }
    setIsSaving(true);
    try {
      const token = await user.getIdToken();
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id: _id, userId: _userId, ...fields } = recipe;
      const res = await fetch('/api/recipes/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...fields,
          // Their categories aren't yours. The copy starts unfiled; add your own.
          categories: [],
          originalRecipeId: recipe.id,
          originalCreator: recipe.userId,
          originalCreatorName: view?.senderName || 'Unknown',
        }),
      });
      if (res.status === 403) { setShowUpgradeModal(true); return; }
      if (!res.ok) throw new Error('Failed to save');
      const data = await res.json();
      toast.success(data.photoNote ? 'Saved, but without the photo' : 'Saved to your cookbook');
      router.push(`/recipes/${data.id}`);
    } catch {
      toast.error('That didn’t save. Try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-mint min-h-screen" aria-busy="true">
        <div className="container mx-auto max-w-7xl px-6 pt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 animate-pulse">
          <div className="lg:col-span-7 space-y-5">
            <div className="h-20 w-4/5 rounded-xl bg-spruce/10" />
            <div className="h-5 w-1/2 rounded-full bg-spruce/10" />
            <div className="h-20 rounded-xl bg-spruce/10" />
          </div>
          <div className="lg:col-span-5 aspect-[4/3] rounded-[6px] bg-spruce/10" />
        </div>
      </div>
    );
  }

  if (notFound || !recipe) {
    return (
      <div className="bg-mint min-h-[70vh]">
        <div className="mx-auto max-w-xl px-6 pt-16 pb-24">
          <h1 className="font-display font-semibold text-spruce text-[clamp(2.5rem,6vw,4rem)] leading-[0.95] tracking-[-0.035em] mb-5">
            This link doesn’t work anymore.
          </h1>
          <p className="text-lg text-moss leading-relaxed mb-8">
            The recipe may have been deleted, or the link was only meant for one person{user ? '' : '. If it was sent to you, sign in to see it'}.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            {user ? <InkButton href="/recipes">Go to my recipes</InkButton> : <InkButton href="/login">Sign in</InkButton>}
            <Link href="/" className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4">What’s Syft?</Link>
          </div>
        </div>
      </div>
    );
  }

  const meta = [
    recipe.prepTime && { label: 'Prep', value: recipe.prepTime },
    recipe.cookTime && { label: 'Cook', value: recipe.cookTime },
    recipe.servings && { label: 'Serves', value: recipe.servings },
  ].filter(Boolean) as { label: string; value: string }[];

  const ingredients = withSections<Ingredient>(recipe.ingredients ?? []);
  const rawSteps = recipe.instructions ?? [];
  const steps = typeof rawSteps[0] === 'string'
    ? (rawSteps as string[]).map((text): Instruction => ({ type: 'item', text }))
    : withSections<Instruction>(rawSteps as InstructionEntry[]);
  const host = hostOf(recipe.sourceUrl);
  const photo = recipe.imageUrl && failedImage !== recipe.imageUrl ? recipe.imageUrl : null;
  let stepNum = 0;

  return (
    <>
      <UpgradeModal isOpen={showUpgradeModal} onClose={() => setShowUpgradeModal(false)} reason="recipe_limit" />

      <article className="bg-mint min-h-screen">
        {/* Masthead */}
        <header className="container mx-auto max-w-7xl px-6 pt-10 sm:pt-14 pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="lg:col-span-7 min-w-0">
              <h1 className="font-display font-semibold text-spruce text-[clamp(2.5rem,6vw,5rem)] leading-[0.95] tracking-[-0.035em] text-balance break-words">
                {recipe.name}
              </h1>
              <p className="mt-5 text-lg text-moss">
                {isOwner ? 'This is your recipe. Anyone with this link can see it.' : `${sender} sent you this from their cookbook.`}
              </p>

              {meta.length > 0 && (
                <dl className="mt-8 grid border-t-2 border-spruce border-b border-b-spruce/15" style={{ gridTemplateColumns: `repeat(${meta.length}, minmax(0, 1fr))` }}>
                  {meta.map((m, i) => (
                    <div key={m.label} className={`py-4 ${i > 0 ? 'pl-4 sm:pl-6 border-l border-spruce/15' : ''}`}>
                      <dt className="text-sm text-moss">{m.label}</dt>
                      <dd className="mt-1 font-display text-xl sm:text-2xl font-semibold text-spruce leading-tight break-words">{m.value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
                {isOwner ? (
                  <InkButton href={`/recipes/${recipe.id}`}>Open in my cookbook</InkButton>
                ) : (
                  <button onClick={handleSave} disabled={isSaving} className={pillInk}>
                    {isSaving ? <><Spinner /> Saving...</> : <><FiBookmark className="w-4 h-4" aria-hidden="true" /> {user ? 'Save to my cookbook' : 'Save it, free'}</>}
                  </button>
                )}
                {!user && (
                  <Link href="/login" className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4">
                    I have an account
                  </Link>
                )}
                {!isOwner && (
                  <ReportRecipe
                    kind="share"
                    id={typeof shareId === 'string' ? shareId : shareId?.[0] ?? ''}
                    // Only a link is always from the recipe's owner. A friend can pass on someone else's.
                    owner={user && view?.kind === 'link' ? { id: recipe.userId, name: sender } : undefined}
                    onBlocked={() => router.push('/recipes')}
                  />
                )}
              </div>

              {(host || (recipe.categories?.length ?? 0) > 0) && (
                <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-moss">
                  {(recipe.categories?.length ?? 0) > 0 && <span>Filed under {recipe.categories!.join(', ')}</span>}
                  {host && (
                    <a href={recipe.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4">
                      Original on {host} <FiArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </p>
              )}
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.1 }}
              className="lg:col-span-5 relative order-first lg:order-none max-w-md lg:max-w-none"
            >
              <div className="relative rotate-[1.5deg] bg-white p-2.5 sm:p-3 rounded-[6px] border border-spruce/10 shadow-[0_40px_80px_-36px_rgba(var(--shadow-rgb),0.55)]">
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 -rotate-2 w-24 h-6 bg-pistachio border border-garden/20 z-10" aria-hidden="true" />
                <div className="relative aspect-[4/3] lg:aspect-[4/5] overflow-hidden rounded-[3px] bg-pistachio-soft">
                  {photo ? (
                    <Image
                      src={photo}
                      alt={recipe.name}
                      fill
                      sizes="(min-width: 1024px) 40vw, 100vw"
                      priority
                      className="object-cover"
                      unoptimized={!photo.includes('res.cloudinary.com')}
                      onError={() => setFailedImage(photo)}
                    />
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center font-display font-semibold text-garden/40 text-[clamp(6rem,14vw,10rem)] leading-none" aria-hidden="true">
                      {recipe.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </header>

        {/* The recipe */}
        <div className="border-t-2 border-spruce">
          <div className="container mx-auto max-w-7xl px-6 pt-12 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14">
            <section aria-labelledby="ingredients-h" className="lg:col-span-4 min-w-0">
              <div className="lg:sticky lg:top-6 rounded-[6px] bg-pistachio-soft border border-spruce/10 p-5 sm:p-8">
                <h2 id="ingredients-h" className="font-display font-semibold text-spruce text-[1.75rem] leading-none tracking-[-0.02em] mb-5">Ingredients</h2>
                {ingredients.length > 0 ? (
                  <ul>
                    {ingredients.map((entry, i) => entry.type === 'section' ? (
                      <li key={`s-${i}`} className="pt-6 first:pt-0 pb-2">
                        <h3 className="font-display text-lg font-semibold text-spruce tracking-[-0.01em]">{entry.label}</h3>
                      </li>
                    ) : (
                      <li key={entry.id || i} className="flex items-start gap-3 py-2.5 border-b border-spruce/10 last:border-b-0">
                        <span className="mt-[9px] w-1.5 h-1.5 shrink-0 rounded-full bg-garden" aria-hidden="true" />
                        <span className="leading-snug text-spruce/85">
                          {(entry.amount || entry.unit) && (
                            <span className="font-bold text-spruce">{[displayAmount(entry.amount ?? ''), entry.unit].filter(Boolean).join(' ')} </span>
                          )}
                          {entry.item}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-moss">No ingredients listed.</p>
                )}
              </div>
            </section>

            <section className="lg:col-span-8 min-w-0" aria-labelledby="method-h">
              <h2 id="method-h" className="font-display font-semibold text-spruce text-[1.75rem] leading-none tracking-[-0.02em] pb-4 border-b-2 border-spruce">Method</h2>
              {steps.length > 0 ? (
                <ol>
                  {steps.map((entry, i) => {
                    if (entry.type === 'section') {
                      return (
                        <li key={`s-${i}`} className="pt-10 first:pt-6 pb-3 border-b-2 border-spruce/20 mb-2">
                          <h3 className="font-display text-2xl font-semibold text-spruce tracking-[-0.02em]">{entry.label}</h3>
                        </li>
                      );
                    }
                    stepNum += 1;
                    return (
                      <li key={entry.id || i} className="grid grid-cols-[2.75rem_1fr] sm:grid-cols-[3.5rem_1fr] gap-2 py-6 border-b border-spruce/10 last:border-b-0">
                        <span className="font-display font-semibold text-3xl sm:text-4xl leading-none tabular-nums text-garden" aria-hidden="true">{stepNum}</span>
                        <p className="text-lg leading-relaxed text-spruce/90">{entry.text}</p>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="mt-6 text-moss">No steps listed.</p>
              )}
            </section>
          </div>
        </div>

      </article>
    </>
  );
}
