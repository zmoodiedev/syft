'use client';

import { Suspense, useEffect, useState } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { useAuth } from '@/app/context/AuthContext';
import { db } from '@/app/lib/firebase';
import { recallCookbook, rememberCookbook, type CookbookRecipe } from '@/app/lib/cookbook';
import { TIER_FEATURES } from '@/app/lib/tiers';
import Cookbook from '@/app/components/recipes/Cookbook';
import LapsedBanner from '@/app/components/LapsedBanner';
import ProtectedRoute from '@/app/components/ProtectedRoute';
import RecipeLimitBanner from '@/app/components/RecipeLimitBanner';
import UpgradeModal, { UpgradeReason } from '@/app/components/UpgradeModal';

function buildHaystack(data: Record<string, unknown>): string {
  const parts: string[] = [String(data.name ?? '')];
  if (Array.isArray(data.categories)) parts.push(...data.categories.map(String));
  if (Array.isArray(data.ingredients)) {
    for (const ing of data.ingredients as Record<string, unknown>[]) {
      if (ing && typeof ing === 'object' && ing.type !== 'section' && typeof ing.item === 'string') parts.push(ing.item);
    }
  }
  return parts.join(' \n ').toLowerCase();
}

export default function RecipesPage() {
  const { user, userProfile } = useAuth();
  // Coming back from a recipe, show what was here while the latest loads.
  const [loaded, setLoaded] = useState<CookbookRecipe[] | null>(() => (user && recallCookbook(user.uid).recipes) ?? null);
  const [loadError, setLoadError] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<UpgradeReason>('recipe_limit');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const openUpgrade = (reason: UpgradeReason) => { setUpgradeReason(reason); setShowUpgradeModal(true); };

  // Load the whole cookbook once so search, filters and sorting cover every recipe.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDocs(query(collection(db, 'recipes'), where('userId', '==', user.uid)));
        if (cancelled) return;
        const recipes = snap.docs.map((d): CookbookRecipe => {
          const data = d.data();
          return {
            id: d.id,
            name: data.name ?? 'Untitled',
            servings: data.servings,
            prepTime: data.prepTime ?? '',
            cookTime: data.cookTime ?? '',
            createdAt: data.createdAt?.toDate?.(),
            categories: Array.isArray(data.categories) ? data.categories : [],
            imageUrl: data.imageUrl,
            userId: data.userId,
            visibility: data.visibility,
            locked: data.locked,
            haystack: buildHaystack(data),
          };
        });
        rememberCookbook(user.uid, { recipes });
        setLoaded(recipes);
      } catch (error) {
        console.error('Error fetching recipes:', error);
        if (!cancelled) setLoadError(true);
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  const recipes = loaded ?? [];
  const limit = TIER_FEATURES['Free'].maxRecipes;
  const notice = userProfile?.tier !== 'Free' ? null : userProfile.subscriptionLapsedAt ? (
    <LapsedBanner lockedCount={recipes.filter(r => r.locked).length} onReactivateClick={() => openUpgrade('reactivate')} />
  ) : (
    <RecipeLimitBanner count={recipes.length} limit={limit} onUpgradeClick={() => openUpgrade(recipes.length >= limit ? 'recipe_limit' : 'upgrade')} />
  );

  return (
    <ProtectedRoute>
      <UpgradeModal isOpen={showUpgradeModal} onClose={() => setShowUpgradeModal(false)} reason={upgradeReason} />
      <div className="min-h-screen bg-mint">
        {user && (
          <Suspense fallback={null}>
            <Cookbook uid={user.uid} recipes={recipes} loading={!loaded && !loadError} loadError={!loaded && loadError} notice={notice} />
          </Suspense>
        )}
      </div>
    </ProtectedRoute>
  );
}
