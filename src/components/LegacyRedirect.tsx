import Head from 'next/head';
import Link from 'next/link';

import { Layout } from '@/components/Layout';
import type { ToolId } from '@/lib/tools';
import { getTool } from '@/lib/tools';
import { SITE_URL } from '@/utils/AppConfig';

/**
 * Old long URLs (/urldecode, /jwtdecode, …) are kept as tiny pages that send
 * visitors and search engines to the new short path. A static export can't
 * issue HTTP 301s; a 0-second meta refresh is the next best thing (search
 * engines treat it as a permanent redirect) and works without JavaScript.
 * We deliberately don't also call router.replace: doing both caused a
 * double navigation on slower connections.
 */
export function LegacyRedirect({ to }: { to: ToolId }) {
  const tool = getTool(to);
  const target = `${tool.path}/`;

  return (
    <Layout>
      <Head>
        <title>{`Moved to ${tool.path} | Decode Tools`}</title>
        <meta name="robots" content="noindex,follow" />
        <link rel="canonical" href={`${SITE_URL}${target}`} />
        <meta httpEquiv="refresh" content={`0; url=${target}`} />
      </Head>
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <p className="text-muted">
          This tool moved to{' '}
          <Link href={tool.path} className="font-mono text-neon-cyan underline">
            {tool.path}
          </Link>
          . Redirecting…
        </p>
      </div>
    </Layout>
  );
}
