import Link from 'next/link';
import { useEffect, useState } from 'react';

import { LegalPage } from '@/components/LegalPage';
import { analyticsOptedOut, setAnalyticsOptOut } from '@/lib/analytics';
import { readConsent, resetConsent } from '@/lib/consent';
import { AppConfig } from '@/utils/AppConfig';

/** Opt-out switch for Umami analytics (stored in localStorage). */
function AnalyticsSwitch() {
  const [optedOut, setOptedOut] = useState<boolean | null>(null);
  useEffect(() => setOptedOut(analyticsOptedOut()), []);
  if (optedOut === null) return null;
  return (
    <p className="not-prose flex flex-wrap items-center gap-3 rounded-xl border border-line bg-raised/50 p-3">
      <span className="text-fg">
        Analytics is <strong>{optedOut ? 'off' : 'on'}</strong> for this
        browser.
      </span>
      <button
        type="button"
        className="btn"
        data-testid="analytics-optout"
        onClick={() => {
          const next = !optedOut;
          setAnalyticsOptOut(next, readConsent() === 'essential');
          setOptedOut(next);
        }}
      >
        {optedOut ? 'Turn analytics on' : 'Opt out of analytics'}
      </button>
    </p>
  );
}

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
        Anonymous, cookieless usage analytics (Umami) help us improve the tools
        — never including your input.
      </li>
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
        <code>umami.disabled</code> / <code>dt-analytics-optout</code>
        (localStorage) — set only if analytics is turned off.
      </li>
      <li>
        <code>dt-handoff</code> (sessionStorage) — briefly holds text you paste
        on the home page while the matching tool opens; deleted immediately
        after.
      </li>
    </ul>

    <h2>Analytics (Umami)</h2>
    <p>
      We use{' '}
      <a href="https://umami.is" target="_blank" rel="noopener noreferrer">
        Umami
      </a>
      , a privacy-focused, cookieless analytics service, to understand which
      pages and tools are used so we can improve them. It records:
    </p>
    <ul>
      <li>
        Page views, referrer, browser, operating system, device type, screen
        size, language and country (derived from your IP address, which is not
        stored).
      </li>
      <li>
        Interactions: which buttons, links, tabs and toggles are clicked, scroll
        depth, copy actions, and tool outcomes such as &quot;JSON valid /
        invalid&quot; or &quot;UUID v7 × 10&quot;, with only rough size ranges.
      </li>
      <li>Page performance (Core Web Vitals) and JavaScript errors.</li>
    </ul>
    <p>
      <strong>
        It never records what you type or paste into the tools, or their
        results.
      </strong>{' '}
      Umami sets no cookies and does not track you across websites. Analytics is
      turned off if you choose <em>Essential only</em> in the cookie banner, or
      with this switch:
    </p>
    <AnalyticsSwitch />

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

    <h2>Map tiles (GeoJSON editor)</h2>
    <p>
      The GeoJSON editor shows background maps from{' '}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
      >
        OpenStreetMap
      </a>
      . Your browser requests map tiles for the area you view directly from
      OpenStreetMap’s servers, which see your IP address under the{' '}
      <a
        href="https://osmfoundation.org/wiki/Privacy_Policy"
        target="_blank"
        rel="noopener noreferrer"
      >
        OSMF privacy policy
      </a>
      . Your GeoJSON or GeoParquet data is never sent — it is processed only in
      your browser.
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
