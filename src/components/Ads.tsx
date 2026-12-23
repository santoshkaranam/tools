import Script from 'next/script';
import { useEffect, useRef } from 'react';

import { useConsent } from '@/lib/consent';
import { AppConfig } from '@/utils/AppConfig';

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/** Loads the AdSense library — only after the user accepted cookies. */
export function AdsScript() {
  const consent = useConsent();
  if (consent !== 'accepted') return null;
  return (
    <Script
      id="adsense"
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AppConfig.adClient}`}
    />
  );
}

/**
 * One responsive ad unit. The old version rendered a <script> inside React,
 * which never executes, so ads were never requested. Here we push the slot
 * from an effect instead.
 */
export function AdSlot({ slot }: { slot: string }) {
  const consent = useConsent();
  const pushed = useRef(false);

  useEffect(() => {
    if (consent !== 'accepted' || pushed.current) return;
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers throw here; the page must keep working.
    }
  }, [consent]);

  if (consent !== 'accepted') return null;
  return (
    <aside aria-label="Advertisement" className="mx-auto w-full max-w-5xl px-4">
      <ins
        // eslint-disable-next-line tailwindcss/no-custom-classname -- AdSense hook
        className="adsbygoogle block min-h-[90px]"
        data-ad-client={AppConfig.adClient}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
