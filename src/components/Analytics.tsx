import { useRouter } from 'next/router';
import Script from 'next/script';
import { useEffect, useState } from 'react';

import {
  analyticsDisabled,
  elementLabel,
  flushQueue,
  identify,
  pageName,
  syncAnalyticsFlag,
  track,
  UMAMI_DOMAINS,
  UMAMI_SRC,
  UMAMI_WEBSITE_ID,
} from '@/lib/analytics';
import { useConsent } from '@/lib/consent';
import { useTheme } from '@/lib/theme';

/** Region of the page an element is in, e.g. "header", "Tool", "footer". */
function regionOf(el: Element): string {
  const region = el.closest(
    'header, footer, nav, aside, section, form, [role=dialog]'
  );
  if (!region) return 'page';
  return (
    region.getAttribute('aria-label') ||
    (region.getAttribute('aria-labelledby') &&
      document
        .getElementById(region.getAttribute('aria-labelledby')!)
        ?.textContent?.trim()) ||
    region.getAttribute('data-testid') ||
    region.tagName.toLowerCase()
  ).slice(0, 40);
}

function labelForControl(el: HTMLInputElement | HTMLSelectElement): string {
  const own = el.getAttribute('aria-label') || el.getAttribute('data-track');
  if (own) return own;
  if (el.id) {
    const lbl = document.querySelector(`label[for="${el.id}"]`);
    if (lbl?.textContent) return lbl.textContent.trim();
  }
  const wrap = el.closest('label');
  if (wrap?.textContent) return wrap.textContent.replace(/\s+/g, ' ').trim();
  return el.id || el.name || el.type;
}

/** Global click / change listeners: every interaction, never any content. */
function useInteractionTracking(active: boolean) {
  useEffect(() => {
    if (!active) return undefined;

    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      const el = target?.closest('a, button, [role=radio], summary');
      if (!el || el.closest('[data-track="off"]')) return;
      const page = pageName();
      const label = elementLabel(el);
      const region = regionOf(el);

      if (el.tagName === 'A') {
        const { href } = el as HTMLAnchorElement;
        if (!href) return;
        const url = new URL(href, window.location.href);
        if (url.origin !== window.location.origin) {
          track('outbound-link', {
            label,
            url: `${url.hostname}${url.pathname}`,
            page,
            region,
          });
        } else {
          track('link-click', {
            label,
            to: url.pathname + url.hash,
            page,
            region,
          });
        }
        return;
      }
      track(
        el.getAttribute('role') === 'radio' ? 'option-select' : 'button-click',
        {
          label,
          page,
          region,
          ...(e.detail === 2 ? { double: true } : {}),
        }
      );
    };

    const onDblClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest(
        '[data-hex], [title*="Double-click"]'
      );
      if (el)
        track('double-click-copy', {
          label: elementLabel(el),
          page: pageName(),
        });
    };

    const onChange = (e: Event) => {
      const el = e.target as HTMLInputElement | HTMLSelectElement;
      // Areas holding user data (e.g. CSV column names) opt out.
      if (el.closest('[data-track="off"]')) return;
      const page = pageName();
      if (el instanceof HTMLSelectElement) {
        track('select-change', {
          label: labelForControl(el),
          value: el.value,
          page,
        });
      } else if (el.type === 'checkbox') {
        track('toggle', {
          label: labelForControl(el),
          on: (el as HTMLInputElement).checked,
          page,
        });
      } else if (
        el.type === 'color' ||
        el.type === 'range' ||
        el.type === 'datetime-local'
      ) {
        track('control-change', {
          label: labelForControl(el),
          type: el.type,
          page,
        });
      }
      // Text inputs and textareas are deliberately never tracked.
    };

    document.addEventListener('click', onClick, true);
    document.addEventListener('dblclick', onDblClick, true);
    document.addEventListener('change', onChange, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('dblclick', onDblClick, true);
      document.removeEventListener('change', onChange, true);
    };
  }, [active]);
}

/** Reports 25/50/75/100% scroll depth once per page view. */
function useScrollDepth(active: boolean) {
  const { asPath } = useRouter();
  const path = asPath.split(/[?#]/)[0];

  useEffect(() => {
    if (!active) return undefined;
    const reached = new Set<number>();
    let ticking = false;
    const check = () => {
      ticking = false;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const pct = max <= 0 ? 100 : (window.scrollY / max) * 100;
      [25, 50, 75, 100].forEach((d) => {
        if (pct >= d - 1 && !reached.has(d)) {
          reached.add(d);
          track('scroll-depth', { depth: d, page: pageName() });
        }
      });
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(check);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [active, path]);
}

export function Analytics() {
  const consent = useConsent();
  const theme = useTheme();
  const [enabled, setEnabled] = useState(false);

  // Sync Umami's opt-out flag with the consent choice and privacy opt-out.
  useEffect(() => {
    if (consent === null) return undefined;
    syncAnalyticsFlag(consent === 'essential');
    setEnabled(!analyticsDisabled());
    const onOptOut = () => setEnabled(!analyticsDisabled());
    window.addEventListener('dt-analytics-change', onOptOut);
    return () => window.removeEventListener('dt-analytics-change', onOptOut);
  }, [consent]);

  useEffect(() => {
    if (enabled && theme) identify({ theme, consent: consent ?? 'unset' });
  }, [enabled, theme, consent]);

  useInteractionTracking(enabled);
  useScrollDepth(enabled);

  if (!enabled) return null;
  return (
    <Script
      // Not id="umami": elements with an id become window globals, which
      // would shadow window.umami and stop the Umami script from starting.
      id="umami-analytics"
      src={UMAMI_SRC}
      strategy="afterInteractive"
      data-website-id={UMAMI_WEBSITE_ID}
      data-domains={UMAMI_DOMAINS}
      // Query strings (e.g. /color?c=ff2ec4) would create a page view for
      // every color pick, and hashes (#demo) aren't separate pages.
      data-exclude-search="true"
      data-exclude-hash="true"
      // Built-in JS error capture (scrubs emails/tokens) and Web Vitals.
      data-errors="true"
      data-performance="true"
      onReady={() => {
        flushQueue();
        if (theme) identify({ theme, consent: consent ?? 'unset' });
      }}
    />
  );
}
