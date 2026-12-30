import { navTab } from '@/app/lib/navTab';

describe('navTab', () => {
  it.each([
    ['/recipes', null, 'recipes'],
    ['/recipes/abc', null, 'recipes'],
    ['/add-recipe', null, 'add'],
    ['/add-recipe/clip', null, 'add'],
    ['/profile/me', null, 'me'],
    ['/profile/me', 'recipes', 'me'],
    ['/profile/me', 'friends', 'friends'],
    ['/profile/me', 'notifications', 'activity'],
    ['/profile/edit', null, 'me'],
    ['/billing', null, 'me'],
  ])('%s with tab %s is %s', (path, tab, expected) => {
    expect(navTab(path, tab, 'me')).toBe(expected);
  });

  it("marks nothing on the home page, public pages, or someone else's profile", () => {
    for (const path of ['/', '/about', '/profile/someone-else']) expect(navTab(path, 'friends', 'me')).toBeNull();
  });
});
