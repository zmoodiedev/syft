import type { ReactNode } from 'react';
import { pageMetadata } from '@/app/lib/site';

export const metadata = pageMetadata({
  title: 'Syft Pricing',
  description: 'Simple, honest pricing. Free up to 15 recipes. Go Pro for unlimited recipes, friends, and recipe sharing.',
  path: '/pricing',
});

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
