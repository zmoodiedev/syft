import type { MetadataRoute } from 'next';
import { SEARCH_PAGES, SITE_URL } from '@/app/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return SEARCH_PAGES.map(path => ({ url: path === '/' ? SITE_URL : `${SITE_URL}${path}` }));
}
