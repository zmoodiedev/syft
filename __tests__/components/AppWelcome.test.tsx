import { act, fireEvent, render, screen } from '@testing-library/react';
import AppWelcome from '@/app/components/AppWelcome';
import * as startScreen from '@/app/lib/startScreen';

const replace = jest.fn();
const router = { replace };
let auth: { user: object | null; loading: boolean };
let inApp = true;
jest.mock('next/navigation', () => ({ useRouter: () => router }));
jest.mock('@/app/context/AuthContext', () => ({ useAuth: () => auth }));
jest.mock('@/app/hooks/useInApp', () => ({ useInApp: () => inApp }));
jest.mock('@/app/lib/startScreen');

const lib = jest.mocked(startScreen);

/** cookie: signed in on this phone before. loadedHere: the start screen was a full page load. */
function open(state: { user?: boolean; loading?: boolean; cookie?: boolean; loadedHere?: boolean }) {
  auth = { user: state.user ? { uid: 'u1' } : null, loading: !!state.loading };
  lib.loadedAsStartScreen.mockReturnValue(state.loadedHere ?? true);
  act(() => { render(<AppWelcome signedInBefore={!!state.cookie} />); });
}

beforeEach(() => { jest.clearAllMocks(); inApp = true; });

const pitch = () => screen.queryByRole('heading', { level: 1 });

it('shows the pitch, and stays put, on a first launch', () => {
  open({});
  expect(pitch()).toBeInTheDocument();
  expect(lib.fullLoad).not.toHaveBeenCalled();
});

it('waits on a plain page while a signed-in phone checks the session, then opens the cookbook', () => {
  open({ cookie: true, loading: true });
  expect(pitch()).not.toBeInTheDocument();
  expect(lib.fullLoad).not.toHaveBeenCalled();
  open({ cookie: true, user: true });
  expect(replace).toHaveBeenCalledWith('/recipes');
  expect(lib.fullLoad).not.toHaveBeenCalled();
});

it('leaves with a full load if it was drawn behind the status bar', () => {
  open({ user: true });
  expect(lib.setSignedInCookie).toHaveBeenCalledWith(true);
  expect(lib.fullLoad).toHaveBeenCalledWith('/recipes', true);
  expect(replace).not.toHaveBeenCalled();
});

it.each([
  ['after signing out', { cookie: true }],
  ['when reached from another page', { loadedHere: false }],
])('loads itself again %s', (_, state) => {
  open(state);
  expect(pitch()).not.toBeInTheDocument();
  expect(lib.setSignedInCookie).toHaveBeenCalledWith(false);
  expect(lib.fullLoad).toHaveBeenCalledWith('/welcome', true);
});

it('opens sign-in and sign-up with a full load in the app only', () => {
  open({});
  fireEvent.click(screen.getByText('I already have an account'));
  expect(lib.fullLoad).toHaveBeenCalledWith('/login');
});

it('never forces a load on the website', () => {
  inApp = false;
  open({ loadedHere: false });
  expect(pitch()).toBeInTheDocument();
  expect(lib.fullLoad).not.toHaveBeenCalled();
});
