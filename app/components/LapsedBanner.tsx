'use client';

import { FiLock } from 'react-icons/fi';
import { useInApp } from '@/app/hooks/useInApp';

interface LapsedBannerProps {
  lockedCount: number;
  onReactivateClick: () => void;
}

export default function LapsedBanner({ lockedCount, onReactivateClick }: LapsedBannerProps) {
  const inApp = useInApp();
  return (
    <div role="status" className="mb-8 rounded-xl border-l-4 border-garden bg-pistachio/50 px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
      <FiLock className="hidden sm:block w-5 h-5 text-garden shrink-0" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <p className="font-bold text-spruce">
          {lockedCount > 0
            ? `${lockedCount} ${lockedCount === 1 ? 'recipe is' : 'recipes are'} read only.`
            : 'Your Pro recipes are waiting.'}
        </p>
        <p className="mt-0.5 text-sm text-spruce/80 leading-relaxed">
          {lockedCount > 0
            ? `Your oldest 15 still work as normal. ${inApp ? 'Restart Pro on the Syft website' : 'Reactivate Pro'} to open the rest again.`
            : `You had Pro before. ${inApp ? 'Restart it on the Syft website' : 'Reactivate it'} to get full access back.`}
        </p>
      </div>
      {!inApp && <button
        onClick={onReactivateClick}
        className="shrink-0 self-start sm:self-auto rounded-full bg-garden text-white px-5 py-2.5 font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] transition-all duration-300 hover:-translate-y-0.5"
      >
        Reactivate Pro
      </button>}
    </div>
  );
}
