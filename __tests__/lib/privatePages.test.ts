import { readdirSync } from 'fs';
import { join } from 'path';
import { needsSignIn } from '@/app/lib/privatePages';

/** Pages a signed-out visitor stays on. Some, like /recipes/[slug], handle access themselves. */
const OPEN = [
  '/', '/about', '/admin', '/admin/migrate', '/admin/set-admin', '/admin/test-subscription',
  '/auth/action', '/coming-soon', '/contact', '/cookie-preferences', '/delete-account',
  '/forgot-password', '/login', '/pricing', '/privacy-policy', '/profile/[id]',
  '/profile/[id]/recipes', '/recipes/[slug]',
  '/recipes/shared/[shareId]', '/roadmap', '/signup', '/terms-of-service', '/welcome',
];
const PRIVATE = ['/add-recipe', '/add-recipe/clip', '/billing', '/profile/edit', '/recipes', '/recipes/edit/[id]', '/save-to-syft'];

function pages(dir: string, route = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.isDirectory()) return pages(join(dir, e.name), e.name.startsWith('(') ? route : `${route}/${e.name}`);
    return e.name === 'page.tsx' ? [route || '/'] : [];
  });
}

// A new page fails here until it's added to one list, and to privatePages.ts if it's private.
it('has every page sorted into open or private', () => {
  expect(pages(join(process.cwd(), 'app')).sort()).toEqual([...OPEN, ...PRIVATE].sort());
});

it.each(PRIVATE)('%s needs sign-in', (p) => expect(needsSignIn(p)).toBe(true));
it.each(OPEN)('%s stays open', (p) => expect(needsSignIn(p)).toBe(false));
it.each(['/nope', '/recipe', '/billings', '/add-recipes'])('%s gets the 404, not sign-in', (p) =>
  expect(needsSignIn(p)).toBe(false));
