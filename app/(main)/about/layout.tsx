import type { ReactNode } from 'react';
import { pageMetadata } from '@/app/lib/site';

export const metadata = pageMetadata({
  title: 'About Syft',
  description: 'Syft is a recipe manager built by one developer who got tired of bookmarking recipes and losing them. No ads, no bloat.',
  path: '/about',
});

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
