'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import type { IconType } from 'react-icons';
import { FiBookOpen, FiUsers, FiPlus, FiBell, FiUser } from 'react-icons/fi';

type TabKey = 'recipes' | 'friends' | 'add' | 'activity' | 'me';

function activeTab(pathname: string, tab: string | null, uid: string): TabKey | null {
  if (pathname.startsWith('/add-recipe')) return 'add';
  if (pathname === '/recipes' || pathname.startsWith('/recipes/')) return 'recipes';
  if (pathname === '/profile/edit') return 'me';
  if (pathname === `/profile/${uid}` || pathname.startsWith(`/profile/${uid}/`)) {
    if (tab === 'friends') return 'friends';
    if (tab === 'notifications') return 'activity';
    return 'me';
  }
  return null;
}

/** The app's bottom navigation. Only shown in the Android app, signed in. */
export default function AppTabBar({ uid, activityCount }: { uid: string; activityCount: number }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = activeTab(pathname, searchParams.get('tab'), uid);

  const tabs: { key: TabKey; label: string; href: string; icon: IconType; badge?: number }[] = [
    { key: 'recipes', label: 'Recipes', href: '/recipes', icon: FiBookOpen },
    { key: 'friends', label: 'Friends', href: `/profile/${uid}?tab=friends`, icon: FiUsers },
    { key: 'add', label: 'Add', href: '/add-recipe', icon: FiPlus },
    { key: 'activity', label: 'Activity', href: `/profile/${uid}?tab=notifications`, icon: FiBell, badge: activityCount },
    { key: 'me', label: 'Me', href: `/profile/${uid}?tab=recipes`, icon: FiUser },
  ];

  return (
    <nav
      aria-label="Main"
      className="fixed bottom-0 inset-x-0 z-[90] bg-white border-t border-spruce/10 shadow-[0_-12px_30px_-22px_rgba(var(--shadow-rgb),0.45)] pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid grid-cols-5 h-16 max-w-lg mx-auto">
        {tabs.map(({ key, label, href, icon: Icon, badge }) => {
          const active = current === key;

          if (key === 'add') {
            return (
              <li key={key} className="flex justify-center">
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className="-mt-5 flex flex-col items-center gap-2"
                >
                  <span className="w-14 h-14 rounded-full bg-garden text-white flex items-center justify-center ring-4 ring-white shadow-[0_10px_20px_-8px_rgba(var(--shadow-rgb),0.6)]">
                    <Icon className="w-6 h-6" strokeWidth={2.5} aria-hidden="true" />
                  </span>
                  <span className={`text-[0.7rem] font-bold leading-none ${active ? 'text-garden' : 'text-moss'}`}>{label}</span>
                </Link>
              </li>
            );
          }

          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className="h-full flex flex-col items-center justify-center gap-1"
              >
                <span
                  className={`relative w-14 h-8 rounded-full flex items-center justify-center transition-colors ${
                    active ? 'bg-pistachio text-garden' : 'text-moss'
                  }`}
                >
                  <Icon className="w-[1.35rem] h-[1.35rem]" strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
                  {badge ? (
                    <span className="absolute top-0 right-2.5 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-paprika-deep text-white text-[0.65rem] font-extrabold flex items-center justify-center ring-2 ring-white">
                      {badge > 9 ? '9+' : badge}
                      <span className="sr-only"> new</span>
                    </span>
                  ) : null}
                </span>
                <span className={`text-[0.7rem] font-bold leading-none ${active ? 'text-garden' : 'text-moss'}`}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
