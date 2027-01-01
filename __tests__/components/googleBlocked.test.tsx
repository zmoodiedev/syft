import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import SignIn from '@/app/components/SignIn';

const signInWithGoogle = jest.fn();
jest.mock('@/app/context/AuthContext', () => ({ useAuth: () => ({ signIn: jest.fn(), signInWithGoogle }) }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const fail = (code: string) => signInWithGoogle.mockRejectedValueOnce(Object.assign(new Error(code), { code }));
const press = () => fireEvent.click(screen.getByRole('button', { name: /google/i }));

beforeEach(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { jest.restoreAllMocks(); });

it.each([
  ['auth/popup-blocked', /Allow pop-ups for Syft/],
  ['auth/internal-error', /ad or privacy blocker/],
  ['auth/unauthorized-domain', /Failed to sign in with Google/],
])('explains %s', async (code, message) => {
  render(<SignIn />);
  fail(code);
  press();
  expect(await screen.findByText(message)).toBeInTheDocument();
});

it('brings the message into view', async () => {
  const scroll = jest.fn();
  window.HTMLElement.prototype.scrollIntoView = scroll;
  window.matchMedia = jest.fn().mockReturnValue({ matches: true });
  render(<SignIn />);
  fail('auth/popup-blocked');
  press();
  await screen.findByText(/Allow pop-ups/);
  expect(scroll).toHaveBeenCalledWith({ block: 'nearest', behavior: 'auto' });
});

it('clears the message on the next try', async () => {
  render(<SignIn />);
  fail('auth/popup-blocked');
  press();
  await screen.findByText(/Allow pop-ups/);
  fail('auth/cancelled-popup-request');
  press();
  await waitFor(() => expect(screen.queryByText(/Allow pop-ups/)).not.toBeInTheDocument());
});
