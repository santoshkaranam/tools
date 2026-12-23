import Link from 'next/link';

import { LegalPage } from '@/components/LegalPage';
import { resetConsent } from '@/lib/consent';
import { AppConfig } from '@/utils/AppConfig';

const Privacy = () => (
  <LegalPage
    title="Privacy Policy"
    description="How Decode Tools handles your data: all tools run locally in your browser; cookies are only used for your consent choice and, if accepted, advertising."
    path="/privacy"
  >
    <h2>The short version</h2>
    <ul>
      <li>
        <strong>Everything you paste stays on your device.</strong> All tools
        run as JavaScript in your browser. Inputs and results are never sent to
        our servers, stored, or logged.
      </li>
      <li>We have no accounts, no sign-up and no database of users.</li>
      <li>
        Advertising cookies are only set if you click <em>Accept all</em> in the
        cookie banner.
      </li>
    </ul>

    <h2>What is stored in your browser</h2>
    <ul>
      <li>
        <code>dt-consent</code> (cookie, 1 year) — remembers whether you
        accepted all cookies or only essential ones. Strictly necessary.
      </li>
      <li>
        <code>dt-theme</code> (localStorage) — your dark/light mode choice.
        Never leaves your browser.
      </li>
      <li>
        <code>dt-handoff</code> (sessionStorage) — briefly holds text you paste
        on the home page while the matching tool opens; deleted immediately
        after.
      </li>
    </ul>

    <h2>Advertising (Google AdSense)</h2>
    <p>
      If you accept all cookies, we load Google AdSense to show ads that keep
      the site free. Google and its partners may use cookies to serve ads based
      on your visits to this and other websites. You can opt out of personalised
      advertising at{' '}
      <a
        href="https://adssettings.google.com"
        target="_blank"
        rel="noopener noreferrer"
      >
        Google Ad Settings
      </a>
      , and learn more in{' '}
      <a
        href="https://policies.google.com/technologies/partner-sites"
        target="_blank"
        rel="noopener noreferrer"
      >
        How Google uses information from sites that use its services
      </a>
      . If you choose <em>Essential only</em>, no AdSense scripts are loaded.
    </p>

    <h2>Hosting</h2>
    <p>
      The site is served as static files by AWS Amplify. Like any web server,
      the host may keep standard access logs (IP address, user agent, requested
      page) for security and operations. These logs never contain what you type
      into the tools.
    </p>

    <h2>Changing your choice</h2>
    <p>
      You can change your cookie choice at any time:{' '}
      <button
        type="button"
        onClick={resetConsent}
        className="text-neon-cyan underline underline-offset-2"
      >
        open cookie settings
      </button>
      . Clearing your browser&apos;s cookies also resets it.
    </p>

    <h2>Your rights</h2>
    <p>
      Because we do not collect personal data ourselves, there is usually
      nothing for us to access, correct or delete. For data processed by Google
      for advertising, see Google&apos;s privacy policy. If you have questions,
      open an issue on{' '}
      <a href={AppConfig.contactUrl} target="_blank" rel="noopener noreferrer">
        GitHub
      </a>
      .
    </p>

    <p>
      See also our <Link href="/terms">Terms of Use</Link>.
    </p>
  </LegalPage>
);

export default Privacy;
