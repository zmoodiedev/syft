import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { getUnreadNotificationCount } from '@/app/lib/notification';

/** Unread notifications for the signed-in user, refreshed every minute and when they're read. */
export function useUnreadNotifications(user: User | null): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!user) return;

    const refresh = async () => {
      try {
        setCount(await getUnreadNotificationCount(user.uid));
      } catch (error) {
        console.error('Error fetching notification count:', error);
      }
    };

    refresh();
    const interval = setInterval(refresh, 60000);
    const onRead = (e: Event) => setCount((e as CustomEvent<{ count: number }>).detail.count);
    window.addEventListener('syft:notifications-read', onRead);

    return () => {
      clearInterval(interval);
      window.removeEventListener('syft:notifications-read', onRead);
    };
  }, [user]);

  return user ? count : 0;
}
