import type { Metadata } from 'next';
import ErrorScreen from '@/app/components/ErrorScreen';

export const metadata: Metadata = {
  title: 'Page not found | Syft',
  robots: { index: false },
};

export default function NotFound() {
  return (
    <ErrorScreen
      code="404"
      title="This page wandered off."
      body="Ollie and Arthur sniffed everywhere and came up empty. The link might be old, or have a typo."
      primary={{ label: 'Back to home', href: '/' }}
      secondary={{ label: 'My recipes', href: '/recipes' }}
    />
  );
}
