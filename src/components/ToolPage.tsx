import { ChevronRightIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { AdSlot } from '@/components/Ads';
import { DemoButton, DemoSection } from '@/components/Demo';
import { Layout } from '@/components/Layout';
import { Meta } from '@/layouts/Meta';
import {
  breadcrumbLd,
  faqLd,
  graph,
  howToLd,
  pageSeo,
  webAppLd,
} from '@/lib/seo';
import type { ToolId } from '@/lib/tools';
import { ACCENT, getGroup, getTool, GROUPS, TOOLS } from '@/lib/tools';

type Props = {
  id: ToolId;
  children: ReactNode;
  /** Long-form help shown below the tool. */
  about?: ReactNode;
  /** Full-width tool area (e.g. editor + map). */
  wide?: boolean;
};

export function ToolBadge({
  id,
  size = 'md',
}: {
  id: ToolId;
  size?: 'md' | 'lg';
}) {
  const t = getTool(id);
  const a = ACCENT[t.accent];
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border bg-raised font-mono font-bold ${
        a.border
      } ${a.text} ${a.glow} ${
        size === 'lg' ? 'size-14 text-lg' : 'size-11 text-sm'
      }`}
    >
      {t.glyph}
    </span>
  );
}

export function ToolPage({ id, children, about, wide }: Props) {
  const tool = getTool(id);
  const seo = pageSeo(id);
  const heading = seo.h1 ?? tool.name;
  const others = TOOLS.filter((t) => t.group === tool.group && t.id !== id);
  const group = getGroup(tool.group);
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: group.name, path: group.path },
    { name: heading, path: tool.path },
  ];
  const jsonLd = graph(
    webAppLd(id),
    breadcrumbLd(crumbs),
    ...(seo.faqs?.length ? [faqLd(seo.faqs)] : []),
    ...(seo.howTo?.length
      ? [howToLd(`How to use the ${heading}`, seo.howTo)]
      : [])
  );

  return (
    <Layout>
      <Meta
        title={seo.title}
        description={seo.description}
        path={tool.path}
        keywords={seo.keywords}
        image={id}
        jsonLd={jsonLd}
      />
      <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 sm:pt-8">
        <nav aria-label="Breadcrumb" className="mb-6 text-xs text-muted">
          <ol className="flex flex-wrap items-center gap-1">
            {crumbs.map((c, i) => (
              <li key={c.path} className="flex items-center gap-1">
                {i > 0 && (
                  <ChevronRightIcon className="size-3" aria-hidden="true" />
                )}
                {i < crumbs.length - 1 ? (
                  <Link href={c.path} className="hover:text-neon-cyan">
                    {c.name}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-fg">
                    {c.name}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <div className="flex items-start gap-4">
          <ToolBadge id={id} size="lg" />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {heading}
            </h1>
            {seo.catchphrase && (
              <p
                className={`mt-0.5 text-sm font-semibold ${
                  ACCENT[tool.accent].text
                }`}
              >
                {seo.catchphrase}
              </p>
            )}
            <p className="mt-1 text-muted">{tool.description}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted">
              <LockClosedIcon
                className="size-3.5 text-neon-lime"
                aria-hidden="true"
              />
              Runs locally in your browser — nothing is uploaded.
            </p>
          </div>
          <div className="ml-auto hidden sm:block">
            <DemoButton tool={tool} />
          </div>
        </div>
        <div className="mt-4 sm:hidden">
          <DemoButton tool={tool} />
        </div>

        {!wide && (
          <section aria-label="Tool" className="card mt-8 p-4 sm:p-6">
            {children}
          </section>
        )}
      </div>
      {wide && (
        <section
          aria-label="Tool"
          className="card mx-auto mt-8 max-w-[110rem] p-3 sm:mx-4 sm:p-4 2xl:mx-auto"
        >
          {children}
        </section>
      )}

      <DemoSection tool={tool} />

      <div className="mt-10">
        <AdSlot slot="9989965966" />
      </div>

      <div className="mx-auto mt-10 grid max-w-5xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_16rem]">
        <article className="prose-tool min-w-0">
          {seo.intro && (
            <>
              <h2>
                About this{' '}
                {heading.toLowerCase().includes('generator')
                  ? 'generator'
                  : 'tool'}
              </h2>
              <p>{seo.intro}</p>
            </>
          )}
          {seo.howTo?.length ? (
            <>
              <h2>How to use the {heading}</h2>
              <ol className="list-decimal space-y-1 pl-5">
                {seo.howTo.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </>
          ) : null}
          {about}
          {seo.features?.length ? (
            <>
              <h2>Features</h2>
              <ul>
                {seo.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </>
          ) : null}
          {seo.faqs?.length ? (
            <section aria-labelledby="faq-title">
              <h2 id="faq-title">Frequently asked questions</h2>
              <div className="mt-3 space-y-2">
                {seo.faqs.map((f) => (
                  <details
                    key={f.q}
                    className="group rounded-xl border border-line bg-surface/60 px-4 py-3 open:border-neon-cyan/40"
                  >
                    <summary className="cursor-pointer list-none font-semibold text-fg marker:hidden">
                      <span className="mr-2 inline-block text-neon-cyan transition group-open:rotate-90">
                        ›
                      </span>
                      {f.q}
                    </summary>
                    <p className="mt-2">{f.a}</p>
                  </details>
                ))}
              </div>
            </section>
          ) : null}
        </article>
        <aside
          aria-label="Other tools"
          className={about ? '' : 'lg:col-span-2'}
        >
          <h2 className="label">More {group.name.toLowerCase()}</h2>
          <ul className="mt-3 grid gap-2">
            {others.map((t) => (
              <li key={t.id}>
                <Link
                  href={t.path}
                  className={`flex items-center gap-3 rounded-xl border border-line bg-surface/60 p-2.5 transition ${
                    ACCENT[t.accent].ring
                  }`}
                >
                  <ToolBadge id={t.id} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {t.name}
                    </span>
                    <span className="block font-mono text-xs text-muted">
                      {t.path}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <h2 className="label mt-6">Other categories</h2>
          <ul className="mt-3 grid gap-1 text-sm">
            {GROUPS.filter((g) => g.id !== tool.group).map((g) => (
              <li key={g.id}>
                <Link href={g.path} className="text-muted hover:text-neon-cyan">
                  {g.name} →
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </Layout>
  );
}
