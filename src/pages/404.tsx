import Link from 'next/link';
import { useEffect } from 'react';

import { Layout } from '@/components/Layout';
import { ToolBadge } from '@/components/ToolPage';
import { Meta } from '@/layouts/Meta';
import { track } from '@/lib/analytics';
import { TOOLS } from '@/lib/tools';

const NotFound = () => {
  useEffect(() => {
    track('page-not-found', { path: window.location.pathname });
  }, []);

  return (
    <Layout>
      <Meta
        title="Page not found"
        description="This page does not exist."
        path="/404"
        noindex
      />
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <p className="neon-text font-mono text-7xl font-extrabold">404</p>
        <h1 className="mt-4 text-2xl font-bold">
          This page could not be decoded.
        </h1>
        <p className="mt-2 text-muted">
          Maybe one of these is what you were looking for:
        </p>
        <ul className="mt-8 grid gap-3 text-left sm:grid-cols-2">
          {TOOLS.map((t) => (
            <li key={t.id}>
              <Link
                href={t.path}
                className="flex items-center gap-3 rounded-xl border border-line bg-surface/60 p-3 hover:border-neon-cyan/70"
              >
                <ToolBadge id={t.id} />
                <span>
                  <span className="block font-semibold">{t.name}</span>
                  <span className="font-mono text-xs text-muted">{t.path}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Layout>
  );
};

export default NotFound;
