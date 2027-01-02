import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Reports | Syft' };

export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
