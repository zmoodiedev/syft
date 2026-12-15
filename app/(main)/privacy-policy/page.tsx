import LegalPage, { LegalSection } from '@/app/components/legal/LegalPage';

const sections: LegalSection[] = [
  {
    id: 'the-short-version',
    title: 'The short version',
    body: (
      <>
          <p>We collect only what we need to run the service. We don&apos;t sell your data. We don&apos;t show you ads. Your recipes are yours.</p>
      </>
    ),
  },
  {
    id: 'what-we-collect',
    title: 'What we collect',
    body: (
      <>
          <p><strong>Account information.</strong> When you sign up, we collect your email address and display name. If you sign in with Google, we also receive your profile picture from Google.</p>
          <p><strong>Your recipes and content.</strong> The recipes you save, create, or import, along with any photos you upload.</p>
          <p><strong>Usage data.</strong> Basic analytics such as which pages are visited and how often, through Google Analytics. It only runs if you allow it on the <a href="/cookie-preferences">cookie page</a> or the cookie banner, and it isn&apos;t linked to your Syft account.</p>
          <p><strong>Account activity.</strong> Syft keeps its own short log of a few things you do: opening the upgrade screen, starting checkout, changing or cancelling your plan, hitting the free recipe limit, and deleting your account. Each entry is tied to your account ID. It helps us see how upgrades and cancellations are going.</p>
          <p><strong>Notifications.</strong> If you turn on notifications in the app, we store the address your browser gives us for sending them. Notifications are delivered through your browser maker&apos;s push service (for example Google, Apple or Mozilla).</p>
      </>
    ),
  },
  {
    id: 'how-we-use-it',
    title: 'How we use it',
    body: (
      <>
          <ul>
            <li>To provide and maintain the Syft service</li>
            <li>To authenticate your account</li>
            <li>To store and display your recipes</li>
            <li>To send important account-related emails (we do not send marketing emails)</li>
            <li>To understand how the app is used so we can improve it</li>
          </ul>
      </>
    ),
  },
  {
    id: 'who-can-see-your-recipes',
    title: 'Who can see your recipes',
    body: (
      <>
          <p><strong>Friends</strong> (the default). Your friends can see the recipe on your profile. It isn&apos;t locked away from other signed-in Syft users, so someone with a direct link to it can open it too.</p>
          <p><strong>Just me.</strong> Only you, plus any friend you send it to.</p>
          <p><strong>Share links.</strong> If you copy a share link, anyone with that link can see the recipe, signed in or not. That includes recipes set to Just me. A link keeps working until you delete the recipe.</p>
          <p><strong>Saved copies.</strong> When a friend saves one of your recipes, they get their own copy. It stays in their cookbook even if you delete yours.</p>
          <p>Your name and profile photo are visible to other signed-in users, so friends can find you.</p>
      </>
    ),
  },
  {
    id: 'third-party-services',
    title: 'Third-party services',
    body: (
      <>
          <p>Syft uses the following third-party services to operate:</p>
          <ul>
            <li><strong>Firebase (Google).</strong> Authentication and database storage. <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
            <li><strong>Cloudinary.</strong> Image hosting and storage. <a href="https://cloudinary.com/privacy" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
            <li><strong>Google Analytics.</strong> Anonymous usage analytics, only if you allow it. <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
            <li><strong>Anthropic.</strong> When you import a recipe from a link or scan a photo of one, the page text or photo is sent to Anthropic&apos;s Claude to pull out the recipe. <a href="https://www.anthropic.com/legal/privacy" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
            <li><strong>Resend.</strong> Sends email for Syft. When you sign up, we get an email with your name and email address. Messages from the contact form reach us the same way. <a href="https://resend.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
            <li><strong>Upstash.</strong> Counts imports, photo scans and uploads per account for a minute at a time, to stop abuse. It sees your account ID, not your content. <a href="https://upstash.com/trust/privacy.pdf" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
            <li><strong>Stripe.</strong> Payment processing for Pro subscriptions. Syft never sees or stores your card details. <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
            <li><strong>ipapi.</strong> IP-based country detection, used solely to pre-select your local currency on pricing screens. Your IP address is sent to ipapi for this lookup and is not stored by Syft. <a href="https://ipapi.co/privacy/" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
          </ul>
      </>
    ),
  },
  {
    id: 'data-sharing',
    title: 'Data sharing',
    body: (
      <>
          <p>We do not sell, rent, or share your personal data with third parties, except as required to operate the service (the providers listed above) or as required by law.</p>
      </>
    ),
  },
  {
    id: 'your-rights',
    title: 'Your rights',
    body: (
      <>
          <p>You can delete your account at any time from your profile settings. When you do, your profile, recipes, photos, friends, shares and notifications are deleted straight away, and any Pro plan is cancelled.</p>
          <p>If you want a copy of your data or have other requests, <a href="/contact">contact us</a> and we&apos;ll help.</p>
      </>
    ),
  },
  {
    id: 'data-retention',
    title: 'Data retention',
    body: (
      <>
          <p>We keep your data for as long as your account is active. Deleting your account removes it straight away, with a few exceptions:</p>
          <ul>
            <li>Copies of your recipes that friends saved stay in their cookbooks, along with their photos.</li>
            <li>Photos you replaced before December 15, 2026 may stay on Cloudinary. <a href="/contact">Ask us</a> and we&apos;ll remove them.</li>
            <li>Account activity entries stay, tied to your old account ID but not your name or email.</li>
            <li>The signup email we received stays with us unless you ask us to delete it.</li>
            <li>Stripe keeps billing records under its own policy, and we keep what the law requires.</li>
          </ul>
      </>
    ),
  },
  {
    id: 'changes-to-this-policy',
    title: 'Changes to this policy',
    body: (
      <>
          <p>If we make significant changes, we&apos;ll update the date at the top of this page and notify you by email if the changes affect how we handle your data.</p>
      </>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <>
          <p>Privacy questions or requests? <a href="/contact">Get in touch.</a></p>
      </>
    ),
  },
];

export default function PrivacyPolicy() {
  return <LegalPage title="Privacy Policy." updated="December 15, 2026" sections={sections} />;
}
