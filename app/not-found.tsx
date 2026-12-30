import type { Metadata } from 'next';
import ErrorScreen from '@/app/components/ErrorScreen';

export const metadata: Metadata = {
  title: 'Page not found | Syft',
  robots: { index: false },
};

export default function NotFound() {
  return (
    <ErrorScreen
      title="This page"
      brushed="wandered off."
      body="Ollie and Arthur sniffed everywhere and came up empty. The link might be old, or have a typo."
      recipe={{
        title: ['Missing Page'],
        stats: [['Error', '404'], ['Found', '0'], ['Serves', 'No one']],
        ingredients: [['1', 'old link'], ['1', 'typo, to taste'], ['2', 'corgis, sniffing']],
        steps: ['Check the address for a typo.', 'Still nothing? Head home and start from there.'],
      }}
      primary={{ label: 'Back to home', href: '/' }}
      secondary={{ label: 'My recipes', href: '/recipes' }}
    />
  );
}
