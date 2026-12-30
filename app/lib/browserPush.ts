/**
 * Before signing out, so the next person on this browser doesn't get your notifications.
 * Only this browser: our server drops the dead address the next time it tries it.
 */
export async function forgetBrowserPush(): Promise<void> {
  const forget = async () => {
    const reg = await navigator.serviceWorker?.getRegistration();
    await (await reg?.pushManager?.getSubscription())?.unsubscribe();
  };
  // Don't hold up signing out for long.
  await Promise.race([forget().catch(() => {}), new Promise(resolve => setTimeout(resolve, 3000))]);
}
