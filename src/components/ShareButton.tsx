import {
  ChatBubbleLeftEllipsisIcon,
  ChatBubbleOvalLeftIcon,
  EnvelopeIcon,
  EllipsisHorizontalIcon,
  LinkIcon,
  PaperAirplaneIcon,
  ShareIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { useRouter } from 'next/router';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';

import { copyText } from '@/components/CopyButton';
import { useToast } from '@/components/Toast';
import { pageName, track } from '@/lib/analytics';
import { AppConfig, SITE_URL } from '@/utils/AppConfig';

type Target = {
  id: string;
  label: string;
  /** Brand colour for the icon tile. */
  tile: string;
  icon: ReactNode;
  href: (url: string, title: string) => string;
};

const e = encodeURIComponent;

const Letter = ({ children }: { children: ReactNode }) => (
  <span aria-hidden="true" className="text-sm font-black leading-none">
    {children}
  </span>
);

const TARGETS: Target[] = [
  {
    id: 'x',
    label: 'X',
    tile: 'bg-black text-white',
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="size-4"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
      </svg>
    ),
    href: (u, t) =>
      `https://x.com/intent/post?url=${e(u)}&text=${e(t)}&via=${e(
        AppConfig.xHandle.replace(/^@/, '')
      )}`,
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    tile: 'bg-[#0A66C2] text-white',
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="size-4"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9h4v12H3V9Zm7 0h3.8v1.7h.05c.53-1 1.84-2.05 3.78-2.05C21.6 8.65 22 11.3 22 14.7V21h-4v-5.6c0-1.34-.03-3.06-1.86-3.06-1.87 0-2.15 1.46-2.15 2.96V21h-4V9Z" />
      </svg>
    ),
    href: (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${e(u)}`,
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    tile: 'bg-[#25D366] text-white',
    icon: <ChatBubbleOvalLeftIcon className="size-4" aria-hidden="true" />,
    href: (u, t) => `https://wa.me/?text=${e(`${t} ${u}`)}`,
  },
  {
    id: 'facebook',
    label: 'Facebook',
    tile: 'bg-[#1877F2] text-white',
    icon: <Letter>f</Letter>,
    href: (u) => `https://www.facebook.com/sharer/sharer.php?u=${e(u)}`,
  },
  {
    id: 'telegram',
    label: 'Telegram',
    tile: 'bg-[#26A5E4] text-white',
    icon: (
      <PaperAirplaneIcon className="size-4 -rotate-12" aria-hidden="true" />
    ),
    href: (u, t) => `https://t.me/share/url?url=${e(u)}&text=${e(t)}`,
  },
  {
    id: 'reddit',
    label: 'Reddit',
    tile: 'bg-[#FF4500] text-white',
    icon: <Letter>r/</Letter>,
    href: (u, t) => `https://www.reddit.com/submit?url=${e(u)}&title=${e(t)}`,
  },
  {
    id: 'bluesky',
    label: 'Bluesky',
    tile: 'bg-[#1185FE] text-white',
    icon: <Letter>bs</Letter>,
    href: (u, t) => `https://bsky.app/intent/compose?text=${e(`${t} ${u}`)}`,
  },
  {
    id: 'hackernews',
    label: 'Hacker News',
    tile: 'bg-[#FF6600] text-white',
    icon: <Letter>Y</Letter>,
    href: (u, t) =>
      `https://news.ycombinator.com/submitlink?u=${e(u)}&t=${e(t)}`,
  },
  {
    id: 'email',
    label: 'Email',
    tile: 'bg-raised text-fg border border-line',
    icon: <EnvelopeIcon className="size-4" aria-hidden="true" />,
    href: (u, t) => `mailto:?subject=${e(t)}&body=${e(`${t}\n\n${u}`)}`,
  },
  {
    id: 'sms',
    label: 'Message',
    tile: 'bg-[#34C759] text-white',
    icon: <ChatBubbleLeftEllipsisIcon className="size-4" aria-hidden="true" />,
    // `?&body=` works on both iOS and Android.
    href: (u, t) => `sms:?&body=${e(`${t} ${u}`)}`,
  },
];

const tileCls =
  'inline-flex size-8 shrink-0 items-center justify-center rounded-lg';
const itemCls =
  'flex w-full items-center gap-3 rounded-xl p-2 text-left text-sm font-medium text-fg hover:bg-raised focus:bg-raised focus:outline-none';

/** Floating share button (bottom-right) with popular share targets. */
export function ShareButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const toast = useToast();

  useEffect(() => {
    setCanNativeShare(typeof navigator !== 'undefined' && !!navigator.share);
  }, []);

  // Close on route change, outside click and Escape.
  useEffect(() => {
    const close = () => setOpen(false);
    router.events?.on('routeChangeStart', close);
    return () => router.events?.off('routeChangeStart', close);
  }, [router.events]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (ev: MouseEvent) => {
      if (!rootRef.current?.contains(ev.target as Node)) setOpen(false);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  /** Canonical page URL (no query/hash, which may hold pasted data). */
  const shareData = () => {
    const path = (router.asPath || '/').split(/[?#]/)[0] || '/';
    const url = `${SITE_URL}${path === '/' ? '/' : path}`;
    const title =
      (typeof document !== 'undefined' && document.title) || AppConfig.title;
    return { url, title };
  };

  const log = (target: string) => track('share', { target, page: pageName() });

  const onCopy = async () => {
    const { url } = shareData();
    log('copy');
    if (await copyText(url)) toast.show('Link copied');
    setOpen(false);
  };

  const onNative = async () => {
    const { url, title } = shareData();
    log('native');
    setOpen(false);
    try {
      await navigator.share({ title, url });
    } catch {
      // User cancelled — nothing to do.
    }
  };

  const { url, title } = shareData();

  return (
    <div
      ref={rootRef}
      className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6 print:hidden"
    >
      {open && (
        <div
          id="share-menu"
          role="menu"
          aria-label="Share this page"
          className="max-h-[70vh] w-64 animate-fade-up overflow-y-auto rounded-2xl border border-line bg-surface p-2 shadow-2xl"
        >
          <p className="label px-2 pb-1 pt-1.5">Share this page</p>
          <ul className="grid gap-0.5">
            <li>
              <button
                type="button"
                role="menuitem"
                className={itemCls}
                onClick={onCopy}
                data-testid="share-copy"
              >
                <span className={`${tileCls} bg-neon-cyan text-bg`}>
                  <LinkIcon className="size-4" aria-hidden="true" />
                </span>
                Copy link
              </button>
            </li>
            {TARGETS.map((t) => (
              <li key={t.id}>
                <a
                  role="menuitem"
                  href={t.href(url, title)}
                  target={
                    t.id === 'email' || t.id === 'sms' ? undefined : '_blank'
                  }
                  rel="noopener noreferrer"
                  className={itemCls}
                  onClick={() => {
                    log(t.id);
                    setOpen(false);
                  }}
                  data-testid={`share-${t.id}`}
                >
                  <span className={`${tileCls} ${t.tile}`}>{t.icon}</span>
                  {t.label}
                </a>
              </li>
            ))}
            {canNativeShare && (
              <li>
                <button
                  type="button"
                  role="menuitem"
                  className={itemCls}
                  onClick={onNative}
                >
                  <span className={`${tileCls} border border-line bg-raised`}>
                    <EllipsisHorizontalIcon
                      className="size-4"
                      aria-hidden="true"
                    />
                  </span>
                  More…
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
      <button
        type="button"
        aria-label={open ? 'Close share menu' : 'Share this page'}
        aria-expanded={open}
        aria-controls="share-menu"
        aria-haspopup="menu"
        title="Share"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex size-12 items-center justify-center rounded-full bg-neon-cyan text-bg shadow-glow-cyan transition hover:scale-105 hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-neon-violet focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        data-testid="share-button"
      >
        {open ? (
          <XMarkIcon className="size-6" aria-hidden="true" />
        ) : (
          <ShareIcon className="size-6" aria-hidden="true" />
        )}
      </button>
      {toast.node}
    </div>
  );
}
