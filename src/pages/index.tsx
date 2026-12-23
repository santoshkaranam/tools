import {
  ArrowRightIcon,
  BoltIcon,
  CodeBracketIcon,
  LockClosedIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useMemo, useState } from 'react';

import { Layout } from '@/components/Layout';
import { ToolBadge } from '@/components/ToolPage';
import { Meta } from '@/layouts/Meta';
import { detectTools, handoff } from '@/lib/detect';
import type { ToolId } from '@/lib/tools';
import { ACCENT, getTool, TOOLS } from '@/lib/tools';
import { AppConfig } from '@/utils/AppConfig';

const FEATURES = [
  {
    icon: LockClosedIcon,
    title: 'Private by design',
    text: 'Every conversion runs in your browser. Tokens, payloads and secrets are never uploaded or logged.',
    color: 'text-neon-lime',
  },
  {
    icon: BoltIcon,
    title: 'Instant results',
    text: 'Output updates as you type, with clear errors that point to the exact problem — no submit buttons.',
    color: 'text-neon-yellow',
  },
  {
    icon: SparklesIcon,
    title: 'Dark or light',
    text: 'Neon dark mode by default, a clean light theme one click away. Your choice is remembered.',
    color: 'text-neon-pink',
  },
  {
    icon: CodeBracketIcon,
    title: 'Free & open source',
    text: 'No sign-up, no limits. MIT-licensed source on GitHub — contributions welcome.',
    color: 'text-neon-cyan',
  },
];

/** Paste-anything box: detects the data type and opens the right tool. */
function QuickLaunch() {
  const router = useRouter();
  const [text, setText] = useState('');
  const matches = useMemo(() => detectTools(text), [text]);

  const open = (id: ToolId) => {
    handoff(id, text.trim());
    router.push(getTool(id).path);
  };

  return (
    <form
      className="card mx-auto mt-10 max-w-2xl p-2 text-left shadow-glow-violet"
      onSubmit={(e) => {
        e.preventDefault();
        if (matches[0]) open(matches[0]);
      }}
    >
      <label htmlFor="quick" className="sr-only">
        Paste anything to decode
      </label>
      <div className="flex gap-2">
        <input
          id="quick"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste a JWT, JSON, timestamp, %-encoded URL, Base64…"
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-xl bg-transparent p-3 font-mono text-sm text-fg placeholder:text-muted/70 focus:outline-none"
        />
        <button
          type="submit"
          className="btn-primary shrink-0"
          disabled={!matches[0]}
        >
          Decode
          <ArrowRightIcon className="size-4" aria-hidden="true" />
        </button>
      </div>
      {matches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 pb-1 pt-2.5 text-xs text-muted">
          <span>Looks like:</span>
          {matches.map((id, i) => {
            const t = getTool(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => open(id)}
                className={`rounded-full border px-2.5 py-1 font-semibold transition hover:brightness-125 ${
                  ACCENT[t.accent].text
                } ${i === 0 ? ACCENT[t.accent].border : 'border-line'}`}
              >
                {t.short}
              </button>
            );
          })}
        </div>
      )}
    </form>
  );
}

const Index = () => (
  <Layout>
    <Meta
      title={AppConfig.title}
      description={AppConfig.description}
      path="/"
    />

    {/* Hero */}
    <section className="mx-auto max-w-5xl px-4 pb-12 pt-16 text-center sm:px-6 sm:pt-24">
      <p className="inline-flex items-center gap-2 rounded-full border border-neon-lime/40 bg-neon-lime/10 px-3 py-1 text-xs font-semibold text-neon-lime">
        <span className="size-1.5 animate-pulse rounded-full bg-neon-lime" />
        100% client-side · free · no sign-up
      </p>
      <h1 className="mt-6 text-4xl font-extrabold tracking-tight sm:text-6xl">
        Decode anything.
        <br />
        <span className="neon-text">Instantly. Privately.</span>
      </h1>
      <p className="mx-auto mt-5 max-w-2xl text-lg text-muted">
        A neon-fast toolbox for developers — URL, Base64, JWT, JSON, Unix time
        and geo conversions that run entirely in your browser.
      </p>
      <QuickLaunch />
    </section>

    {/* Tools */}
    <section
      id="tools"
      aria-labelledby="tools-title"
      className="mx-auto max-w-6xl px-4 py-12 sm:px-6"
    >
      <h2
        id="tools-title"
        className="text-center text-2xl font-bold sm:text-3xl"
      >
        Pick a tool
      </h2>
      <p className="mt-2 text-center text-muted">
        Short, memorable links — bookmark the ones you use.
      </p>
      <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((t) => {
          const a = ACCENT[t.accent];
          return (
            <li key={t.id}>
              <Link
                href={t.path}
                className={`card group flex h-full flex-col p-5 transition hover:-translate-y-0.5 ${a.ring}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <ToolBadge id={t.id} />
                  <span
                    className={`rounded-md border border-line px-2 py-0.5 font-mono text-xs ${a.text}`}
                  >
                    {t.path}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold">{t.name}</h3>
                <p className={`mt-0.5 text-sm font-medium ${a.text}`}>
                  {t.tagline}
                </p>
                <p className="mt-2 flex-1 text-sm text-muted">
                  {t.description}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-fg">
                  Open tool
                  <ArrowRightIcon
                    className="size-4 transition group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>

    {/* Features */}
    <section
      aria-labelledby="why-title"
      className="mx-auto max-w-6xl px-4 py-12 sm:px-6"
    >
      <h2 id="why-title" className="text-center text-2xl font-bold sm:text-3xl">
        Built for everyday debugging
      </h2>
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <div key={f.title} className="card p-5">
            <f.icon className={`size-7 ${f.color}`} aria-hidden="true" />
            <h3 className="mt-3 font-semibold">{f.title}</h3>
            <p className="mt-1 text-sm text-muted">{f.text}</p>
          </div>
        ))}
      </div>
    </section>

    {/* Creator / CTA */}
    <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="card relative overflow-hidden p-8 text-center">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 -top-24 mx-auto h-48 w-2/3 rounded-full bg-neon-pink/20 blur-3xl"
        />
        <h2 className="text-2xl font-bold">
          Made with ⚡ by {AppConfig.author}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-muted">
          Decode Tools is a side project kept free by ads and the occasional
          coffee — or battery. Ideas and bug reports are always welcome.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a
            href={AppConfig.supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary"
          >
            Buy me a battery
          </a>
          <a
            href={AppConfig.contactUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn px-4 py-2"
          >
            Suggest a tool
          </a>
        </div>
      </div>
    </section>
  </Layout>
);

export default Index;
