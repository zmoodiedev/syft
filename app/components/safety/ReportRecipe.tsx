'use client';

import { useState } from 'react';
import BlockModal from './BlockModal';
import ReportModal from './ReportModal';

/** The quiet "Report" link on someone else's recipe, with its pop-ups. */
export default function ReportRecipe({ kind, id, owner, onBlocked }: {
  kind: 'recipe' | 'share';
  id: string;
  /** Who to offer to block afterwards. Leave out for people who aren't signed in. */
  owner?: { id: string; name: string };
  onBlocked?: () => void;
}) {
  const [open, setOpen] = useState<'report' | 'block' | null>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen('report')}
        className="px-2 sm:px-3 py-2 font-bold text-moss hover:text-paprika-deep transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden"
      >
        Report
      </button>
      <ReportModal
        isOpen={open === 'report'}
        onClose={() => setOpen(null)}
        kind={kind}
        id={id}
        title="Report this recipe"
        onBlock={owner && (() => setOpen('block'))}
      />
      {owner && <BlockModal person={owner} isOpen={open === 'block'} onClose={() => setOpen(null)} onBlocked={() => onBlocked?.()} />}
    </>
  );
}
