import { Head, Html, Main, NextScript } from 'next/document';

import { themeInitScript } from '@/lib/theme';
import { AppConfig } from '@/utils/AppConfig';

export default function Document() {
  return (
    // Server HTML defaults to dark; the init script corrects it before paint.
    <Html lang={AppConfig.locale} className="dark" suppressHydrationWarning>
      <Head>
        <meta charSet="UTF-8" />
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
