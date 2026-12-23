import '../styles/global.css';

import type { AppProps } from 'next/app';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { useEffect } from 'react';

import { Analytics } from '@/components/Analytics';

// Self-hosted at build time by next/font: no requests to Google at runtime.
const sans = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});
const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
  // Code font is rarely above the fold; don't compete with critical requests.
  preload: false,
});

const MyApp = ({ Component, pageProps }: AppProps) => {
  // Also expose the font variables on <body> so portals (toasts) get them.
  useEffect(() => {
    document.body.classList.add(sans.variable, mono.variable);
  }, []);

  return (
    <div className={`${sans.variable} ${mono.variable} font-sans`}>
      <Component {...pageProps} />
      <Analytics />
    </div>
  );
};

export default MyApp;
