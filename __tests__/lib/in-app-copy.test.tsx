/** @jest-environment jsdom */
import { renderToString } from 'react-dom/server';
import { act } from 'react';
import { createRoot } from 'react-dom/client';

let mockInApp = true;
jest.mock('@/app/hooks/useInApp', () => ({ useInApp: () => mockInApp }));

import RecipeLimitBanner from '@/app/components/RecipeLimitBanner';
import LapsedBanner from '@/app/components/LapsedBanner';
import NotInApp from '@/app/components/NotInApp';

/**
 * Google Play lets the app say Pro is on our website, but not link to it, show prices or have
 * upgrade buttons (see useInApp).
 */
const screens = {
  'recipe limit banner': <RecipeLimitBanner count={13} limit={15} onUpgradeClick={() => {}} />,
  'lapsed banner': <LapsedBanner lockedCount={3} onReactivateClick={() => {}} />,
  'plans page': <NotInApp />,
};

describe.each(Object.entries(screens))('%s in the app', (_name, screen) => {
  beforeEach(() => { mockInApp = true; });
  it('says Pro is on the website, with nothing to buy or link to it', () => {
    const html = renderToString(screen);
    expect(html).toContain('Syft website');
    expect(html).not.toMatch(/href="[^"]*(pricing|billing|syft\.cooking)|\$\d/);
    expect(html).not.toMatch(/<button[^>]*>[^<]*(pro|upgrade|reactivate)/i);
  });
});

it('keeps the upgrade button on the website', () => {
  mockInApp = false;
  const el = document.createElement('div');
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  act(() => createRoot(el).render(screens['recipe limit banner']));
  expect(el.querySelector('button')?.textContent).toBe('Go Pro');
  expect(el.textContent).not.toContain('Syft website');
});
