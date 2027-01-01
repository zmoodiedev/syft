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

/**
 * Pages that read the same to everyone. They're drawn on the server, under the opening screen, so
 * search engines get their words, and signed-out visitors see them without waiting for sign-in.
 */
const SAME_FOR_EVERYONE = new Set([
  '/', '/about', '/contact', '/cookie-preferences', '/delete-account', '/pricing', '/privacy-policy',
  '/roadmap', '/terms-of-service',
]);

/** Takes the route's segments, not the address: the app's / is really /welcome (middleware.ts). */
export function showsBeforeSignIn(segments: string[]): boolean {
  return SAME_FOR_EVERYONE.has(`/${segments.filter(s => !s.startsWith('(')).join('/')}`);
}

export function needsSignIn(pathname: string): boolean {
  return PRIVATE_PAGES.some(({ path, exact }) =>
    pathname === path || (!exact && pathname.startsWith(`${path}/`)));
}
