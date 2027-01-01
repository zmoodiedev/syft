import { readFileSync } from 'fs';
import sitemap from '@/app/sitemap';
import { SITE_URL, STRUCTURED_DATA, pageMetadata } from '@/app/lib/site';

it('lists only www addresses, and none of the pages kept out of search', () => {
  const urls = sitemap().map(p => p.url);
  expect(urls).toContain(SITE_URL);
  expect(urls.every(u => u.startsWith('https://www.syft.cooking'))).toBe(true);
  expect(urls.join()).not.toMatch(/terms|privacy|cookie/);
  expect(readFileSync('public/robots.txt', 'utf8')).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
});

it('gives every page a preview picture', () => {
  const meta = pageMetadata({ title: 'T', description: 'D', path: '/x' });
  expect(meta.openGraph?.images).toHaveLength(1);
  expect(meta.twitter?.images).toHaveLength(1);
});

it('tells search engines the same prices as the pricing page', () => {
  const pricing = readFileSync('app/(main)/pricing/page.tsx', 'utf8');
  const app = STRUCTURED_DATA['@graph'].find(x => x['@type'] === 'WebApplication') as { offers: { price: string }[] };
  for (const { price } of app.offers) expect(pricing).toMatch(new RegExp(`priceUSD: ${price}\\b`));
});
