import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { LegalSection } from '@/app/components/legal/LegalPage';

// Google Play links here from the store listing, so it has to work without the app or an account.
export const metadata: Metadata = {
  title: 'Delete your account | Syft',
  description: 'How to delete your Syft account and everything in it.',
};

const sections: LegalSection[] = [
  {
    id: 'do-it-yourself',
    title: 'Delete it yourself',
    body: (
      <>
        <p>It works the same on this website and in the Syft app.</p>
        <ol className="list-decimal pl-5 space-y-2">
          <li><Link href="/profile/edit">Open Edit profile</Link>. You&apos;ll need to be signed in.</li>
          <li>Scroll to the bottom and choose <strong>Delete my account</strong>.</li>
          <li>Type DELETE to confirm.</li>
        </ol>
        <p>Your account is gone straight away. There&apos;s no undo.</p>
      </>
    ),
  },
  {
    id: 'ask-us',
    title: 'Can’t sign in?',
    body: (
      <p><Link href="/contact">Send us a message</Link> from the email address on your Syft account and ask us to delete it. We&apos;ll reply to that address to make sure it&apos;s you.</p>
    ),
  },
  {
    id: 'what-goes',
    title: 'What gets deleted',
    body: (
      <ul>
        <li>Every recipe in your cookbook, with its photos</li>
        <li>Your profile and photo</li>
        <li>Your friends list and friend requests</li>
        <li>Recipes you sent or were sent, and your share links</li>
        <li>Your notifications, and the phones they were sent to</li>
      </ul>
    ),
  },
  {
    id: 'what-stays',
    title: 'What stays',
    body: (
      <>
        <p>Recipes friends already saved to their own cookbooks stay with them. A few records stay too, like billing history. The <Link href="/privacy-policy#data-retention">privacy policy</Link> lists them.</p>
        <p>If you have Pro, we cancel it. You won&apos;t be charged again, and the time left on it isn&apos;t refunded.</p>
      </>
    ),
  },
];

export default function DeleteAccountPage() {
  return <LegalPage title="Delete your account." updated="December 29, 2026" sections={sections} />;
}
