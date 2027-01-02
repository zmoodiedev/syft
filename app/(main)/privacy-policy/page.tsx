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
          <p><strong>Reports and blocks.</strong> If you report a recipe or a person, we keep what you reported, the reason, anything you wrote and who sent it. We don&apos;t tell the person you reported. If you block someone, we keep that so we can keep you apart.</p>
          <p><strong>Notifications.</strong> If you turn on notifications, we store the address your browser or phone gives us for sending them. They&apos;re delivered through your browser maker&apos;s push service (for example Google, Apple or Mozilla), or through Google&apos;s Firebase Cloud Messaging in the Android app. Turning them off, or signing out of the Android app, removes that phone&apos;s address.</p>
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
            <li>To look into reports and keep people safe</li>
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
          <p><strong>Friends</strong> (the default). Only your friends can see the recipe.</p>
          <p><strong>Just me.</strong> Only you, plus any friend you send it to. If you remove that friend, they can&apos;t open it anymore.</p>
          <p><strong>Share links.</strong> If you copy a share link, anyone with that link can see the recipe, signed in or not. That includes recipes set to Just me. A link keeps working until you turn it off or delete the recipe.</p>
          <p><strong>Saved copies.</strong> When a friend saves one of your recipes, they get their own copy. It stays in their cookbook even if you delete yours.</p>
          <p><strong>Your profile.</strong> Anyone signed in to Syft who finds you in search or has your profile link can see your name, photo and bio. If your profile is set to private, you don&apos;t come up in search, and only your friends see your photo and bio. Only your friends can open your profile and see your friends list. Your email address is never shown to other users. Someone who already knows it can search for it to find you, unless your profile is private.</p>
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
            <li><strong>Google Cloud Vision.</strong> Checks every photo you add to a recipe or your profile for nudity and violence before it&apos;s saved. We send the photo, not your name or account. <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
            <li><strong>Google Analytics.</strong> Anonymous usage analytics, only if you allow it. <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
            <li><strong>Anthropic.</strong> When you import a recipe from a link or scan a photo of one, the page text or photo is sent to Anthropic&apos;s Claude to pull out the recipe. <a href="https://www.anthropic.com/legal/privacy" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
            <li><strong>Resend.</strong> Sends email for Syft. When you sign up, we get an email with your name and email address. When something is reported, we get an email with the reason, but not names or photos. Messages from the contact form reach us the same way. <a href="https://resend.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
            <li><strong>Upstash.</strong> Counts things like imports, uploads, notifications and share links per account, and contact form messages per IP address, for a short time, to stop abuse. The same goes for reports. It sees your account ID or IP address, not your content. <a href="https://upstash.com/trust/privacy.pdf" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
            <li><strong>Stripe.</strong> Payment processing for Pro subscriptions. Syft never sees or stores your card details. <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
            <li><strong>Vercel.</strong> Hosts Syft. Vercel works out your country from your IP address, which we use only to pre-select your currency on pricing screens. Syft doesn&apos;t store it. <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy policy.</a></li>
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
          <p>You can <a href="/delete-account">delete your account</a> at any time from your profile settings. When you do, your profile, recipes, photos, friends, shares and notifications are deleted straight away, and any Pro plan is cancelled.</p>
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
            <li>Copies of your recipes that friends saved stay in their cookbooks, along with their photos and your name as the person they came from.</li>
            <li>Photos you replaced before December 15, 2026 may stay on Cloudinary. <a href="/contact">Ask us</a> and we&apos;ll remove them.</li>
            <li>Account activity entries stay, tied to your old account ID but not your name or email. So do counts of the links and photos you imported, and a note of any photo we refused and why. We don&apos;t keep refused photos.</li>
            <li>Reports stay, along with the name and photo address of what was reported. A photo in an open report isn&apos;t deleted until we&apos;ve looked at it. A photo we took down is locked away where only we can open it, with a note of whose account it was, in case the police need it.</li>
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
  return <LegalPage title="Privacy Policy." updated="January 1, 2027" sections={sections} />;
}
