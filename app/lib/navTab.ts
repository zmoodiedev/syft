export type NavTab = 'recipes' | 'friends' | 'add' | 'activity' | 'me';

/** Which part of the signed-in app a page belongs to, for the header and the phone tab bar. */
export function navTab(pathname: string, tab: string | null, uid: string): NavTab | null {
  if (pathname.startsWith('/add-recipe')) return 'add';
  if (pathname === '/recipes' || pathname.startsWith('/recipes/')) return 'recipes';
  if (pathname === '/profile/edit' || pathname === '/billing') return 'me';
  if (pathname === `/profile/${uid}` || pathname.startsWith(`/profile/${uid}/`)) {
    if (tab === 'friends') return 'friends';
    if (tab === 'notifications') return 'activity';
    return 'me';
  }
  return null;
}
