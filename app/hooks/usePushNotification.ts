'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/app/context/AuthContext';
import { disableNativePush, enableNativePush, hasNativePush, nativePushChoice, nativePushState } from '@/app/lib/nativePush';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map(c => c.charCodeAt(0)));
}

/** Notifications on this device: through the Android app when we're in it, otherwise the browser. */
export function usePushNotification() {
  const { user } = useAuth();
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  /** Turned off for Syft in the browser's or phone's settings, where we can't ask again. */
  const [isBlocked, setIsBlocked] = useState(false);

  useEffect(() => {
    setIsSupported(hasNativePush() || ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window));
  }, []);

  useEffect(() => {
    if (!isSupported || !user) return;
    if (hasNativePush()) {
      const refresh = () => {
        nativePushState().then(state => {
          setIsBlocked(state === 'denied');
          setIsSubscribed(state === 'granted' && nativePushChoice() === 'on');
        }).catch(() => {});
      };
      refresh();
      // Coming back from the phone's settings.
      document.addEventListener('visibilitychange', refresh);
      return () => document.removeEventListener('visibilitychange', refresh);
    }
    setIsBlocked(Notification.permission === 'denied');
    navigator.serviceWorker.ready.then(reg => {
      reg.pushManager.getSubscription().then(sub => setIsSubscribed(!!sub));
    });
  }, [isSupported, user]);

  const subscribe = async (): Promise<boolean> => {
    if (!isSupported || !user) return false;
    if (hasNativePush()) {
      const on = await enableNativePush(user).catch(() => false);
      setIsSubscribed(on);
      setIsBlocked(await nativePushState().catch(() => 'denied') === 'denied');
      return on;
    }
    const permission = await Notification.requestPermission();
    setIsBlocked(permission === 'denied');
    if (permission !== 'granted') return false;

    const reg = await navigator.serviceWorker.ready;
    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
    });

    const token = await user.getIdToken();
    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ subscription }),
    });

    if (res.ok) {
      setIsSubscribed(true);
      return true;
    }
    return false;
  };

  const unsubscribe = async (): Promise<boolean> => {
    if (!isSupported || !user) return false;
    if (hasNativePush()) {
      const off = await disableNativePush(user).catch(() => false);
      if (off) setIsSubscribed(false);
      return off;
    }
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();

    const token = await user.getIdToken();
    await fetch('/api/push/subscribe', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    setIsSubscribed(false);
    return true;
  };

  return { isSubscribed, isSupported, isBlocked, subscribe, unsubscribe };
}
