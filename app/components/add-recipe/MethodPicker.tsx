'use client';

import { FiLink, FiCamera, FiClipboard, FiEdit3 } from 'react-icons/fi';
import { MethodId } from '@/app/components/add-recipe/shared';

const METHODS: { id: MethodId; icon: React.ElementType; title: string; note: string }[] = [
  { id: 'link',   icon: FiLink,      title: 'Import a link',  note: 'From any recipe site' },
  { id: 'photo',  icon: FiCamera,    title: 'Scan a photo',   note: 'A card, page or screenshot' },
  { id: 'paste',  icon: FiClipboard, title: 'Paste the text', note: 'From a note or caption' },
  { id: 'manual', icon: FiEdit3,     title: 'Type it in',     note: 'Start from a blank page' },
];

/**
 * The four ways to add a recipe, as tabs. Two by two on phones, where only the icon and title
 * show so nothing gets squeezed, and one row with notes on wide screens.
 */
export default function MethodPicker({ method, onChoose }: { method: MethodId; onChoose: (id: MethodId) => void }) {
  return (
    <div role="tablist" aria-label="How do you want to add it?" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-12">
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
            onClick={() => onChoose(m.id)}
            className={`group text-left rounded-2xl border-2 px-3.5 py-4 sm:p-5 flex flex-col items-start transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato ${
              active
                ? 'bg-white border-cast-iron shadow-[0_18px_40px_-24px_rgba(44,26,14,0.5)]'
                : 'border-cast-iron/10 hover:border-cast-iron/30 hover:bg-white/60'
            }`}
          >
            <span className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center transition-colors ${
              active ? 'bg-tomato text-white' : 'bg-tomato/15 text-tomato'
            }`}>
              <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
            </span>
            <span className="mt-3 sm:mt-4 block font-bold text-cast-iron leading-snug text-[0.9375rem] sm:text-base text-balance">{m.title}</span>
            <span className="hidden sm:block mt-0.5 text-sm text-steel leading-snug">{m.note}</span>
          </button>
        );
      })}
    </div>
  );
}
