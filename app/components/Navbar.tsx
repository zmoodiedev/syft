'use client'

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from "../context/AuthContext";
import { useRouter, usePathname } from "next/navigation";
import { useFriends } from '@/app/context/FriendsContext';
import { getUnreadNotificationCount } from '../lib/notification';
import { getUserRecipeCount } from '@/app/lib/recipe';
import { TIER_FEATURES } from '@/app/lib/tiers';
import UpgradeModal from './UpgradeModal';

/** Text link with an amber underline that grows on hover and stays when active. */
function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
    return (
        <Link
            href={href}
            aria-current={active ? 'page' : undefined}
            className="group relative px-3 py-2 text-sm font-bold text-cast-iron/70 hover:text-cast-iron aria-[current=page]:text-cast-iron transition-colors"
        >
            {children}
            <span
                className={`absolute left-3 right-3 bottom-0.5 h-[2px] rounded-full bg-tomato origin-left transition-transform duration-300 ${
                    active ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                }`}
                aria-hidden="true"
            />
        </Link>
    );
}

function Avatar({ photoURL, initial, size = 40 }: { photoURL?: string | null; initial: string; size?: number }) {
    if (photoURL) {
        return (
            <Image
                src={photoURL}
                alt=""
                width={size}
                height={size}
                className="rounded-full object-cover ring-2 ring-white shadow-sm"
                style={{ width: size, height: size }}
                data-extension-ignore="true"
            />
        );
    }
    return (
        <span
            className="rounded-full bg-tomato/15 text-tomato font-display font-semibold flex items-center justify-center ring-2 ring-white"
            style={{ width: size, height: size, fontSize: size * 0.42 }}
        >
            {initial}
        </span>
    );
}

function CountBadge({ count, className = '' }: { count: number; className?: string }) {
    if (count <= 0) return null;
    return (
        <span className={`bg-tomato text-white text-[0.7rem] font-extrabold rounded-full min-w-5 h-5 px-1 flex items-center justify-center ring-2 ring-eggshell ${className}`}>
            {count}
        </span>
    );
}

export default function Navbar() {
    const { user, userProfile, logout } = useAuth();
    const { sharedRecipes } = useFriends();
    const router = useRouter();
    const pathname = usePathname();
    const [showDropdown, setShowDropdown] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setMounted(true);
        return () => setMounted(false);
    }, []);

    useEffect(() => {
        if (!user) return;

        const fetchNotificationCount = async () => {
            try {
                const count = await getUnreadNotificationCount(user.uid);
                setUnreadNotificationCount(count);
            } catch (error) {
                console.error('Error fetching notification count:', error);
            }
        };

        fetchNotificationCount();
        const interval = setInterval(fetchNotificationCount, 60000);

        const handleNotificationsRead = (e: Event) => {
            const count = (e as CustomEvent<{ count: number }>).detail.count;
            setUnreadNotificationCount(count);
        };
        window.addEventListener('syft:notifications-read', handleNotificationsRead);

        return () => {
            clearInterval(interval);
            window.removeEventListener('syft:notifications-read', handleNotificationsRead);
        };
    }, [user]);

    useEffect(() => {
        if (!mounted) return;

        const handleResize = () => {
            if (window.innerWidth >= 768 && mobileMenuOpen) {
                setMobileMenuOpen(false);
            }
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [mobileMenuOpen, mounted]);

    useEffect(() => {
        if (!mounted) return;

        if (mobileMenuOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }

        return () => {
            document.body.style.overflow = '';
        };
    }, [mobileMenuOpen, mounted]);

    // Close the user menu on outside click or Escape
    useEffect(() => {
        if (!showDropdown) return;
        const onPointer = (e: PointerEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setShowDropdown(false);
        };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowDropdown(false); };
        document.addEventListener('pointerdown', onPointer);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onPointer);
            document.removeEventListener('keydown', onKey);
        };
    }, [showDropdown]);

    // Close menus on navigation
    useEffect(() => {
        setShowDropdown(false);
        setMobileMenuOpen(false);
    }, [pathname]);

    const handleAddRecipe = async () => {
        setMobileMenuOpen(false);
        setShowDropdown(false);
        if (userProfile?.tier === 'Free' && user) {
            const count = await getUserRecipeCount(user.uid);
            if (count >= TIER_FEATURES['Free'].maxRecipes) {
                setShowUpgradeModal(true);
                return;
            }
        }
        router.push('/add-recipe');
    };

    const handleLogout = async () => {
        try {
            await logout();
            setMobileMenuOpen(false);
            setShowDropdown(false);
            router.push('/');
        } catch (error) {
            console.error('Failed to log out:', error);
        }
    };

    const displayName = userProfile?.displayName || user?.email || 'User';
    const initial = (userProfile?.displayName || user?.email || '?').charAt(0).toUpperCase();
    const badgeCount = sharedRecipes.length + unreadNotificationCount;

    const menuItems = user
        ? [
            { key: 'recipes', label: 'My Recipes', href: '/recipes' },
            { key: 'add', label: 'Add a recipe', onClick: handleAddRecipe },
            { key: 'friends', label: 'Friends', href: `/profile/${user.uid}?tab=friends` },
            { key: 'notifications', label: 'Notifications', href: `/profile/${user.uid}?tab=notifications`, count: unreadNotificationCount },
            { key: 'profile', label: 'Profile', href: `/profile/${user.uid}` },
        ]
        : [];

    const dropdownItemClass =
        'w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-cast-iron/80 hover:text-cast-iron hover:bg-cream rounded-xl transition-colors text-left';

    return (
        <>
        <UpgradeModal
            isOpen={showUpgradeModal}
            onClose={() => setShowUpgradeModal(false)}
            reason="recipe_limit"
        />
        <nav className="flex flex-row items-center flex-1" aria-label="Main">
            <ul className="hidden md:flex items-center gap-1">
                {user ? (
                    <li>
                        <NavLink href="/recipes" active={pathname === '/recipes'}>My Recipes</NavLink>
                    </li>
                ) : (
                    <>
                        <li><NavLink href="/pricing" active={pathname === '/pricing'}>Pricing</NavLink></li>
                        <li><NavLink href="/about" active={pathname === '/about'}>About</NavLink></li>
                    </>
                )}
            </ul>

            <div className="ml-auto flex items-center gap-3 sm:gap-4">
            {user ? (
                <>
                    {/* Primary action, desktop */}
                    <button
                        onClick={handleAddRecipe}
                        aria-current={pathname === '/add-recipe' ? 'page' : undefined}
                        className="hidden md:inline-flex group items-center gap-2.5 rounded-full bg-cast-iron text-cream pl-1.5 pr-5 py-1.5 text-sm font-bold shadow-[0_10px_24px_-12px_rgba(44,26,14,0.6)] transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tomato"
                        data-extension-ignore="true"
                    >
                        <span className="w-7 h-7 rounded-full bg-tomato text-white flex items-center justify-center transition-transform duration-300 group-hover:rotate-90">
                            <svg viewBox="0 0 20 20" className="w-3.5 h-3.5" fill="none" aria-hidden="true">
                                <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                            </svg>
                        </span>
                        Add a recipe
                    </button>

                    {/* User menu, desktop */}
                    <div
                        ref={dropdownRef}
                        className="relative hidden md:block"
                        onMouseEnter={() => setShowDropdown(true)}
                        onMouseLeave={() => setShowDropdown(false)}
                    >
                        <button
                            onClick={() => setShowDropdown((s) => !s)}
                            className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 hover:bg-cast-iron/5 transition-colors"
                            aria-label="User menu"
                            aria-haspopup="menu"
                            aria-expanded={showDropdown}
                            data-extension-ignore="true"
                        >
                            <span className="relative">
                                <Avatar photoURL={userProfile?.photoURL} initial={initial} size={36} />
                                <CountBadge count={badgeCount} className="absolute -top-1.5 -right-1.5" />
                            </span>
                            <span className="text-sm font-bold text-cast-iron max-w-[10rem] truncate">{displayName}</span>
                            <svg viewBox="0 0 20 20" className={`w-3.5 h-3.5 text-cast-iron/60 transition-transform duration-200 ${showDropdown ? 'rotate-180' : ''}`} fill="none" aria-hidden="true">
                                <path d="M5 8l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>

                        <AnimatePresence>
                            {showDropdown && (
                                <motion.div
                                    className="absolute right-0 top-full pt-2 w-64 z-10"
                                    initial={{ opacity: 0, y: -6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -6 }}
                                    transition={{ duration: 0.18, ease: 'easeOut' }}
                                    data-extension-ignore="true"
                                >
                                    <div role="menu" className="paper-grain bg-eggshell rounded-2xl border border-cast-iron/10 shadow-[0_24px_48px_-20px_rgba(44,26,14,0.35)] p-2">
                                        <div className="px-4 pt-3 pb-4 mb-1 border-b border-cast-iron/10">
                                            <p className="font-display text-lg font-semibold text-cast-iron leading-tight truncate">{displayName}</p>
                                            {userProfile?.displayName && user.email && (
                                                <p className="text-xs text-steel truncate mt-0.5">{user.email}</p>
                                            )}
                                        </div>
                                        <Link role="menuitem" href={`/profile/${user.uid}`} className={dropdownItemClass} data-extension-ignore="true">
                                            <i className="fa-solid fa-user w-4 text-center text-steel" aria-hidden="true" />
                                            Profile
                                        </Link>
                                        <Link role="menuitem" href={`/profile/${user.uid}?tab=friends`} className={dropdownItemClass} data-extension-ignore="true">
                                            <i className="fa-solid fa-users w-4 text-center text-steel" aria-hidden="true" />
                                            Friends
                                        </Link>
                                        <Link role="menuitem" href={`/profile/${user.uid}?tab=notifications`} className={dropdownItemClass} data-extension-ignore="true">
                                            <i className="fa-solid fa-bell w-4 text-center text-steel" aria-hidden="true" />
                                            Notifications
                                            <CountBadge count={unreadNotificationCount} className="ml-auto ring-0" />
                                        </Link>
                                        <div className="my-1.5 border-t border-cast-iron/10" />
                                        <button role="menuitem" onClick={handleLogout} className={dropdownItemClass} data-extension-ignore="true">
                                            <i className="fa-solid fa-right-from-bracket w-4 text-center text-steel" aria-hidden="true" />
                                            Sign out
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Menu toggle, mobile */}
                    <button
                        className="md:hidden relative z-[110] w-11 h-11 -mr-1 rounded-full flex items-center justify-center text-cast-iron"
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                        aria-expanded={mobileMenuOpen}
                        data-extension-ignore="true"
                    >
                        <span className="relative w-6 h-3.5" aria-hidden="true">
                            <span className={`absolute left-0 w-6 h-[2px] rounded-full bg-current transition-all duration-300 ${mobileMenuOpen ? 'top-1.5 rotate-45' : 'top-0'}`} />
                            <span className={`absolute left-0 h-[2px] rounded-full bg-current transition-all duration-300 ${mobileMenuOpen ? 'top-1.5 w-6 -rotate-45' : 'top-3 w-4'}`} />
                        </span>
                        {!mobileMenuOpen && <CountBadge count={badgeCount} className="absolute top-0.5 right-0" />}
                    </button>

                    <AnimatePresence>
                        {mobileMenuOpen && (
                            <motion.div
                                className="paper-grain fixed inset-0 bg-eggshell z-[100] flex flex-col overflow-y-auto md:hidden"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.25 }}
                                data-extension-ignore="true"
                            >
                                <div className="flex flex-col min-h-full px-6 pt-24 pb-10">
                                    <Link
                                        href={`/profile/${user.uid}`}
                                        className="flex items-center gap-4 pb-6 mb-2 border-b-2 border-cast-iron"
                                        onClick={() => setMobileMenuOpen(false)}
                                    >
                                        <Avatar photoURL={userProfile?.photoURL} initial={initial} size={52} />
                                        <span className="min-w-0">
                                            <span className="block font-display text-2xl font-semibold text-cast-iron leading-tight truncate">{displayName}</span>
                                            <span className="block text-sm text-steel">View your profile</span>
                                        </span>
                                    </Link>

                                    <ol>
                                        {menuItems.map((item, i) => {
                                            const inner = (
                                                <>
                                                    <span className="font-display italic text-tomato text-lg w-8 shrink-0">{String(i + 1).padStart(2, '0')}</span>
                                                    <span className="font-display text-[2rem] leading-tight font-semibold text-cast-iron">{item.label}</span>
                                                    {item.count ? <CountBadge count={item.count} className="ml-auto ring-0" /> : null}
                                                </>
                                            );
                                            const cls = 'w-full flex items-baseline gap-3 py-4 border-b border-cast-iron/15 text-left';
                                            return (
                                                <motion.li
                                                    key={item.key}
                                                    initial={{ opacity: 0, y: 12 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ duration: 0.35, delay: 0.05 + i * 0.05 }}
                                                >
                                                    {item.href ? (
                                                        <Link href={item.href} className={cls} onClick={() => setMobileMenuOpen(false)} data-extension-ignore="true">
                                                            {inner}
                                                        </Link>
                                                    ) : (
                                                        <button onClick={item.onClick} className={cls} data-extension-ignore="true">
                                                            {inner}
                                                        </button>
                                                    )}
                                                </motion.li>
                                            );
                                        })}
                                    </ol>

                                    <button
                                        onClick={handleLogout}
                                        className="mt-auto pt-10 self-start text-sm font-extrabold uppercase tracking-[0.2em] text-steel hover:text-cast-iron"
                                        data-extension-ignore="true"
                                    >
                                        Sign out
                                    </button>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </>
            ) : (
                <>
                    <Link
                        href="/login"
                        className="text-sm font-bold text-cast-iron/70 hover:text-cast-iron px-2 py-2 transition-colors"
                    >
                        Sign in
                    </Link>
                    <Link
                        href="/signup"
                        className="inline-flex items-center rounded-full bg-cast-iron text-cream px-5 py-2.5 text-sm font-bold shadow-[0_10px_24px_-12px_rgba(44,26,14,0.6)] transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tomato"
                    >
                        Sign up
                    </Link>
                </>
            )}
            </div>
        </nav>
        </>
    );
}
