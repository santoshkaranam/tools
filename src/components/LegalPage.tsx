import type { ReactNode } from 'react';

import { Layout } from '@/components/Layout';
import { Meta } from '@/layouts/Meta';
import { breadcrumbLd, graph, pageSeo } from '@/lib/seo';

export const LEGAL_UPDATED = '23 December 2026';

export function LegalPage({
  title,
  description,
  path,
  children,
}: {
  title: string;
  description: string;
  path: string;
  children: ReactNode;
}) {
  return (
    <Layout>
      <Meta
        title={title}
        description={
          pageSeo(path === '/terms' ? 'terms' : 'privacy').description ||
          description
        }
        path={path}
        keywords={pageSeo(path === '/terms' ? 'terms' : 'privacy').keywords}
        jsonLd={graph(
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: title, path },
          ])
        )}
      />
      <article className="prose-tool mx-auto max-w-3xl px-4 pt-14 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight text-fg sm:text-4xl">
          {title}
        </h1>
        <p className="text-sm">Last updated: {LEGAL_UPDATED}</p>
        {children}
      </article>
    </Layout>
  );
}
