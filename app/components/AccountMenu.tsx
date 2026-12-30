'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Menu, MenuButton, MenuItem, MenuItems, MenuSeparator } from '@headlessui/react';
import type { IconType } from 'react-icons';
import type { User } from 'firebase/auth';
import { FiChevronDown, FiCreditCard, FiEdit3, FiHelpCircle, FiLogOut, FiUser } from 'react-icons/fi';
import { useAuth } from '@/app/context/AuthContext';
import { useInApp } from '@/app/hooks/useInApp';
import { dropdownPanel, dropdownRow } from './dropdown';

const icon = 'w-[1.1rem] h-[1.1rem] shrink-0 text-moss';

function Avatar({ photoURL, initial, className }: { photoURL?: string | null; initial: string; className: string }) {
  return photoURL ? (
    <Image src={photoURL} alt="" width={48} height={48} className={`rounded-full object-cover shrink-0 ${className}`} />
  ) : (
    <span className={`rounded-full bg-mint text-garden font-display font-semibold text-lg flex items-center justify-center shrink-0 ${className}`}>{initial}</span>
  );
}

/** The menu under your photo in the header, on computers. Phones have SettingsSheet. */
export default function AccountMenu({ user }: { user: User }) {
  const { userProfile, logout } = useAuth();
  const inApp = useInApp();
  const router = useRouter();

  const signOut = async () => {
    try {
      await logout();
      router.push('/');
    } catch (error) {
      console.error('Failed to log out:', error);
    }
  };

  const name = userProfile?.displayName || user.email || 'You';
  const initial = name.charAt(0).toUpperCase();
  const plan = userProfile?.tier === 'Beta Tester' ? 'Beta' : userProfile?.tier;

  const links: { href: string; label: string; icon: IconType; note?: string }[] = [
    { href: `/profile/${user.uid}`, label: 'Your profile', icon: FiUser },
    { href: '/profile/edit', label: 'Edit profile', icon: FiEdit3 },
    // The app never links to billing.
    ...(inApp ? [] : [{ href: '/billing', label: 'Plan and billing', icon: FiCreditCard, note: plan }]),
    { href: '/contact', label: 'Help and contact', icon: FiHelpCircle },
  ];

  return (
    <Menu as="div" className="relative">
      <MenuButton
        aria-label="Your account"
        className="group flex items-center gap-1.5 rounded-full pr-2 text-spruce transition-colors hover:bg-mint/40 data-[open]:bg-mint/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden"
      >
        <Avatar photoURL={userProfile?.photoURL} initial={initial} className="w-10 h-10 border-2 border-mint" />
        <FiChevronDown className="w-4 h-4 transition-transform duration-200 group-data-[open]:rotate-180" strokeWidth={2.5} aria-hidden="true" />
      </MenuButton>

      <MenuItems transition modal={false} className={`absolute right-0 top-full mt-2.5 w-72 origin-top-right ${dropdownPanel}`}>
        <div className="flex items-center gap-3 px-3 pt-2.5 pb-3">
          <Avatar photoURL={userProfile?.photoURL} initial={initial} className="w-11 h-11" />
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold leading-tight tracking-[-0.015em] text-spruce">{name}</p>
            {userProfile?.displayName && user.email && <p className="truncate text-sm text-moss">{user.email}</p>}
          </div>
        </div>
        <MenuSeparator className="mx-3 mb-1.5 h-px bg-spruce/10" />
        {links.map(({ href, label, icon: Icon, note }) => (
          <MenuItem key={href}>
            <Link href={href} className={dropdownRow}>
              <Icon className={icon} aria-hidden="true" />
              <span className="flex-1">{label}</span>
              {note && <span className="text-sm font-normal text-moss">{note}</span>}
            </Link>
          </MenuItem>
        ))}
        <MenuSeparator className="mx-3 my-1.5 h-px bg-spruce/10" />
        <MenuItem>
          <button type="button" onClick={signOut} className={dropdownRow}>
            <FiLogOut className={icon} aria-hidden="true" />
            Sign out
          </button>
        </MenuItem>
      </MenuItems>
    </Menu>
  );
}
