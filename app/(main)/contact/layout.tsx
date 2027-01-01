import type { ReactNode } from 'react';
import { pageMetadata } from '@/app/lib/site';

export const metadata = pageMetadata({
  title: 'Contact Syft',
  description: 'Got a bug report, feature request, or just want to say hi? Reach out to the Syft team.',
  path: '/contact',
});

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
