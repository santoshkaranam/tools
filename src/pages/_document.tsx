import { Head, Html, Main, NextScript } from 'next/document';

import { themeInitScript } from '@/lib/theme';
import { AppConfig, SITE_HOSTS, SITE_URL } from '@/utils/AppConfig';

/**
 * Static hosting can't issue server redirects, so alternate production
 * domains (decode-tools.info, the Amplify URL) jump to the primary domain
 * before paint, keeping path, query and hash. Dev/preview hosts are untouched.
 */
const primaryHost = new URL(SITE_URL).hostname;
const altHosts = SITE_HOSTS.filter((h) => h !== primaryHost);
const domainRedirectScript = `(function(){try{var l=location,h=l.hostname.replace(/^www\\./,'');if(${JSON.stringify(
  altHosts
)}.indexOf(h)>-1||(h===${JSON.stringify(
  primaryHost
)}&&l.hostname!==h)){l.replace(${JSON.stringify(
  SITE_URL
)}+l.pathname+l.search+l.hash)}}catch(e){}})();`;

export default function Document() {
  return (
    // Server HTML defaults to dark; the init script corrects it before paint.
    <Html lang={AppConfig.locale} className="dark" suppressHydrationWarning>
      <Head>
        <meta charSet="UTF-8" />
        {/* eslint-disable-next-line react/no-danger */}
        <script dangerouslySetInnerHTML={{ __html: domainRedirectScript }} />
        <meta name="theme-color" content="#06060e" />
        <meta name="author" content={AppConfig.author} />
        <meta name="application-name" content={AppConfig.site_name} />
        <meta name="apple-mobile-web-app-title" content={AppConfig.site_name} />
        <meta name="color-scheme" content="dark light" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="manifest" href="/site.webmanifest" />
        <link
          rel="alternate"
          type="text/plain"
          title="LLM summary"
          href="/llms.txt"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="32x32"
          href="/favicon-32x32.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="16x16"
          href="/favicon-16x16.png"
        />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        {/* eslint-disable-next-line react/no-danger */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
