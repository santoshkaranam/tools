/** Public site URL, used for canonical links, Open Graph and the sitemap. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://tools-8jae3n.amplify.app'
).replace(/\/$/, '');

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
  supportUrl: 'https://www.buymeacoffee.com/karanamsantosh',
  contactUrl: 'https://github.com/santoshkaranam/tools/issues',
  adClient: 'ca-pub-1482811726476217',
};
