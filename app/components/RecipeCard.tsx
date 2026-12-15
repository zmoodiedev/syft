import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { FiLock } from 'react-icons/fi';
import { useAuth } from '@/app/context/AuthContext';

interface Recipe {
  id: string;
  name: string;
  imageUrl?: string;
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  userId: string;
  visibility?: string;
  categories?: string[];
  locked?: boolean;
}

interface RecipeCardProps {
  recipe: Recipe;
  priority?: boolean;
}

/** "15 mins", "1 hr 30 min", "1.5 hours", "45" → minutes. Null if it can't tell. */
function toMinutes(value?: string): number | null {
  if (!value) return null;
  const t = value.toLowerCase().trim();
  if (/^\d+$/.test(t)) return parseInt(t, 10);
  let total = 0;
  let matched = false;
  const hours = t.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/);
  const mins = t.match(/(\d+)\s*(?:m|min|mins|minute|minutes)\b/);
  if (hours) { total += parseFloat(hours[1]) * 60; matched = true; }
  if (mins) { total += parseInt(mins[1], 10); matched = true; }
  return matched ? Math.round(total) : null;
}

function formatMinutes(m: number): string {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} hr ${r} min` : `${h} hr`;
}

function timeLabel(prep?: string, cook?: string): string | null {
  const parts = [prep, cook].filter((p): p is string => !!p && !!p.trim());
  if (parts.length === 0) return null;
  const mins = parts.map(toMinutes);
  if (mins.every((m): m is number => m !== null)) {
    const total = mins.reduce((a, b) => a + b, 0);
    return total > 0 ? formatMinutes(total) : null;
  }
  return parts.join(' + ');
}

function servingsLabel(servings?: string): string | null {
  const s = servings?.trim();
  if (!s) return null;
  return /^\d+(\s*[-–]\s*\d+)?$/.test(s) ? `Serves ${s}` : s;
}

function Photo({ recipe, priority }: { recipe: Recipe; priority: boolean }) {
  const [failed, setFailed] = useState(false);
  if (recipe.imageUrl && !failed) {
    return (
      <Image
        src={recipe.imageUrl}
        alt=""
        fill
        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
        loading={priority ? 'eager' : 'lazy'}
        priority={priority}
        quality={85}
        onError={() => setFailed(true)}
        className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        unoptimized={!recipe.imageUrl.includes('res.cloudinary.com')}
      />
    );
  }
  // No photo: a plain cream page with the recipe's initial, like a cookbook chapter opener.
  return (
    <div className="absolute inset-0 bg-cream flex items-center justify-center" aria-hidden="true">
      <span className="font-display font-semibold text-tomato/35 text-[5.5rem] leading-none select-none">
        {recipe.name.trim().charAt(0).toUpperCase() || '?'}
      </span>
    </div>
  );
}

export default function RecipeCard({ recipe, priority = false }: RecipeCardProps) {
  const { user } = useAuth();
  const isOwner = user?.uid === recipe.userId;
  const isPrivate = String(recipe.visibility ?? '').toLowerCase() === 'private';

  const meta = [timeLabel(recipe.prepTime, recipe.cookTime), servingsLabel(recipe.servings)].filter(Boolean).join(' · ');
  const categories = [...new Set(recipe.categories ?? [])].slice(0, 3).join(', ');

  const frame = 'relative aspect-[4/3] overflow-hidden rounded-[6px] border border-cast-iron/10 bg-cream';

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="min-w-0"
    >
      {recipe.locked ? (
        <div className="cursor-default" title="Reactivate Pro to open this recipe">
          <div className={frame}>
            <Photo recipe={recipe} priority={priority} />
            <div className="absolute inset-0 bg-cast-iron/60 flex items-center justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-eggshell px-3 py-1.5 text-sm font-bold text-cast-iron">
                <FiLock className="w-3.5 h-3.5" aria-hidden="true" />
                Read only
              </span>
            </div>
          </div>
          <h3 className="mt-3 font-display font-semibold text-xl leading-tight tracking-[-0.015em] text-cast-iron/50 line-clamp-2">
            {recipe.name}
          </h3>
          <p className="mt-1 text-sm text-steel">Reactivate Pro to open it.</p>
        </div>
      ) : (
        <Link
          href={`/recipes/${recipe.id}`}
          className="group block rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tomato"
        >
          <div className={`${frame} transition-shadow duration-300 group-hover:shadow-[0_24px_40px_-24px_rgba(44,26,14,0.5)]`}>
            <Photo recipe={recipe} priority={priority} />
            {isOwner && isPrivate && (
              <span
                className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-eggshell/95 px-2.5 py-1 text-xs font-bold text-cast-iron"
                title="Only you can see this"
              >
                <FiLock className="w-3 h-3" aria-hidden="true" />
                Private
              </span>
            )}
          </div>
          <h3 className="mt-3 font-display font-semibold text-xl leading-tight tracking-[-0.015em] text-cast-iron line-clamp-2 decoration-tomato decoration-2 underline-offset-4 group-hover:underline">
            {recipe.name}
          </h3>
          {(meta || categories) && (
            <p className="mt-1.5 text-sm text-steel line-clamp-1">
              {meta}
              {meta && categories && <span aria-hidden="true"> · </span>}
              {categories && <span className="text-steel/80">{categories}</span>}
            </p>
          )}
        </Link>
      )}
    </motion.article>
  );
}
