import {
  ArrowRightIcon,
  ChevronRightIcon,
  PlayCircleIcon,
} from '@heroicons/react/24/outline';
import Link from 'next/link';

import { Layout } from '@/components/Layout';
import { ToolBadge } from '@/components/ToolPage';
import { Meta } from '@/layouts/Meta';
import { absoluteUrl, breadcrumbLd, faqLd, graph, pageSeo } from '@/lib/seo';
import type { GroupId } from '@/lib/tools';
import { ACCENT, getGroup, GROUPS, toolsInGroup } from '@/lib/tools';

/** Hub page for one group of tools, e.g. /generators. */
export function CategoryPage({ id }: { id: GroupId }) {
  const group = getGroup(id);
  const seo = pageSeo(id);
  const tools = toolsInGroup(id);
  const jsonLd = graph(
    {
      '@type': 'CollectionPage',
      name: seo.h1 ?? group.name,
      url: absoluteUrl(group.path),
      description: seo.description,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: tools.map((t, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: absoluteUrl(t.path),
          name: pageSeo(t.id).h1 ?? t.name,
        })),
      },
    },
    breadcrumbLd([
      { name: 'Home', path: '/' },
      { name: group.name, path: group.path },
    ]),
    ...(seo.faqs?.length ? [faqLd(seo.faqs)] : [])
  );

  return (
    <Layout>
      <Meta
        title={seo.title}
        description={seo.description}
        path={group.path}
        keywords={seo.keywords}
        image={id}
        jsonLd={jsonLd}
      />
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8">
        <nav aria-label="Breadcrumb" className="mb-6 text-xs text-muted">
          <ol className="flex items-center gap-1">
            <li>
              <Link href="/" className="hover:text-neon-cyan">
                Home
              </Link>
            </li>
            <li className="flex items-center gap-1">
              <ChevronRightIcon className="size-3" aria-hidden="true" />
              <span aria-current="page" className="text-fg">
                {group.name}
              </span>
            </li>
          </ol>
        </nav>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {seo.h1 ?? group.name}
        </h1>
        {seo.catchphrase && (
          <p className={`mt-1 font-semibold ${ACCENT[group.accent].text}`}>
            {seo.catchphrase}
          </p>
        )}
        <p className="mt-3 max-w-3xl text-muted">
          {seo.intro ?? group.description}
        </p>

        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((t) => {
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
                <h2 className="mt-4 text-lg font-semibold">
                  <Link
                    href={t.path}
                    className="after:absolute after:inset-0 after:rounded-2xl"
                  >
                    {pageSeo(t.id).h1 ?? t.name}
                  </Link>
                </h2>
                <p className={`mt-0.5 text-sm font-medium ${a.text}`}>
                  {t.tagline}
                </p>
                <p className="mt-2 flex-1 text-sm text-muted">
                  {t.description}
                </p>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1 text-sm font-semibold">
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

        {seo.faqs?.length ? (
          <section
            aria-labelledby="cat-faq"
            className="prose-tool mx-auto mt-16 max-w-3xl"
          >
            <h2 id="cat-faq">Frequently asked questions</h2>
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

        <nav aria-label="Other categories" className="mt-16">
          <h2 className="label">More categories</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {GROUPS.filter((g) => g.id !== id).map((g) => (
              <li key={g.id}>
                <Link
                  href={g.path}
                  className={`inline-flex rounded-full border border-line px-3 py-1.5 text-sm hover:text-fg ${
                    ACCENT[g.accent].ring
                  }`}
                >
                  {g.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </Layout>
  );
}
