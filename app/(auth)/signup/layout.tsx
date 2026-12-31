import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Sign up | Syft' };

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
