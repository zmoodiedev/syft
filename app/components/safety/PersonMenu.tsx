'use client';

import { useState } from 'react';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { FiMoreHorizontal } from 'react-icons/fi';
import { dropdownPanel, dropdownRow } from '@/app/components/dropdown';
import BlockModal from './BlockModal';
import ReportModal from './ReportModal';

/** The "..." button on someone else's profile: report them or block them. */
export default function PersonMenu({ person, onBlocked }: { person: { id: string; name: string }; onBlocked: () => void }) {
  const [open, setOpen] = useState<'report' | 'block' | null>(null);
  return (
    <>
      <Menu as="div" className="relative">
        <MenuButton
          aria-label={`More for ${person.name}`}
          className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-spruce/20 text-spruce transition-colors hover:border-spruce/50 data-[open]:border-spruce/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden"
        >
          <FiMoreHorizontal className="h-5 w-5" aria-hidden="true" />
        </MenuButton>
        <MenuItems transition modal={false} anchor={{ to: 'bottom end', gap: 6, padding: 12 }} className={`min-w-44 origin-top-right ${dropdownPanel}`}>
          <MenuItem><button type="button" onClick={() => setOpen('report')} className={dropdownRow}>Report</button></MenuItem>
          <MenuItem><button type="button" onClick={() => setOpen('block')} className={dropdownRow}>Block</button></MenuItem>
        </MenuItems>
      </Menu>
      <ReportModal
        isOpen={open === 'report'}
        onClose={() => setOpen(null)}
        kind="user"
        id={person.id}
        title={`Report ${person.name}`}
        onBlock={() => setOpen('block')}
      />
      <BlockModal person={person} isOpen={open === 'block'} onClose={() => setOpen(null)} onBlocked={onBlocked} />
    </>
  );
}
