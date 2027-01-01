import type { Metadata } from 'next';

/** The one address search engines should know. The bare domain redirects here. */
export const SITE_URL = 'https://www.syft.cooking';

const IMAGE_ALT = 'Syft - Save and share recipes';

/** Pages meant to be found in search. The sitemap lists these. */
export const SEARCH_PAGES = ['/', '/pricing', '/about', '/roadmap', '/contact'];

/**
 * A page's title, description and link preview. Next.js replaces the whole openGraph and twitter
 * blocks instead of merging them, so a page that sets only a title would lose the picture.
 */
export function pageMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title,
    description,
    openGraph: {
      type: 'website',
      locale: 'en_US',
      siteName: 'Syft',
      title,
      description,
      url: path,
      images: [{ url: '/og-image.png', width: 1200, height: 630, alt: IMAGE_ALT }],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/twitter-image.png'] },
  };
}

/** What Syft is and costs, for search engines (schema.org). Prices must match the pricing page. */
export const STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'Syft', url: SITE_URL, logo: `${SITE_URL}/apple-touch-icon.png` },
    { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: 'Syft', url: SITE_URL, publisher: { '@id': `${SITE_URL}/#organization` } },
    {
      '@type': 'WebApplication',
      name: 'Syft',
      url: SITE_URL,
      description: 'Save recipes from almost any site, keep them in your own cookbook, and share them with friends.',
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'Any',
      publisher: { '@id': `${SITE_URL}/#organization` },
      offers: [
        { '@type': 'Offer', name: 'Free', price: '0', priceCurrency: 'USD' },
        { '@type': 'Offer', name: 'Pro, monthly', price: '3.49', priceCurrency: 'USD' },
        { '@type': 'Offer', name: 'Pro, yearly', price: '24.99', priceCurrency: 'USD' },
      ],
    },
  ],
};
