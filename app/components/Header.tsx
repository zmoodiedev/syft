'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import type { User } from 'firebase/auth';
import { FiBell, FiChevronDown, FiPlus, FiSettings } from 'react-icons/fi';
import { useAuth } from '@/app/context/AuthContext';
import { useInApp } from '@/app/hooks/useInApp';
import { getUserRecipeCount } from '@/app/lib/recipe';
import { navTab } from '@/app/lib/navTab';
import { TIER_FEATURES } from '@/app/lib/tiers';
import Logo from './Logo';
import PhoneMenu from './PhoneMenu';
import SettingsSheet from './app/SettingsSheet';
import UpgradeModal from './UpgradeModal';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden';
const roundButton = `relative w-11 h-11 rounded-full flex items-center justify-center text-spruce transition-colors hover:bg-mint/40 ${focusRing}`;

/** The curve where an index tab meets the page below it. */
function TabFoot({ side }: { side: 'left' | 'right' }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute bottom-0 w-2.5 h-2.5 ${side === 'left' ? 'right-full' : 'left-full'}`}
      style={{ background: `radial-gradient(circle at ${side === 'left' ? '0' : '100%'} 0, transparent 9.5px, var(--color-mint) 10px)` }}
    />
  );
}

/** A divider in the recipe box: the page you're on is a cream tab, joined to the page below. */
function IndexTab({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`relative h-16 pb-4 px-5 flex items-center whitespace-nowrap rounded-t-[10px] font-bold text-spruce transition-colors ${focusRing} ${
        active ? 'bg-mint' : 'hover:bg-mint/35'
      }`}
    >
      {active && <><TabFoot side="left" /><TabFoot side="right" /></>}
      {children}
    </Link>
  );
}

function Avatar({ photoURL, initial }: { photoURL?: string | null; initial: string }) {
  return photoURL ? (
    <Image src={photoURL} alt="" width={40} height={40} className="w-10 h-10 rounded-full object-cover border-2 border-mint" />
  ) : (
    <span className="w-10 h-10 rounded-full bg-mint text-garden font-display font-semibold text-lg flex items-center justify-center">{initial}</span>
  );
}

function SignedOutNav() {
  const pathname = usePathname();
  const inApp = useInApp();
  return (
    <>
      <nav aria-label="Main" className="hidden md:flex items-end gap-1">
        {!inApp && <IndexTab href="/pricing" active={pathname === '/pricing'}>Pricing</IndexTab>}
        <IndexTab href="/about" active={pathname === '/about'}>Who we are</IndexTab>
      </nav>
      <div className="ml-auto flex items-center gap-1 sm:gap-3">
        <Link href="/login" className={`hidden min-[360px]:block whitespace-nowrap rounded-full px-3 py-2.5 font-bold text-spruce transition-colors hover:bg-mint/35 ${focusRing}`}>
          Sign in
        </Link>
        <Link
          href="/signup"
          className={`whitespace-nowrap rounded-full bg-garden text-white px-4 sm:px-6 py-2.5 font-bold transition-colors hover:bg-spruce ${focusRing}`}
        >
          Sign up
        </Link>
        <PhoneMenu inApp={inApp} />
      </div>
    </>
  );
}

function SignedInNav({ user, unread }: { user: User; unread: number }) {
  const { userProfile, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const current = navTab(pathname, useSearchParams().get('tab'), user.uid);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(pathname);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close the menu when the page changes.
  if (menuOpen && menuPath !== pathname) setMenuOpen(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const addRecipe = async () => {
    if (userProfile?.tier === 'Free' && await getUserRecipeCount(user.uid) >= TIER_FEATURES['Free'].maxRecipes) {
      setShowUpgradeModal(true);
      return;
    }
    router.push('/add-recipe');
  };

  const signOut = async () => {
    try {
      await logout();
      setMenuOpen(false);
      router.push('/');
    } catch (error) {
      console.error('Failed to log out:', error);
    }
  };

  const name = userProfile?.displayName || user.email || 'You';
  const profile = `/profile/${user.uid}`;
  const row = `block w-full rounded-[4px] px-3 py-2.5 text-left font-bold text-spruce transition-colors hover:bg-pistachio-soft ${focusRing}`;

  return (
    <>
      <UpgradeModal isOpen={showUpgradeModal} onClose={() => setShowUpgradeModal(false)} reason="recipe_limit" />

      <nav aria-label="Main" className="hidden md:flex items-end gap-1">
        <IndexTab href="/recipes" active={current === 'recipes'}>My recipes</IndexTab>
        <IndexTab href={`${profile}?tab=friends`} active={current === 'friends'}>Friends</IndexTab>
      </nav>

      <div className="ml-auto hidden md:flex items-center gap-2 lg:gap-3">
        <button
          type="button"
          onClick={addRecipe}
          aria-current={current === 'add' ? 'page' : undefined}
          className={`group mr-1 inline-flex items-center gap-3 rounded-full bg-garden text-white pl-5 pr-1.5 py-1.5 font-bold transition-colors hover:bg-spruce ${focusRing}`}
        >
          Add a recipe
          <span className="w-8 h-8 rounded-full bg-lemon text-spruce flex items-center justify-center transition-transform duration-300 group-hover:rotate-90">
            <FiPlus className="w-4 h-4" strokeWidth={3} aria-hidden="true" />
          </span>
        </button>

        <Link
          href={`${profile}?tab=notifications`}
          aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
          aria-current={current === 'activity' ? 'page' : undefined}
          className={`${roundButton} ${current === 'activity' ? 'bg-mint' : ''}`}
        >
          <FiBell className="w-[1.35rem] h-[1.35rem]" strokeWidth={2.2} aria-hidden="true" />
          {unread > 0 && (
            <span aria-hidden="true" className="absolute top-0 right-0 min-w-5 h-5 px-1 rounded-full bg-garden text-white text-xs font-extrabold flex items-center justify-center">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Link>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => { setMenuPath(pathname); setMenuOpen(o => !o); }}
            aria-label="Your account"
            aria-expanded={menuOpen}
            className={`flex items-center gap-1.5 rounded-full pr-2 text-spruce transition-colors hover:bg-mint/40 ${focusRing}`}
          >
            <Avatar photoURL={userProfile?.photoURL} initial={name.charAt(0).toUpperCase()} />
            <FiChevronDown className={`w-4 h-4 transition-transform duration-200 ${menuOpen ? 'rotate-180' : ''}`} strokeWidth={2.5} aria-hidden="true" />
          </button>
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="absolute right-0 top-full mt-3 w-60 rounded-[6px] border border-spruce/10 bg-white p-2 shadow-[0_24px_48px_-20px_rgba(var(--shadow-rgb),0.45)]"
              >
                <p className="px-3 pt-2 pb-3 mb-2 border-b border-dotted border-spruce/30">
                  <span className="block truncate font-display text-xl font-semibold leading-tight tracking-[-0.02em] text-spruce">{name}</span>
                  {userProfile?.displayName && user.email && <span className="block truncate text-sm text-moss">{user.email}</span>}
                </p>
                <Link href={profile} onClick={() => setMenuOpen(false)} className={row}>Your profile</Link>
                <Link href="/profile/edit" onClick={() => setMenuOpen(false)} className={row}>Edit profile</Link>
                <button type="button" onClick={signOut} className={row}>Sign out</button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Phones get the tab bar, so only settings live up here. */}
      <button
        type="button"
        onClick={() => setSettingsOpen(true)}
        aria-label="Settings"
        aria-haspopup="dialog"
        className={`md:hidden ml-auto -mr-2.5 self-center ${roundButton}`}
      >
        <FiSettings className="w-[1.35rem] h-[1.35rem]" aria-hidden="true" />
      </button>
      <SettingsSheet open={settingsOpen} onClose={closeSettings} />
    </>
  );
}

/** The website's header: a sage strip across the top. On the home page it's part of the hero. */
export default function Header({ unread }: { unread: number }) {
  const { user } = useAuth();
  const isHome = usePathname() === '/';

  return (
    <header className={`w-full z-[100] ${isHome ? 'absolute' : 'paper-grain bg-pistachio'}`}>
      <div className="container mx-auto max-w-7xl px-6 h-16 md:h-20 flex items-stretch gap-3 md:gap-6 lg:gap-10">
        <Link href="/" aria-label="Syft home" className={`shrink-0 self-center rounded-lg transition-opacity hover:opacity-80 ${focusRing}`}>
          <Logo className="h-[42px] md:h-[52px] w-auto" />
        </Link>
        <Suspense fallback={null}>
          {user ? <SignedInNav user={user} unread={unread} /> : <SignedOutNav />}
        </Suspense>
      </div>
    </header>
  );
}
