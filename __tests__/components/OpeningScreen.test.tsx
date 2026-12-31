import { act, render, screen } from '@testing-library/react';
import OpeningScreen, { HoldOpeningScreen } from '@/app/components/OpeningScreen';

const { renderToString } = jest.requireActual<typeof import('react-dom/server')>('react-dom/server.node');

const words = 'Sifting out the clutter.';
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });

it('is in the HTML the server sends, with a way out that needs no code', () => {
  const html = renderToString(<OpeningScreen loading />);
  expect(html).toContain(words);
  expect(html).toContain('<a href=""');
});

it('fades out and goes away once there is a page', () => {
  const view = render(<OpeningScreen loading />);
  expect(screen.getByRole('status')).toHaveTextContent(words);
  view.rerender(<OpeningScreen loading={false} />);
  expect(screen.queryByRole('status')).not.toBeInTheDocument(); // hidden from screen readers at once
  wait(300);
  expect(screen.queryByText(words)).not.toBeInTheDocument();
});

it('stays up while a page has nothing to show yet, as the same element', () => {
  const view = render(<><OpeningScreen loading /></>);
  const first = screen.getByRole('status');
  view.rerender(<><OpeningScreen loading={false} /><HoldOpeningScreen /></>);
  wait(1000);
  expect(screen.getByRole('status')).toBe(first); // so the drawing never restarts
  view.rerender(<><OpeningScreen loading={false} /></>);
  wait(300);
  expect(screen.queryByText(words)).not.toBeInTheDocument();
});

it('comes back if a page needs it later', () => {
  const view = render(<><OpeningScreen loading={false} /></>);
  wait(300);
  expect(screen.queryByText(words)).not.toBeInTheDocument();
  view.rerender(<><OpeningScreen loading={false} /><HoldOpeningScreen /></>);
  expect(screen.getByRole('status')).toHaveTextContent(words);
});
