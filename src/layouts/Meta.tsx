import Head from 'next/head';

import type { PageKey } from '@/lib/seo';
import { absoluteUrl, ldJson, ogImage } from '@/lib/seo';
import { AppConfig } from '@/utils/AppConfig';

type IMetaProps = {
  title: string;
  description: string;
  /** Route path such as "/jwt"; used to build the canonical URL. */
  path: string;
  keywords?: string[];
  /** Page whose social image to use (public/og/<key>.png). */
  image?: PageKey;
  /** Structured data (schema.org JSON-LD). */
  jsonLd?: object;
  noindex?: boolean;
};

/**
 * Page <head>: title, description, keywords, canonical, robots directives,
 * Open Graph, X (twitter:* tags — X still reads these names) and JSON-LD.
 */
const Meta = ({
  title,
  description,
  path,
  keywords,
  image = 'home',
  jsonLd,
  noindex,
}: IMetaProps) => {
  const url = absoluteUrl(path);
  const fullTitle = path === '/' ? title : `${title} | ${AppConfig.site_name}`;
  const img = ogImage(image);

  return (
    <Head>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {keywords?.length ? (
        <meta name="keywords" content={keywords.join(', ')} />
      ) : null}
      <meta name="viewport" content="width=device-width,initial-scale=1" />
      <link rel="canonical" href={url} />
      <meta
        name="robots"
        content={
          noindex
            ? 'noindex,follow'
            : 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1'
        }
      />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={AppConfig.site_name} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:locale" content="en_US" />
      <meta property="og:image" content={img} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={fullTitle} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content={AppConfig.xHandle} />
      <meta name="twitter:creator" content={AppConfig.xHandle} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={img} />
      {jsonLd && (
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: ldJson(jsonLd) }}
        />
      )}
    </Head>
  );
};

export { Meta };
