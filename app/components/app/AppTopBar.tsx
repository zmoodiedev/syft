'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { FiSettings } from 'react-icons/fi';
import Logo from '@/app/components/Logo';
import SettingsSheet from './SettingsSheet';

/** The app's slim top bar. Cream, to run into the phone's own status bar above it. */
export default function AppTopBar() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <header className="bg-mint px-5 pt-3 pb-1 flex items-center justify-between">
        <Link href="/recipes" aria-label="My recipes">
          <Logo className="h-[38px] w-auto" />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Settings"
          aria-haspopup="dialog"
          className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-spruce"
        >
          <FiSettings className="w-[1.35rem] h-[1.35rem]" aria-hidden="true" />
        </button>
      </header>
      <SettingsSheet open={open} onClose={close} />
    </>
  );
}
