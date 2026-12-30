/**
 * Pages that need an account, with everything under them unless `exact`. AuthContext sends
 * signed-out visitors from these to sign in. Everything else stays put, so a wrong address
 * gets the 404. Admin pages aren't here on purpose: AdminGate shows outsiders the 404 too.
 */
const PRIVATE_PAGES: { path: string; exact?: boolean }[] = [
  { path: '/recipes', exact: true }, // single recipes can be shared, and check access themselves
  { path: '/recipes/edit' },
  { path: '/profile/edit' },
  { path: '/add-recipe' },
  { path: '/billing' },
  { path: '/save-to-syft' },
];

export function needsSignIn(pathname: string): boolean {
  return PRIVATE_PAGES.some(({ path, exact }) =>
    pathname === path || (!exact && pathname.startsWith(`${path}/`)));
}
