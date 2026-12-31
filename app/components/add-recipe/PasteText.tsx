'use client';

import { scrollBehavior } from '@/app/lib/scroll';
import { useEffect, useState } from 'react';
import RecipeForm, { Recipe } from '@/app/components/RecipeForm';
import { parseIngredientText, parseInstructionText, splitRecipeSections } from '@/app/lib/recipeText';
import { BackLink, PanelIntro } from './shared';

const boxClass =
  'w-full min-h-[16rem] bg-white border border-field rounded-2xl py-4 px-5 text-spruce leading-relaxed placeholder:text-moss/75 ' +
  'focus:outline-none focus:ring-2 focus:ring-garden/40 focus:border-garden transition-colors resize-y';

export default function PasteText({
  initialTitle = '',
  initialIngredients = '',
  initialInstructions = '',
  initialSourceUrl = '',
  onDirtyChange,
}: {
  initialTitle?: string;
  initialIngredients?: string;
  initialInstructions?: string;
  initialSourceUrl?: string;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [ingredients, setIngredients] = useState(initialIngredients);
  const [instructions, setInstructions] = useState(initialInstructions);
  const [splitNote, setSplitNote] = useState(false);
  const [recipe, setRecipe] = useState<Recipe | null>(null);

  const hasText = !!(ingredients.trim() || instructions.trim());
  useEffect(() => { if (!recipe) onDirtyChange?.(hasText); }, [hasText, recipe, onDirtyChange]);

  // Pasting a whole recipe into either box: split it on its headings.
  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>, box: 'ingredients' | 'instructions') => {
    const text = e.clipboardData.getData('text');
    const current = box === 'ingredients' ? ingredients : instructions;
    if (current.trim()) return;
    const parts = splitRecipeSections(text);
    if (!parts || !parts.ingredients || !parts.instructions) return;
    e.preventDefault();
    setIngredients(parts.ingredients);
    setInstructions(parts.instructions);
    setSplitNote(true);
  };

  const build = () => {
    setRecipe({
      name: initialTitle,
      servings: '',
      prepTime: '',
      cookTime: '',
      sourceUrl: initialSourceUrl,
      ingredients: parseIngredientText(ingredients),
      instructions: parseInstructionText(instructions),
    });
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  };

  if (recipe) {
    return (
      <div>
        <BackLink onClick={() => setRecipe(null)}>Back to the pasted text</BackLink>
        <p className="mb-8 text-moss">We split it into lines. Fix anything that landed in the wrong place, then save.</p>
        <RecipeForm initialData={recipe} onDirtyChange={onDirtyChange} />
      </div>
    );
  }

  return (
    <div>
      <PanelIntro title="Paste the text.">
        Copy a recipe from anywhere: a note, an email, a caption. One ingredient or step per line.
        Lines ending in a colon, like <span className="font-bold text-spruce">For the sauce:</span>, become sections.
      </PanelIntro>

      {splitNote && (
        <p role="status" className="mb-6 rounded-xl border-l-4 border-garden bg-garden/10 px-5 py-3 text-sm text-spruce">
          We found the ingredients and the method in what you pasted and split them up for you.
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <label htmlFor="paste-ingredients" className="block font-display text-xl font-semibold text-spruce mb-2">Ingredients</label>
          <textarea
            id="paste-ingredients"
            value={ingredients}
            onChange={e => setIngredients(e.target.value)}
            onPaste={e => onPaste(e, 'ingredients')}
            placeholder={'2 cups flour\n1 tsp salt\n3 tbsp olive oil\n½ cup warm water'}
            className={boxClass}
          />
        </div>
        <div>
          <label htmlFor="paste-method" className="block font-display text-xl font-semibold text-spruce mb-2">Method</label>
          <textarea
            id="paste-method"
            value={instructions}
            onChange={e => setInstructions(e.target.value)}
            onPaste={e => onPaste(e, 'instructions')}
            placeholder={'Mix the flour and salt.\nAdd the oil and water.\nKnead for 5 minutes.\nRest for 30 minutes.'}
            className={boxClass}
          />
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <button
          type="button"
          onClick={build}
          disabled={!hasText}
          className="inline-flex items-center gap-2 rounded-full bg-garden text-white px-7 py-3.5 font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] transition-all duration-300 enabled:hover:-translate-y-0.5 disabled:opacity-50 disabled:shadow-none"
        >
          Turn it into a recipe
        </button>
        {hasText && (
          <button
            type="button"
            onClick={() => { setIngredients(''); setInstructions(''); setSplitNote(false); }}
            className="font-bold text-moss hover:text-garden transition-colors"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
