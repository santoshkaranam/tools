/**
 * Umami analytics helpers.
 *
 * Privacy rules (the site promises "nothing you paste is uploaded"):
 *  - never send tool input or output, only labels, modes, outcomes and
 *    coarse size buckets
 *  - Umami is cookieless; it is disabled when the user picks
 *    "Essential only" or opts out on the privacy page
 */
import { SITE_URL } from '@/utils/AppConfig';

export const UMAMI_SRC = 'https://cloud.umami.is/script.js';
export const UMAMI_WEBSITE_ID = '620d64e5-c273-4b04-a48e-f4ee45d69e99';
/** Only the production host is tracked, so dev and test runs stay out. */
export const UMAMI_DOMAINS = new URL(SITE_URL).hostname;

/** Umami's own flag: when set, the script sends nothing. */
const UMAMI_DISABLED_KEY = 'umami.disabled';
/** The user's explicit opt-out from the privacy page. */
const OPT_OUT_KEY = 'dt-analytics-optout';

type EventData = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    umami?: {
      track: (name?: string | object, data?: EventData) => void;
      identify: (data: EventData) => void;
    };
  }
}

const storage = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string | null) => {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      // Storage blocked — nothing to persist.
    }
  },
};

export const analyticsOptedOut = () => storage.get(OPT_OUT_KEY) === '1';

export function analyticsDisabled(): boolean {
  return storage.get(UMAMI_DISABLED_KEY) === '1';
}

/**
 * Analytics is off when the user opted out or chose "Essential only".
 * Mirrors that into Umami's flag so its automatic page views stop too.
 */
export function syncAnalyticsFlag(essentialOnly: boolean) {
  storage.set(
    UMAMI_DISABLED_KEY,
    analyticsOptedOut() || essentialOnly ? '1' : null
  );
}

export function setAnalyticsOptOut(optOut: boolean, essentialOnly: boolean) {
  storage.set(OPT_OUT_KEY, optOut ? '1' : null);
  syncAnalyticsFlag(essentialOnly);
  window.dispatchEvent(new Event('dt-analytics-change'));
}

const queue: [string, EventData | undefined][] = [];

const clean = (data?: EventData) =>
  data &&
  Object.fromEntries(
    Object.entries(data)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => [k, typeof v === 'string' ? v.slice(0, 120) : v])
  );

/** The Umami API if it is really loaded (ad blockers may stub it). */
function api() {
  const u = typeof window === 'undefined' ? undefined : window.umami;
  return u && typeof u.track === 'function' ? u : undefined;
}

/**
 * Sends a custom event. Queued until the Umami script has loaded.
 * Analytics must never break the site, so every call is fail-safe.
 */
export function track(name: string, data?: EventData) {
  try {
    if (typeof window === 'undefined' || analyticsDisabled()) return;
    const event = name.slice(0, 50); // Umami's event-name limit
    const u = api();
    if (u) u.track(event, clean(data));
    else if (queue.length < 100) queue.push([event, clean(data)]);
  } catch {
    // Ignore analytics failures.
  }
}

export function identify(data: EventData) {
  try {
    if (typeof window === 'undefined' || analyticsDisabled()) return;
    const u = api();
    if (u && typeof u.identify === 'function') u.identify(clean(data) ?? {});
  } catch {
    // Ignore analytics failures.
  }
}

/** Called once the script is loaded. */
export function flushQueue() {
  try {
    const u = api();
    while (queue.length && u) {
      const [name, data] = queue.shift()!;
      u.track(name, data);
    }
  } catch {
    // Ignore analytics failures.
  }
}

/** Coarse size bucket — never the content itself. */
export function sizeBucket(length: number): string {
  if (length === 0) return '0';
  if (length < 100) return '<100';
  if (length < 1_000) return '<1k';
  if (length < 10_000) return '<10k';
  if (length < 100_000) return '<100k';
  return '100k+';
}

export function pageName(): string {
  return typeof window === 'undefined'
    ? ''
    : window.location.pathname.replace(/\/$/, '') || '/';
}

/** Human label of a clicked element, without leaking user content. */
export function elementLabel(el: Element): string {
  const explicit = el.getAttribute('data-track');
  if (explicit) return explicit;
  const aria = el.getAttribute('aria-label') || el.getAttribute('title');
  if (aria) return aria.split('\n')[0]!;
  const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  return text || el.tagName.toLowerCase();
}
