import { useSyncExternalStore } from 'react';

/**
 * Cookie consent state.
 *  - 'unset':    banner is shown, no ads/third-party scripts load
 *  - 'accepted': user accepted terms, privacy policy and advertising cookies
 *  - 'essential': user allowed only strictly necessary storage (no ads)
 */
export type Consent = 'unset' | 'accepted' | 'essential';

export const CONSENT_COOKIE = 'dt-consent';
const EVENT = 'dt-consent-change';
const MAX_AGE = 60 * 60 * 24 * 365; // one year

export function readConsent(): Consent {
  if (typeof document === 'undefined') return 'unset';
  const m = document.cookie.match(
    new RegExp(`(?:^|; )${CONSENT_COOKIE}=(accepted|essential)`)
  );
  return (m?.[1] as Consent | undefined) ?? 'unset';
}

export function setConsent(value: Exclude<Consent, 'unset'>) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${CONSENT_COOKIE}=${value}; Max-Age=${MAX_AGE}; Path=/; SameSite=Lax${secure}`;
  window.dispatchEvent(new Event(EVENT));
}

/** Clears the choice so the banner shows again (used by "Cookie settings"). */
export function resetConsent() {
  document.cookie = `${CONSENT_COOKIE}=; Max-Age=0; Path=/`;
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

/**
 * Returns null during SSR / first render so the static HTML never shows the
 * banner to people who already accepted (no flash, no hydration mismatch).
 */
export function useConsent(): Consent | null {
  return useSyncExternalStore<Consent | null>(
    subscribe,
    readConsent,
    () => null
  );
}
