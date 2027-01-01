import LegalPage, { LegalSection } from '@/app/components/legal/LegalPage';
import CookieChoiceControl from '@/app/components/legal/CookieChoiceControl';

const sections: LegalSection[] = [
  {
    id: 'your-choice',
    title: 'Your choice',
    body: (
      <>
          <p>Analytics is optional and stays off until you allow it. Change your mind here any time.</p>
          <CookieChoiceControl />
      </>
    ),
  },
  {
    id: 'what-we-use-cookies-for',
    title: 'What we use cookies for',
    body: (
      <>
          <p>Syft uses a small number of cookies to keep the service working. We don&apos;t use advertising cookies or track you across other websites.</p>
      </>
    ),
  },
  {
    id: 'essential-cookies',
    title: 'Essential cookies',
    body: (
      <>
          <p>These are required for Syft to function, so they can&apos;t be turned off. Some are kept in your browser&apos;s storage rather than as cookies, but they do the same job.</p>
          <div>
            <table>
              <thead>
                <tr>
                  <th>Cookie</th>
                  <th>Purpose</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Firebase auth token</td>
                  <td>Keeps you signed in to your account</td>
                </tr>
                <tr>
                  <td>Sign-in marker</td>
                  <td>Remembers that someone is signed in here, so Syft opens to the right screen</td>
                </tr>
                <tr>
                  <td>Your cookie choice</td>
                  <td>Remembers whether you allowed analytics</td>
                </tr>
              </tbody>
            </table>
          </div>
      </>
    ),
  },
  {
    id: 'analytics-cookies',
    title: 'Analytics cookies',
    body: (
      <>
          <p>We use Google Analytics to understand how people use Syft. This helps us figure out what to improve. The data is anonymous and aggregated. It only loads if you allow it, and turning it off removes its cookies.</p>
          <div>
            <table>
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Purpose</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Google Analytics</td>
                  <td>Page views and usage patterns (cookies starting with _ga)</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>To opt out of Google Analytics across the web, you can use the <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer">Google Analytics opt-out browser add-on</a>.</p>
      </>
    ),
  },
  {
    id: 'no-advertising-cookies',
    title: 'No advertising cookies',
    body: (
      <>
          <p>Syft does not use advertising cookies. We do not show ads, and we do not share data with ad networks.</p>
      </>
    ),
  },
  {
    id: 'managing-cookies-in-your-browser',
    title: 'Managing cookies in your browser',
    body: (
      <>
          <p>You can clear or block cookies at any time through your browser settings. Blocking essential cookies will prevent you from staying signed in to Syft.</p>
          <ul>
            <li><a href="https://support.google.com/chrome/answer/95647" target="_blank" rel="noopener noreferrer">Chrome</a></li>
            <li><a href="https://support.mozilla.org/en-US/kb/clear-cookies-and-site-data-firefox" target="_blank" rel="noopener noreferrer">Firefox</a></li>
            <li><a href="https://support.apple.com/en-ca/guide/safari/sfri11471/mac" target="_blank" rel="noopener noreferrer">Safari</a></li>
            <li><a href="https://support.microsoft.com/en-us/microsoft-edge/delete-cookies-in-microsoft-edge-63947406-40ac-c3b8-57b9-2a946a29ae09" target="_blank" rel="noopener noreferrer">Edge</a></li>
          </ul>
      </>
    ),
  },
  {
    id: 'questions',
    title: 'Questions',
    body: (
      <>
          <p>Something not covered here? <a href="/contact">Get in touch.</a></p>
      </>
    ),
  },
];

export default function CookiePreferences() {
  return <LegalPage title="Cookies." updated="December 29, 2026" sections={sections} />;
}
