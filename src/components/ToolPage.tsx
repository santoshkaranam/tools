import { LockClosedIcon } from '@heroicons/react/24/outline';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { AdSlot } from '@/components/Ads';
import { DemoButton, DemoSection } from '@/components/Demo';
import { Layout } from '@/components/Layout';
import { Meta } from '@/layouts/Meta';
import type { ToolId } from '@/lib/tools';
import { ACCENT, getTool, TOOLS } from '@/lib/tools';

type Props = {
  id: ToolId;
  /** SEO title, e.g. "JWT Decoder — decode JSON Web Tokens online". */
  title: string;
  description: string;
  children: ReactNode;
  /** Long-form help shown below the tool. */
  about?: ReactNode;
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

export function ToolPage({ id, title, description, children, about }: Props) {
  const tool = getTool(id);
  const others = TOOLS.filter((t) => t.id !== id);

  return (
    <Layout>
      <Meta title={title} description={description} path={tool.path} />
      <div className="mx-auto max-w-5xl px-4 pt-10 sm:px-6 sm:pt-14">
        <div className="flex items-start gap-4">
          <ToolBadge id={id} size="lg" />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {tool.name}
            </h1>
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

        <section aria-label="Tool" className="card mt-8 p-4 sm:p-6">
          {children}
        </section>
      </div>

      <DemoSection tool={tool} />

      <div className="mt-10">
        <AdSlot slot="9989965966" />
      </div>

      <div className="mx-auto mt-10 grid max-w-5xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_16rem]">
        {about && <article className="prose-tool min-w-0">{about}</article>}
        <aside
          aria-label="Other tools"
          className={about ? '' : 'lg:col-span-2'}
        >
          <h2 className="label">More tools</h2>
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
        </aside>
      </div>
    </Layout>
  );
}
