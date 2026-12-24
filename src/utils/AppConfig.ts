/**
 * Primary public site URL, used for canonical links, Open Graph, sharing
 * and the sitemap. Alternate domains canonicalise to this one.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://decode-tools.online'
).replace(/\/$/, '');

/** Every production host the site is served from (primary first). */
export const SITE_HOSTS = Array.from(
  new Set([
    new URL(SITE_URL).hostname,
    'decode-tools.online',
    'decode-tools.info',
    'tools-8jae3n.amplify.app',
  ])
);

export const AppConfig = {
  site_name: 'Decode Tools',
  title: 'Decode Tools — fast, private developer utilities',
  description:
    'Free developer tools that run entirely in your browser: URL, Base64, JWT, JSON, Unix epoch and degree-to-meter converters.',
  locale: 'en',
  author: 'Santosh Karanam',
  /** X (formerly Twitter). */
  xHandle: '@kast_knight',
  xUrl: 'https://x.com/kast_knight',
  github: 'https://github.com/santoshkaranam/tools',
  githubProfile: 'https://github.com/santoshkaranam',
  linkedin: 'https://www.linkedin.com/in/santoshkaranam',
  csharpCorner: 'https://www.c-sharpcorner.com/members/santosh-karanam',
  googleScholar: 'https://scholar.google.com/citations?user=Re7VSwYAAAAJ&hl=en',
  researchGate: 'https://www.researchgate.net/profile/Santosh-Karanam',
  iiasa: 'https://iiasa.ac.at/staff/santosh-karanam',
  supportUrl: 'https://www.buymeacoffee.com/karanamsantosh',
  contactUrl: 'https://github.com/santoshkaranam/tools/issues',
  adClient: 'ca-pub-1482811726476217',
};
