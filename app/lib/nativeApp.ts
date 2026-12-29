/**
 * Calls into the Android app's native plugins (mobile/android/.../*Plugin.java), through the
 * bridge Capacitor injects into the page. Null outside the app, so the site needs no Capacitor
 * package and works the same in a normal browser.
 */
type Bridge = {
  PluginHeaders?: { name: string }[];
  nativePromise: <T>(plugin: string, method: string, options?: object) => Promise<T>;
};

function bridge(): Bridge | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: Bridge }).Capacitor;
  return cap?.nativePromise ? cap : null;
}

/** A plugin's methods, or null if this page isn't running in an app build that has it. */
export function nativePlugin(name: string) {
  const cap = bridge();
  if (!cap?.PluginHeaders?.some(h => h.name === name)) return null;
  return <T = void>(method: string, options?: object) => cap.nativePromise<T>(name, method, options);
}

/** Links the server reads itself (from the post's caption), in the app and on the web. */
export const SERVER_HANDLED =
  /^https?:\/\/([^/]*\.)?(tiktok\.com|instagram\.com|youtube\.com|youtu\.be|facebook\.com|fb\.watch)(\/|$)/i;

/**
 * In the app, reads the recipe at a link on the phone, the same way sharing does, and opens it
 * in the add form. Resolves true once the app has taken over; false if it can't (not in the
 * app, an older app build, or a link the server should handle).
 */
export async function readOnPhone(url: string): Promise<boolean> {
  const call = nativePlugin('RecipeReader');
  if (!call || SERVER_HANDLED.test(url)) return false;
  try {
    await call('read', { url });
    return true;
  } catch {
    return false;
  }
}
