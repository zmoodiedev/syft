import type { Metadata } from 'next';
import AdminGate from './AdminGate';

export const metadata: Metadata = {
  title: 'Admin | Syft',
  robots: { index: false, follow: false },
};

// Every page under /admin is for admins only; see AdminGate.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminGate>{children}</AdminGate>;
}
