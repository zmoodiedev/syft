import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Coming soon | Syft' };

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
