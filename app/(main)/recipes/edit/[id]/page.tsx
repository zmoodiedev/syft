'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/app/context/AuthContext';
import { db } from '@/app/lib/firebase';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import ProtectedRoute from '@/app/components/ProtectedRoute';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import RecipeForm, { Recipe } from '@/app/components/RecipeForm';

export default function EditRecipe() {
  const { id } = useParams();
  const recipeId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const { user } = useAuth();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchRecipe = async () => {
      if (!user || !recipeId) return;

      try {
        const recipeRef = doc(db, 'recipes', recipeId);
        const recipeSnap = await getDoc(recipeRef);

        if (recipeSnap.exists()) {
          const recipeData = {
            id: recipeSnap.id,
            ...recipeSnap.data()
          } as Recipe;

          if (recipeData.userId !== user.uid) {
            setError('You do not have permission to edit this recipe');
            setLoading(false);
            return;
          }

          if (recipeData.locked) {
            setError(/\bSyftApp\//.test(navigator.userAgent) ? 'This recipe is read-only. You can restart Pro on the Syft website to edit it.' : 'This recipe is read-only. Upgrade to Pro to edit it.');
            setLoading(false);
            return;
          }

          setRecipe(recipeData);
        } else {
          setError('Recipe not found');
        }
      } catch (err) {
        console.error('Error fetching recipe:', err);
        setError('Error loading recipe');
      } finally {
        setLoading(false);
      }
    };

    fetchRecipe();
  }, [recipeId, user]);

  const handleUpdateRecipe = async (updatedRecipe: Recipe) => {
    if (!user || !recipeId) {
      toast.error('You must be logged in to update a recipe');
      return;
    }

    try {
      const recipeRef = doc(db, 'recipes', recipeId);
      
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id, ...recipeDataWithoutId } = {
        ...updatedRecipe,
        updatedAt: serverTimestamp(),
        userId: user.uid,
      };
      
      await updateDoc(recipeRef, recipeDataWithoutId);
      toast.success('Recipe updated');
      router.push(`/recipes/${recipeId}`);
    } catch (err) {
      console.error('Error updating recipe:', err);
      toast.error('Failed to update recipe');
    }
  };

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-mint">
        <div className="container mx-auto max-w-7xl px-6 pt-12 sm:pt-16 pb-16">
          <h1 className="font-display font-semibold text-spruce text-[clamp(2.25rem,5vw,3.5rem)] leading-[0.95] tracking-[-0.035em] mb-10">
            Edit recipe.
          </h1>

          {loading ? (
            <div className="space-y-6 max-w-3xl" aria-busy="true">
              <div className="h-14 w-2/3 rounded-xl bg-spruce/10 animate-pulse" />
              <div className="h-4 w-1/3 rounded-full bg-spruce/10 animate-pulse" />
              <div className="h-64 rounded-2xl bg-spruce/10 animate-pulse" />
            </div>
          ) : error ? (
            <div className="max-w-md py-6">
              <h2 className="font-display font-semibold text-spruce text-3xl tracking-[-0.02em] mb-3">
                {error.includes('read-only') ? 'This recipe is read-only.' : 'You can’t edit this one.'}
              </h2>
              <p className="text-moss mb-7">{error}</p>
              <div className="flex flex-wrap items-center gap-5">
                {recipeId && (
                  <Link
                    href={`/recipes/${recipeId}`}
                    className="inline-flex items-center rounded-full bg-garden text-white px-6 py-3 font-bold transition-transform hover:-translate-y-0.5"
                  >
                    View the recipe
                  </Link>
                )}
                <Link href="/recipes" className="font-bold text-moss hover:text-spruce transition-colors">
                  Back to my recipes
                </Link>
              </div>
            </div>
          ) : recipe ? (
            <RecipeForm
              initialData={recipe}
              onSubmit={handleUpdateRecipe}
              submitButtonText="Save changes"
              onCancel={() => router.push(`/recipes/${recipeId}`)}
            />
          ) : (
            <div className="max-w-md py-6">
              <h2 className="font-display font-semibold text-spruce text-3xl tracking-[-0.02em] mb-6">Recipe not found.</h2>
              <Link href="/recipes" className="inline-flex items-center rounded-full bg-garden text-white px-6 py-3 font-bold">
                Back to my recipes
              </Link>
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}
