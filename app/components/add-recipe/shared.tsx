'use client';

import { FiArrowLeft } from 'react-icons/fi';

export type MethodId = 'link' | 'photo' | 'paste' | 'manual';

export const METHOD_NAMES: Record<MethodId, string> = {
  link: 'Import a link',
  photo: 'Use a picture',
  paste: 'Paste the text',
  manual: 'Type it in',
};

export function PanelIntro({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h2 className="font-display font-semibold text-spruce text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.05] tracking-[-0.025em] mb-2">
        {title}
      </h2>
      <p className="text-moss leading-relaxed max-w-xl text-pretty">{children}</p>
    </div>
  );
}

export function BackLink({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-6 inline-flex items-center gap-1.5 text-sm font-bold text-moss hover:text-spruce transition-colors"
    >
      <FiArrowLeft className="w-4 h-4" aria-hidden="true" />
      {children}
    </button>
  );
}

/** A failure plus one-tap routes to the other ways of adding the recipe. */
export function ProblemNotice({
  title,
  children,
  suggest,
  onSwitchMethod,
}: {
  title: string;
  children: React.ReactNode;
  suggest: MethodId[];
  onSwitchMethod: (id: MethodId) => void;
}) {
  return (
    <div role="alert" className="mb-8 rounded-xl border-l-4 border-paprika bg-paprika/10 px-5 py-4">
      <p className="font-bold text-spruce">{title}</p>
      <p className="mt-1 text-sm text-spruce/80 leading-relaxed">{children}</p>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="text-moss">Try instead:</span>
        {suggest.map(id => (
          <button
            key={id}
            type="button"
            onClick={() => onSwitchMethod(id)}
            className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4"
          >
            {METHOD_NAMES[id]}
          </button>
        ))}
      </p>
    </div>
  );
}
