'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { FiArrowRight, FiLock } from 'react-icons/fi';
import { recipeMetaLine } from '@/app/lib/recipeMeta';

interface Recipe {
  id: string;
  name: string;
  imageUrl?: string;
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  categories?: string[];
  locked?: boolean;
}

interface RecipeListItemProps {
  recipe: Recipe;
  index: number;
}

function Thumb({ recipe }: { recipe: Recipe }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="relative block w-16 h-16 sm:w-[4.5rem] sm:h-[4.5rem] shrink-0 overflow-hidden rounded-[5px] border border-spruce/10 bg-pistachio-soft">
      {recipe.imageUrl && !failed ? (
        <Image
          src={recipe.imageUrl}
          alt=""
          fill
          sizes="72px"
          className="object-cover"
          onError={() => setFailed(true)}
          unoptimized={!recipe.imageUrl.includes('res.cloudinary.com')}
        />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center font-display font-semibold text-2xl text-garden/40" aria-hidden="true">
          {recipe.name.trim().charAt(0).toUpperCase() || '?'}
        </span>
      )}
    </span>
  );
}

/** One ruled row in the list view: small photo, name, time and servings. */
export default function RecipeListItem({ recipe, index }: RecipeListItemProps) {
  const meta = recipeMetaLine(recipe);
  const categories = [...new Set(recipe.categories ?? [])].slice(0, 3).join(', ');
  const details = [meta, categories].filter(Boolean).join(' · ');

  const body = (
    <>
      <Thumb recipe={recipe} />
      <span className="flex-1 min-w-0">
        <span className="block font-display font-semibold text-lg sm:text-xl leading-tight tracking-[-0.015em] text-spruce line-clamp-2">
          {recipe.name}
        </span>
        {details && <span className="block mt-1 text-sm text-moss truncate">{details}</span>}
      </span>
    </>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: Math.min(index, 12) * 0.03 }}
      className="border-b border-spruce/15"
    >
      {recipe.locked ? (
        <div className="flex items-center gap-4 py-3 opacity-60 cursor-default" title="Reactivate Pro to open this recipe">
          {body}
          <span className="shrink-0 inline-flex items-center gap-1.5 text-sm font-bold text-moss">
            <FiLock className="w-3.5 h-3.5" aria-hidden="true" />
            Read only
          </span>
        </div>
      ) : (
        <Link
          href={`/recipes/${recipe.id}`}
          className="group flex items-center gap-4 py-3 -mx-3 px-3 rounded-xl transition-colors hover:bg-pistachio-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden"
        >
          {body}
          <FiArrowRight
            className="shrink-0 w-4 h-4 text-moss opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0"
            aria-hidden="true"
          />
        </Link>
      )}
    </motion.div>
  );
}
