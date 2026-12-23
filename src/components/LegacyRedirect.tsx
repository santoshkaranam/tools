import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect } from 'react';

import { Layout } from '@/components/Layout';
import type { ToolId } from '@/lib/tools';
import { getTool } from '@/lib/tools';
import { SITE_URL } from '@/utils/AppConfig';

/**
 * Old long URLs (/urldecode, /jwtdecode, …) are kept as tiny pages that send
 * visitors and search engines to the new short path. A static export can't
 * issue HTTP 301s, so we use meta refresh (works without JS) + router.replace.
 */
export function LegacyRedirect({ to }: { to: ToolId }) {
  const router = useRouter();
  const tool = getTool(to);
  const target = `${tool.path}/`;

  useEffect(() => {
    router.replace(target);
  }, [router, target]);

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
