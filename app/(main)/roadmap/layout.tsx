import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Syft roadmap',
  description: "What's being built for Syft right now, and what's coming after that.",
  openGraph: {
    title: 'Syft roadmap',
    description: "What's being built for Syft right now, and what's coming after that.",
    url: 'https://syft.cooking/roadmap',
  },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
