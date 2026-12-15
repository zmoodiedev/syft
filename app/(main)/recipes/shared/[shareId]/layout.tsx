import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { loadShare } from '@/lib/sharedRecipe';

// Link previews (Messages, WhatsApp, Slack) read these. Only link shares are described;
// friend shares stay generic because they aren't meant to be public.
export async function generateMetadata({ params }: { params: Promise<{ shareId: string }> }): Promise<Metadata> {
  const { shareId } = await params;
  const generic: Metadata = { title: 'A recipe on Syft', robots: { index: false, follow: false } };
  try {
    const view = await loadShare(shareId);
    if (!view) return generic;
    const { recipe, senderName } = view;
    const title = `${recipe.name} on Syft`;
    const description = senderName ? `${senderName} sent you a recipe.` : 'Someone sent you a recipe.';
    const image = typeof recipe.imageUrl === 'string' ? recipe.imageUrl : undefined;
    return {
      title,
      description,
      robots: { index: false, follow: false },
      openGraph: { title, description, url: `https://syft.cooking/recipes/shared/${shareId}`, ...(image ? { images: [image] } : {}) },
      twitter: { card: image ? 'summary_large_image' : 'summary', title, description, ...(image ? { images: [image] } : {}) },
    };
  } catch {
    return generic;
  }
}

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
