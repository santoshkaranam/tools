import {
  AcademicCapIcon,
  ArrowRightIcon,
  BuildingLibraryIcon,
  BoltIcon,
  CodeBracketIcon,
  LockClosedIcon,
  PlayCircleIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useMemo, useState } from 'react';

import { DemoSection } from '@/components/Demo';
import { Layout } from '@/components/Layout';
import { ToolBadge } from '@/components/ToolPage';
import { Meta } from '@/layouts/Meta';
import { sizeBucket, track } from '@/lib/analytics';
import { detectTools, handoff } from '@/lib/detect';
import {
  faqLd,
  graph,
  pageSeo,
  personLd,
  toolListLd,
  websiteLd,
} from '@/lib/seo';
import type { ToolId } from '@/lib/tools';
import { ACCENT, getTool, GROUPS, toolsInGroup } from '@/lib/tools';
import { AppConfig } from '@/utils/AppConfig';

const HOME = pageSeo('home');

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

const PROFILES = [
  {
    label: 'GitHub',
    href: AppConfig.githubProfile,
    hover: 'hover:border-fg hover:text-fg',
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="size-4"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.27 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
      </svg>
    ),
  },
  {
    label: 'LinkedIn',
    href: AppConfig.linkedin,
    hover: 'hover:border-neon-cyan hover:text-neon-cyan',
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
  },
  {
    label: 'X',
    href: AppConfig.xUrl,
    hover: 'hover:border-fg hover:text-fg',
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
  },
  {
    label: 'C# Corner',
    href: AppConfig.csharpCorner,
    hover: 'hover:border-neon-violet hover:text-neon-violet',
    icon: (
      <span aria-hidden="true" className="font-mono text-xs font-bold">
        C#
      </span>
    ),
  },
  {
    label: 'Google Scholar',
    href: AppConfig.googleScholar,
    hover: 'hover:border-neon-cyan hover:text-neon-cyan',
    icon: <AcademicCapIcon className="size-4" aria-hidden="true" />,
  },
  {
    label: 'ResearchGate',
    href: AppConfig.researchGate,
    hover: 'hover:border-neon-lime hover:text-neon-lime',
    icon: (
      <span aria-hidden="true" className="font-mono text-xs font-bold">
        RG
      </span>
    ),
  },
  {
    label: 'IIASA',
    href: AppConfig.iiasa,
    hover: 'hover:border-neon-pink hover:text-neon-pink',
    icon: <BuildingLibraryIcon className="size-4" aria-hidden="true" />,
  },
];

/** Paste-anything box: detects the data type and opens the right tool. */
function QuickLaunch() {
  const router = useRouter();
  const [text, setText] = useState('');
  const matches = useMemo(() => detectTools(text), [text]);

  const open = (id: ToolId) => {
    track('quick-launch', {
      detected: matches.join(','),
      chosen: id,
      size: sizeBucket(text.trim().length),
    });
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
          placeholder="Paste a JWT, JSON, timestamp, URL, Base64 or any text…"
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
      title={HOME.title}
      description={HOME.description}
      path="/"
      keywords={HOME.keywords}
      image="home"
      jsonLd={graph(
        websiteLd(),
        personLd(),
        toolListLd(),
        faqLd(HOME.faqs ?? [])
      )}
    />

    {/* Hero */}
    <section className="mx-auto max-w-5xl px-4 pb-12 pt-16 text-center sm:px-6 sm:pt-24">
      <p className="inline-flex items-center gap-2 rounded-full border border-neon-lime/40 bg-neon-lime/10 px-3 py-1 text-xs font-semibold text-neon-lime">
        <span className="size-1.5 animate-pulse rounded-full bg-neon-lime" />
        100% client-side · free · no sign-up
      </p>
      <h1 className="mt-6 text-4xl font-extrabold tracking-tight sm:text-6xl">
        {HOME.h1}
        <br />
        <span className="neon-text">Decode anything. Instantly.</span>
      </h1>
      <p className="mx-auto mt-5 max-w-2xl text-lg text-muted">{HOME.intro}</p>
      <QuickLaunch />
    </section>

    <DemoSection
      tool={{
        name: 'Decode Tools tour',
        demo: '01-landing.gif',
        accent: 'violet',
      }}
      title="Take the 30-second tour"
    />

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
      {GROUPS.map((g) => (
        <section key={g.id} aria-labelledby={`group-${g.id}`} className="mt-12">
          <div className="flex items-baseline justify-between gap-3 border-b border-line/70 pb-2">
            <h3
              id={`group-${g.id}`}
              className={`text-xl font-bold ${ACCENT[g.accent].text}`}
            >
              <Link href={g.path} className="hover:underline">
                {g.name}
              </Link>
            </h3>
            <Link href={g.path} className="text-sm text-muted hover:text-fg">
              View all {toolsInGroup(g.id).length} →
            </Link>
          </div>
          <p className="mt-2 text-sm text-muted">{g.description}</p>
          <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {toolsInGroup(g.id).map((t) => {
              const a = ACCENT[t.accent];
              return (
                <li
                  key={t.id}
                  className={`card group relative flex h-full flex-col p-5 transition hover:-translate-y-0.5 ${a.ring}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <ToolBadge id={t.id} />
                    <span
                      className={`rounded-md border border-line px-2 py-0.5 font-mono text-xs ${a.text}`}
                    >
                      {t.path}
                    </span>
                  </div>
                  <h4 className="mt-4 text-lg font-semibold">
                    {/* Stretched link: the whole card opens the tool. */}
                    <Link
                      href={t.path}
                      className="after:absolute after:inset-0 after:rounded-2xl"
                    >
                      {t.name}
                    </Link>
                  </h4>
                  <p className={`mt-0.5 text-sm font-medium ${a.text}`}>
                    {t.tagline}
                  </p>
                  <p className="mt-2 flex-1 text-sm text-muted">
                    {t.description}
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-fg">
                      Open tool
                      <ArrowRightIcon
                        className="size-4 transition group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </span>
                    <Link
                      href={`${t.path}/#demo`}
                      className={`relative z-10 inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-muted transition hover:text-fg ${a.ring}`}
                      aria-label={`Watch the ${t.name} demo`}
                    >
                      <PlayCircleIcon
                        className={`size-4 ${a.text}`}
                        aria-hidden="true"
                      />
                      Demo
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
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

    {/* FAQ — visible answers for people, search engines and AI assistants */}
    <section
      aria-labelledby="home-faq"
      className="mx-auto max-w-3xl px-4 py-12 sm:px-6"
    >
      <h2 id="home-faq" className="text-center text-2xl font-bold sm:text-3xl">
        Frequently asked questions
      </h2>
      <div className="mt-8 space-y-2">
        {(HOME.faqs ?? []).map((f) => (
          <details
            key={f.q}
            className="group rounded-xl border border-line bg-surface/60 px-4 py-3 open:border-neon-cyan/40"
          >
            <summary className="cursor-pointer list-none font-semibold marker:hidden">
              <span className="mr-2 inline-block text-neon-cyan transition group-open:rotate-90">
                ›
              </span>
              {f.q}
            </summary>
            <p className="mt-2 text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </section>

    {/* Creator */}
    <section
      aria-labelledby="creator-title"
      className="mx-auto max-w-4xl px-4 py-12 sm:px-6"
    >
      <div className="card relative overflow-hidden p-8">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 -top-24 mx-auto h-48 w-2/3 rounded-full bg-neon-pink/20 blur-3xl"
        />
        <div className="relative flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
          <Image
            src="/profile.jpg"
            alt={`${AppConfig.author} on GitHub`}
            width={128}
            height={128}
            className="size-28 shrink-0 rounded-full border-2 border-neon-cyan object-cover shadow-glow-cyan sm:size-32"
          />
          <div className="min-w-0 flex-1">
            <p className="label">Made with ⚡ by</p>
            <h2 id="creator-title" className="mt-1 text-2xl font-bold">
              {AppConfig.author}
            </h2>
            <p className="mt-2 text-muted">
              Software engineer building small, useful tools. Decode Tools is a
              side project kept free by ads and the occasional coffee — or
              battery. Ideas and bug reports are always welcome.
            </p>
            <ul
              aria-label="Profiles"
              className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start"
            >
              {PROFILES.map((p) => (
                <li key={p.label}>
                  <a
                    href={p.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`btn px-3.5 py-2 ${p.hover}`}
                  >
                    {p.icon}
                    {p.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3 border-t border-line pt-6">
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
