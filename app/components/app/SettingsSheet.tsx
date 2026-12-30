'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiChevronRight } from 'react-icons/fi';
import { useAuth } from '@/app/context/AuthContext';

const LINKS = [
  { href: '/profile/edit', label: 'Edit profile' },
  { href: '/contact', label: 'Help and contact' },
  { href: '/about', label: 'About Syft' },
  { href: '/privacy-policy', label: 'Privacy Policy' },
  { href: '/terms-of-service', label: 'Terms of Service' },
];

/** Account links and sign out, on phones and in the app. Slides up over the tab bar. */
export default function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { logout } = useAuth();
  const pathname = usePathname();

  // Close when the page changes, such as with the back button.
  useEffect(() => { onClose(); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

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
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[150]" role="dialog" aria-modal="true" aria-label="Settings">
          <motion.button
            type="button"
            aria-label="Close settings"
            className="absolute inset-0 bg-spruce/40"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
          <motion.div
            className="absolute inset-x-0 bottom-0 rounded-t-[10px] bg-white px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between pb-3 border-b-2 border-spruce">
              <h2 className="font-display font-semibold text-spruce text-[2rem] leading-none tracking-[-0.03em]">Settings</h2>
              <button type="button" onClick={onClose} aria-label="Close" className="w-11 h-11 -mr-2.5 rounded-full flex items-center justify-center text-spruce">
                <FiX className="w-6 h-6" aria-hidden="true" />
              </button>
            </div>
            <ul>
              {LINKS.map(l => (
                <li key={l.href} className="border-b border-dotted border-spruce/30">
                  <Link href={l.href} onClick={onClose} className="flex items-center justify-between py-3.5 font-bold text-spruce">
                    {l.label}
                    <FiChevronRight className="w-5 h-5 text-moss" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
            <button type="button" onClick={signOut} className="mt-6 w-full rounded-full border-2 border-spruce/15 py-3 font-bold text-paprika-deep">
              Sign out
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
