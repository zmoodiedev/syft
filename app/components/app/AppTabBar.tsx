'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import type { IconType } from 'react-icons';
import { FiBookOpen, FiUsers, FiPlus, FiBell, FiUser } from 'react-icons/fi';
import { navTab, type NavTab } from '@/app/lib/navTab';

/**
 * The bottom navigation for signed-in people: always in the Android app, and on phone-sized
 * screens on the website. Cream, to run into the phone's own navigation bar below it.
 */
export default function AppTabBar({ uid, activityCount, phoneOnly }: { uid: string; activityCount: number; phoneOnly: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = navTab(pathname, searchParams.get('tab'), uid);

  const tabs: { key: NavTab; label: string; href: string; icon: IconType; badge?: number }[] = [
    { key: 'recipes', label: 'Recipes', href: '/recipes', icon: FiBookOpen },
    { key: 'friends', label: 'Friends', href: `/profile/${uid}?tab=friends`, icon: FiUsers },
    { key: 'add', label: 'Add', href: '/add-recipe', icon: FiPlus },
    { key: 'activity', label: 'Activity', href: `/profile/${uid}?tab=notifications`, icon: FiBell, badge: activityCount },
    { key: 'me', label: 'Me', href: `/profile/${uid}?tab=recipes`, icon: FiUser },
  ];

  return (
    <nav
      aria-label="Main"
      className={`fixed bottom-0 inset-x-0 z-[90] bg-mint border-t border-spruce/15 shadow-[0_-14px_30px_-22px_rgba(var(--shadow-rgb),0.5)] pb-[env(safe-area-inset-bottom)] ${phoneOnly ? 'md:hidden' : ''}`}
    >
      <ul className="grid grid-cols-5 h-[4.25rem] max-w-lg mx-auto px-1.5">
        {tabs.map(({ key, label, href, icon: Icon, badge }) => {
          const active = current === key;

          // A little stack of recipe pages, like the ones on the home page.
          if (key === 'add') {
            return (
              <li key={key} className="flex justify-center">
                <Link href={href} aria-current={active ? 'page' : undefined} className="group -mt-2 flex flex-col items-center gap-2">
                  <span className="relative w-[2.9rem] h-[3.1rem]">
                    <span className="absolute inset-0 rounded-[5px] bg-lemon rotate-[9deg]" aria-hidden="true" />
                    <span className="absolute inset-0 rounded-[5px] bg-garden text-white -rotate-3 flex items-center justify-center shadow-[0_10px_18px_-8px_rgba(var(--shadow-rgb),0.6)] transition-transform group-active:rotate-0">
                      <Icon className="w-6 h-6" strokeWidth={2.5} aria-hidden="true" />
                    </span>
                  </span>
                  <span className="text-xs font-bold leading-none text-spruce">{label}</span>
                </Link>
              </li>
            );
          }

          return (
            <li key={key} className="py-1.5 px-0.5">
              <Link href={href} aria-current={active ? 'page' : undefined} className="relative h-full flex flex-col items-center justify-center gap-1.5 text-spruce">
                {/* A slip of sage paper marks where you are. */}
                {active && <span className="absolute inset-0 rounded-[6px] bg-pistachio -rotate-2" aria-hidden="true" />}
                <span className="relative">
                  <Icon className="w-[1.4rem] h-[1.4rem]" strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
                  {badge ? (
                    <span className="absolute -top-2 -right-3 min-w-[1.15rem] h-[1.15rem] px-1 rounded-full bg-garden text-white text-[0.68rem] font-extrabold flex items-center justify-center">
                      {badge > 9 ? '9+' : badge}
                      <span className="sr-only"> new</span>
                    </span>
                  ) : null}
                </span>
                <span className="relative text-xs font-bold leading-none">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
