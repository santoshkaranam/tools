import Link from 'next/link';

import { track } from '@/lib/analytics';
import { setConsent, useConsent } from '@/lib/consent';

/**
 * Non-blocking consent banner. Until the user chooses, no advertising
 * scripts or cookies are loaded (see AdSlot / AdsScript).
 */
export function CookieConsent() {
  const consent = useConsent();
  if (consent !== 'unset') return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-title"
      aria-describedby="cookie-desc"
      data-testid="cookie-banner"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl animate-fade-up sm:inset-x-6 sm:bottom-6"
    >
      <div className="card flex flex-col gap-4 border-neon-violet/50 bg-surface/95 p-5 shadow-glow-violet sm:flex-row sm:items-center">
        <div className="flex-1">
          <h2 id="cookie-title" className="font-semibold text-fg">
            🍪 Cookies &amp; privacy
          </h2>
          <p id="cookie-desc" className="mt-1 text-sm text-muted">
            Your data never leaves your browser — every tool runs locally. We
            use a cookie to remember this choice, cookieless Umami analytics to
            see which tools are used, and — if you accept — Google AdSense
            cookies to show ads that keep the site free. By using this site you
            agree to our{' '}
            <Link
              href="/terms"
              className="text-neon-cyan underline underline-offset-2"
            >
              Terms of Use
            </Link>{' '}
            and{' '}
            <Link
              href="/privacy"
              className="text-neon-cyan underline underline-offset-2"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
        <div className="flex shrink-0 gap-2 sm:flex-col">
          <button
            type="button"
            className="btn-primary flex-1"
            onClick={() => {
              track('consent', { choice: 'accepted' });
              setConsent('accepted');
            }}
          >
            Accept all
          </button>
          <button
            type="button"
            className="btn flex-1"
            onClick={() => {
              // Recorded before analytics switches off for this user.
              track('consent', { choice: 'essential' });
              setConsent('essential');
            }}
          >
            Essential only
          </button>
        </div>
      </div>
    </div>
  );
}
