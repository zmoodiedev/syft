import { act, render, screen } from '@testing-library/react';
import { AuthProvider } from '@/app/context/AuthContext';

const { renderToString } = jest.requireActual<typeof import('react-dom/server')>('react-dom/server.node');

let segments: string[];
let tellAuth: (user: null) => Promise<void>;
const router = { push: jest.fn(), replace: jest.fn() };
jest.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/',
  useSelectedLayoutSegments: () => segments,
}));
jest.mock('@/app/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('firebase/firestore', () => ({}));
jest.mock('firebase/auth', () => ({
  GoogleAuthProvider: class {},
  getRedirectResult: async () => null,
  onAuthStateChanged: (_auth: unknown, cb: typeof tellAuth) => { tellAuth = cb; return () => {}; },
}));

const page = <AuthProvider><h1>The page</h1></AuthProvider>;
beforeEach(() => localStorage.clear());

it.each([['home', ['(main)']], ['pricing', ['(main)', 'pricing']], ['about', ['(main)', 'about']]])(
  "puts the %s page's words in the server's HTML, under the opening screen", (_name, route) => {
    segments = route;
    const html = renderToString(page);
    expect(html).toContain('The page');
    // The opening screen comes first, so it shows before a slow connection has fetched the rest.
    expect(html.indexOf('Sifting out the clutter.')).toBeGreaterThan(-1);
    expect(html.indexOf('Sifting out the clutter.')).toBeLessThan(html.indexOf('The page'));
  });

it.each([['the cookbook', ['(main)', 'recipes']], ['one recipe', ['(main)', 'recipes', 'abc']], ["the app's start screen", ['(auth)', 'welcome']]])(
  'keeps %s out of it until sign-in is known', (_name, route) => {
    segments = route;
    expect(renderToString(page)).not.toContain('The page');
  });

it('shows an open page at once to someone new', () => {
  segments = ['(main)'];
  render(page);
  expect(screen.getByText('The page')).toBeInTheDocument();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

it('waits for sign-in in the app', () => {
  const agent = jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Android SyftApp/1.1');
  segments = ['(main)', 'about'];
  render(page);
  expect(screen.getByRole('status')).toBeInTheDocument();
  agent.mockRestore();
});

it('waits for sign-in if someone was signed in here before, and forgets them once they are not', async () => {
  localStorage.setItem('syft_signed_in', '1');
  segments = ['(main)'];
  render(page);
  expect(screen.getByRole('status')).toHaveTextContent('Sifting out the clutter.');
  await act(() => tellAuth(null));
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(localStorage.getItem('syft_signed_in')).toBeNull();
});
