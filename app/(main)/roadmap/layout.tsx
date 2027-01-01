import type { ReactNode } from 'react';
import { pageMetadata } from '@/app/lib/site';

export const metadata = pageMetadata({
  title: 'Syft roadmap',
  description: "What's being built for Syft right now, and what's coming after that.",
  path: '/roadmap',
});

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
