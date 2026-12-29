import LegalPage, { LegalSection } from '@/app/components/legal/LegalPage';

const sections: LegalSection[] = [
  {
    id: 'who-we-are',
    title: 'Who we are',
    body: (
      <>
          <p>Syft is a recipe management service operated as an independent project. By creating an account or using Syft, you agree to these terms.</p>
      </>
    ),
  },
  {
    id: 'your-account',
    title: 'Your account',
    body: (
      <>
          <p>You must be at least 13 years old to use Syft. You are responsible for keeping your account credentials secure. If you believe your account has been compromised, contact us right away.</p>
          <p>We may suspend or terminate accounts that violate these terms, at our discretion.</p>
      </>
    ),
  },
  {
    id: 'what-you-can-do',
    title: 'What you can do',
    body: (
      <>
          <p>You may use Syft to save, organize, and share recipes for personal use. You may import recipes from other websites for your own collection, provided you respect the original author&apos;s copyright when sharing publicly.</p>
      </>
    ),
  },
  {
    id: 'what-you-cannot-do',
    title: 'What you cannot do',
    body: (
      <>
          <p>You agree not to:</p>
          <ul>
            <li>Use Syft for any unlawful purpose</li>
            <li>Attempt to access other users&apos; private data</li>
            <li>Scrape or bulk-export content from the platform</li>
            <li>Use automated tools to abuse the service</li>
            <li>Impersonate other users or Syft staff</li>
          </ul>
          <p>Some features, like importing and scanning recipes, have daily limits so the service stays fast and fair for everyone. We may change these limits.</p>
      </>
    ),
  },
  {
    id: 'your-content',
    title: 'Your content',
    body: (
      <>
          <p>You own the recipes and content you create on Syft. By uploading content, you grant us a limited license to store and display it as part of the service. We do not claim ownership of your data.</p>
          <p>You are responsible for ensuring you have the right to use any content you upload, including photos. Do not upload images taken from other websites without permission from the original author. Syft is not liable for copyright infringement resulting from content you choose to upload.</p>
          <p>You can delete your account and your data at any time.</p>
      </>
    ),
  },
  {
    id: 'subscriptions-and-billing',
    title: 'Subscriptions and billing',
    body: (
      <>
          <p>Syft offers a free tier and optional paid plans. Paid plans are billed in advance on a monthly or annual basis. You can cancel at any time; your access continues until the end of the current billing period.</p>
          <p>We do not offer refunds for partial billing periods, except where required by law.</p>
      </>
    ),
  },
  {
    id: 'availability',
    title: 'Availability',
    body: (
      <>
          <p>We do our best to keep Syft running, but we cannot guarantee uninterrupted availability. We may update, modify, or discontinue features at any time. For significant changes, we&apos;ll do our best to give advance notice.</p>
      </>
    ),
  },
  {
    id: 'limitation-of-liability',
    title: 'Limitation of liability',
    body: (
      <>
          <p>Syft is provided &quot;as is.&quot; To the extent permitted by law, we are not liable for any indirect, incidental, or consequential damages arising from your use of the service.</p>
      </>
    ),
  },
  {
    id: 'governing-law',
    title: 'Governing law',
    body: (
      <>
          <p>These terms are governed by the laws of Alberta, Canada. Any disputes will be handled in the courts of that jurisdiction.</p>
      </>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <>
          <p>Questions about these terms? <a href="/contact">Get in touch.</a></p>
      </>
    ),
  },
];

export default function TermsOfService() {
  return <LegalPage title="Terms of Service." updated="December 17, 2026" sections={sections} />;
}
