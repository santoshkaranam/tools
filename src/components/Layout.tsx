import {
  Bars3Icon,
  ChevronDownIcon,
  HeartIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import Link from 'next/link';
import { useRouter } from 'next/router';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';

import { AdsScript } from '@/components/Ads';
import { CookieConsent } from '@/components/CookieConsent';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { resetConsent } from '@/lib/consent';
import { ACCENT, TOOLS } from '@/lib/tools';
import { AppConfig } from '@/utils/AppConfig';

const isActive = (pathname: string, href: string) =>
  pathname.replace(/\/$/, '') === href;

/** Desktop "Tools" dropdown for widths where the inline list doesn't fit. */
function ToolsMenu({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => setOpen(false), [pathname]);

  const current = TOOLS.find((t) => isActive(pathname, t.path));

  return (
    <div ref={ref} className="relative ml-4 hidden lg:block xl:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="tools-menu"
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-raised ${
          current ? 'text-neon-cyan' : 'text-muted hover:text-fg'
        }`}
        data-testid="tools-menu-button"
      >
        {current ? current.short : 'Tools'}
        <ChevronDownIcon
          className={`size-4 transition ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          id="tools-menu"
          className="absolute left-0 top-full mt-2 w-[34rem] animate-fade-up rounded-2xl border border-line bg-surface p-2 shadow-2xl"
        >
          <ul className="grid grid-cols-2 gap-1">
            {TOOLS.map((t) => (
              <li key={t.id}>
                <Link
                  href={t.path}
                  aria-current={isActive(pathname, t.path) ? 'page' : undefined}
                  className="flex items-center gap-3 rounded-xl p-2 hover:bg-raised"
                >
                  <span
                    aria-hidden="true"
                    className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg border bg-raised font-mono text-xs font-bold ${
                      ACCENT[t.accent].border
                    } ${ACCENT[t.accent].text}`}
                  >
                    {t.glyph}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-fg">
                      {t.name}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {t.tagline}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Header() {
  const { pathname, events } = useRouter();
  const [open, setOpen] = useState(false);

  // Close the mobile menu after navigating.
  useEffect(() => {
    const close = () => setOpen(false);
    events?.on('routeChangeStart', close);
    return () => events?.off('routeChangeStart', close);
  }, [events]);

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/75 backdrop-blur-xl">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <nav
        aria-label="Main navigation"
        className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6"
      >
        <Link href="/" className="flex items-center gap-2.5 font-bold">
          <Logo className="size-8" />
          <span className="text-lg tracking-tight">
            Decode<span className="neon-text">Tools</span>
          </span>
        </Link>

        <ul className="ml-6 hidden items-center gap-1 xl:flex">
          {TOOLS.map((t) => {
            const active = isActive(pathname, t.path);
            return (
              <li key={t.id}>
                <Link
                  href={t.path}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? 'bg-raised text-neon-cyan'
                      : 'text-muted hover:bg-raised hover:text-fg'
                  }`}
                >
                  {t.short}
                </Link>
              </li>
            );
          })}
        </ul>

        <ToolsMenu pathname={pathname} />

        <div className="ml-auto flex items-center gap-2">
          <a
            href={AppConfig.supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-muted transition hover:text-neon-pink sm:inline-flex"
          >
            <HeartIcon className="size-4" aria-hidden="true" />
            Support
          </a>
          <ThemeToggle />
          <button
            type="button"
            className="inline-flex size-9 items-center justify-center rounded-lg border border-line bg-raised lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? (
              <XMarkIcon className="size-5" aria-hidden="true" />
            ) : (
              <Bars3Icon className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {open && (
        <div
          id="mobile-menu"
          className="animate-fade-up border-t border-line bg-bg/95 px-4 pb-4 pt-2 lg:hidden"
        >
          <ul className="grid gap-1">
            {TOOLS.map((t) => (
              <li key={t.id}>
                <Link
                  href={t.path}
                  className="flex items-center justify-between rounded-lg px-3 py-2.5 text-fg hover:bg-raised"
                  aria-current={isActive(pathname, t.path) ? 'page' : undefined}
                >
                  <span>{t.name}</span>
                  <span className="font-mono text-xs text-muted">{t.path}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-24 border-t border-line/70 bg-surface/40">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <Link href="/" className="flex items-center gap-2.5 font-bold">
            <Logo className="size-7" />
            <span>
              Decode<span className="neon-text">Tools</span>
            </span>
          </Link>
          <p className="mt-3 max-w-sm text-sm text-muted">
            Fast, free developer utilities. Everything runs in your browser —
            nothing you paste is ever uploaded.
          </p>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {[
              ['GitHub', AppConfig.githubProfile],
              ['LinkedIn', AppConfig.linkedin],
              ['X', AppConfig.xUrl],
              ['C# Corner', AppConfig.csharpCorner],
            ].map(([label, href]) => (
              <li key={label}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted hover:text-neon-cyan"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="label">Tools</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {TOOLS.map((t) => (
              <li key={t.id}>
                <Link href={t.path} className="text-muted hover:text-neon-cyan">
                  {t.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="label">Site</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/privacy" className="text-muted hover:text-neon-cyan">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="text-muted hover:text-neon-cyan">
                Terms of Use
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={resetConsent}
                className="text-muted hover:text-neon-cyan"
              >
                Cookie settings
              </button>
            </li>
            <li>
              <a
                href={AppConfig.github}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted hover:text-neon-cyan"
              >
                Source on GitHub
              </a>
            </li>
            <li>
              <a
                href={AppConfig.supportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted hover:text-neon-pink"
              >
                Buy me a battery ⚡
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line/70 py-5 text-center text-xs text-muted">
        © {new Date().getFullYear()} {AppConfig.author} · MIT licensed
      </div>
    </footer>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      {/* Decorative neon backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div className="bg-grid absolute inset-x-0 top-0 h-[42rem]" />
        <div className="absolute -top-40 left-1/2 h-[30rem] w-[60rem] -translate-x-1/2 rounded-full bg-neon-violet/20 blur-3xl dark:bg-neon-violet/15" />
        <div className="absolute -right-40 -top-20 size-80 rounded-full bg-neon-cyan/20 blur-3xl dark:bg-neon-cyan/10" />
      </div>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <CookieConsent />
      <AdsScript />
    </div>
  );
}
