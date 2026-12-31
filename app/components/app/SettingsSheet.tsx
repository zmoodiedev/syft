'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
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
    <Dialog open={open} onClose={onClose} className="relative z-[150]">
      <DialogBackdrop transition className="fixed inset-0 bg-spruce/40 transition-opacity duration-200 data-[closed]:opacity-0" />
      <DialogPanel
        transition
        className="fixed inset-x-0 bottom-0 max-h-[92vh] overflow-y-auto rounded-t-[10px] bg-white px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] data-[closed]:translate-y-full motion-reduce:transition-none"
      >
        <div className="flex items-center justify-between pb-3 border-b-2 border-spruce">
          <DialogTitle className="font-display font-semibold text-spruce text-[2rem] leading-none tracking-[-0.03em]">Settings</DialogTitle>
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
      </DialogPanel>
    </Dialog>
  );
}
