'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSettings, FiX, FiChevronRight } from 'react-icons/fi';
import Logo from '@/app/components/Logo';
import { useAuth } from '@/app/context/AuthContext';

const LINKS = [
  { href: '/profile/edit', label: 'Edit profile' },
  { href: '/contact', label: 'Help and contact' },
  { href: '/about', label: 'About Syft' },
  { href: '/privacy-policy', label: 'Privacy Policy' },
  { href: '/terms-of-service', label: 'Terms of Service' },
];

/** The app's slim top bar: the logo, and a settings sheet with the account links and sign out. */
export default function AppTopBar() {
  const { logout } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState(pathname);

  // Close the sheet when the page changes.
  if (open && openedOn !== pathname) setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  const signOut = async () => {
    try {
      await logout();
      // A fresh load of the start screen, not a move inside the page: nothing from the
      // signed-in session lingers, and the sign-in redirect for protected pages can't flash.
      window.location.replace('/');
    } catch (error) {
      console.error('Failed to log out:', error);
    }
  };

  return (
    <>
      <header className="bg-mint px-5 pt-3 pb-1 flex items-center justify-between">
        <Link href="/recipes" aria-label="My recipes">
          <Logo className="h-[38px] w-auto text-garden" />
        </Link>
        <button
          type="button"
          onClick={() => { setOpenedOn(pathname); setOpen(true); }}
          aria-label="Settings"
          aria-haspopup="dialog"
          className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-spruce"
        >
          <FiSettings className="w-[1.35rem] h-[1.35rem]" aria-hidden="true" />
        </button>
      </header>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-[150]" role="dialog" aria-modal="true" aria-label="Settings">
            <motion.button
              type="button"
              aria-label="Close settings"
              className="absolute inset-0 bg-spruce/40"
              onClick={() => setOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            />
            <motion.div
              className="absolute inset-x-0 bottom-0 bg-mint rounded-t-[1.75rem] px-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="mx-auto mb-4 w-10 h-1 rounded-full bg-spruce/20" aria-hidden="true" />
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-display font-semibold text-spruce text-2xl">Settings</h2>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-moss">
                  <FiX className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <ul>
                {LINKS.map(l => (
                  <li key={l.href}>
                    <Link href={l.href} onClick={() => setOpen(false)} className="flex items-center justify-between py-3.5 border-b border-spruce/10 font-bold text-spruce">
                      {l.label}
                      <FiChevronRight className="w-5 h-5 text-moss" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={signOut} className="mt-5 w-full rounded-full border border-spruce/15 bg-white py-3.5 font-bold text-paprika-deep">
                Sign out
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
