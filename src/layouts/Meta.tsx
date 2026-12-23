import Head from 'next/head';

import { AppConfig, SITE_URL } from '@/utils/AppConfig';

type IMetaProps = {
  title: string;
  description: string;
  /** Route path such as "/jwt"; used to build the canonical URL. */
  path: string;
  noindex?: boolean;
};

/** Page <head>: title, description, canonical, Open Graph and Twitter tags. */
const Meta = ({ title, description, path, noindex }: IMetaProps) => {
  const url = `${SITE_URL}${
    path === '/' ? '/' : `${path.replace(/\/$/, '')}/`
  }`;
  const fullTitle = path === '/' ? title : `${title} | ${AppConfig.site_name}`;

  return (
    <Head>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <meta name="viewport" content="width=device-width,initial-scale=1" />
      <link rel="canonical" href={url} />
      {noindex && <meta name="robots" content="noindex,follow" />}
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={AppConfig.site_name} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:locale" content={AppConfig.locale} />
      <meta name="twitter:card" content="summary" />
      <meta name="twitter:site" content={AppConfig.twitter} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
    </Head>
  );
};

export { Meta };
