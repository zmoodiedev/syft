'use client';
import { useInApp } from '@/app/hooks/useInApp';

interface RecipeLimitBannerProps {
  count: number;
  limit: number;
  onUpgradeClick: () => void;
}

/** Nudge for Free users close to the recipe cap. Quiet at 10, firmer from 13. */
export default function RecipeLimitBanner({ count, limit, onUpgradeClick }: RecipeLimitBannerProps) {
  const inApp = useInApp();
  if (count < 10 || count >= limit) return null;

  const remaining = limit - count;
  const fillPct = Math.round((count / limit) * 100);
  const isUrgent = count >= 13;

  return (
    <div
      role="status"
      className={`mb-8 rounded-[6px] border px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 ${
        isUrgent ? 'bg-pistachio/50 border-garden/25' : 'bg-pistachio-soft border-spruce/10'
      }`}
    >
      <div className="flex-1 min-w-0">
        <p className="font-bold text-spruce">
          {isUrgent
            ? remaining === 1 ? 'One free spot left.' : `${remaining} free spots left.`
            : `${count} of ${limit} free recipes used.`}
        </p>
        <div className="mt-2 h-1.5 rounded-full bg-spruce/10 overflow-hidden max-w-sm" aria-hidden="true">
          <div
            className={`h-full rounded-full transition-all duration-500 ${isUrgent ? 'bg-garden' : 'bg-garden'}`}
            style={{ width: `${fillPct}%` }}
          />
        </div>
        <p className="mt-1.5 text-sm text-moss">Pro has no limit.{inApp && ' You can get it on the Syft website.'}</p>
      </div>
      {!inApp && <button
        onClick={onUpgradeClick}
        className={`shrink-0 self-start sm:self-auto rounded-full px-5 py-2.5 font-bold transition-all duration-300 hover:-translate-y-0.5 ${
          isUrgent
            ? 'bg-garden text-white shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)]'
            : 'border-2 border-spruce/20 text-spruce hover:border-spruce/50'
        }`}
      >
        Go Pro
      </button>}
    </div>
  );
}
