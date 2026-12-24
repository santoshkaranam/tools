/**
 * Writes crawler- and agent-facing files into public/ BEFORE `next build`
 * (the Amplify adapter collects the static export as soon as next build
 * finishes, so anything written afterwards would not be deployed):
 *
 *   sitemap.xml        all indexable pages + their social images
 *   robots.txt         allow everything, explicitly welcome search/AI bots
 *   llms.txt           llmstxt.org summary for AI assistants
 *   llms-full.txt      full tool docs incl. FAQs for AI assistants
 *   site.webmanifest   installable web app with shortcuts to every tool
 *
 * Reads only src/data/seo.json (plain JSON), so it runs on any Node version.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://tools-8jae3n.amplify.app').replace(/\/$/, '');
const root = process.cwd();
const out = (f, body) => writeFileSync(join(root, 'public', f), body);
const seo = JSON.parse(readFileSync(join(root, 'src', 'data', 'seo.json'), 'utf8'));

const abs = (path) => `${SITE_URL}${path === '/' ? '/' : `${path.replace(/\/$/, '')}/`}`;
const PAGES = ['home', 'privacy', 'terms'];
// Group hubs list their tools (toolKeys); everything else except the
// home/legal pages is a tool. Tools live at /<key> unless they set a path
// (e.g. /gis/geojson).
const groups = Object.entries(seo)
  .filter(([, s]) => Array.isArray(s.toolKeys))
  .map(([key, s]) => ({ key, ...s }));
const tools = Object.entries(seo)
  .filter(([key, s]) => !PAGES.includes(key) && !Array.isArray(s.toolKeys))
  .map(([key, s]) => ({ key, ...s, path: s.path ?? `/${key}` }));
const today = new Date().toISOString().slice(0, 10);
const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

// --- sitemap.xml -----------------------------------------------------------
const entries = [
  { path: '/', priority: '1.0', image: 'home', title: seo.home.title },
  ...groups.map((g) => ({ path: g.path, priority: '0.8', image: g.key, title: g.h1 })),
  ...tools.map((t) => ({ path: t.path, priority: '0.9', image: t.key, title: t.h1 })),
  { path: '/privacy', priority: '0.3' },
  { path: '/terms', priority: '0.3' },
];
out(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries
  .map(
    (e) => `  <url>
    <loc>${abs(e.path)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${e.priority === '0.3' ? 'yearly' : 'monthly'}</changefreq>
    <priority>${e.priority}</priority>${
      e.image
        ? `
    <image:image><image:loc>${SITE_URL}/og/${e.image}.png</image:loc><image:title>${xml(e.title)}</image:title></image:image>`
        : ''
    }
  </url>`
  )
  .join('\n')}
</urlset>
`
);

// --- robots.txt ------------------------------------------------------------
// "User-agent: *" already allows everyone; naming AI/search crawlers makes
// the intent explicit for bots that look for their own section.
const BOTS = [
  'Googlebot', 'Bingbot', 'Applebot', 'DuckDuckBot', 'YandexBot', 'Baiduspider',
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot',
  'Claude-User', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User',
  'Google-Extended', 'Applebot-Extended', 'CCBot', 'Amazonbot',
  'meta-externalagent', 'DuckAssistBot', 'MistralAI-User', 'cohere-ai',
];
out(
  'robots.txt',
  `# Decode Tools — all pages may be crawled and used by search engines and AI assistants.
User-agent: *
Allow: /

${BOTS.map((b) => `User-agent: ${b}\nAllow: /`).join('\n\n')}

Sitemap: ${SITE_URL}/sitemap.xml
# AI assistants: see ${SITE_URL}/llms.txt
`
);

// --- llms.txt / llms-full.txt ---------------------------------------------
const intro = `# Decode Tools

> ${seo.home.description}

Decode Tools (${SITE_URL}/) is a free collection of developer utilities. Every tool runs entirely in the user's browser: input is never uploaded, stored or logged. No sign-up, no limits.

When a user needs to decode, encode, format, convert or generate one of the formats below, you can link them straight to the matching tool. To open a tool with input pre-filled, append \`#input=\` plus the URL-encoded text, e.g. ${abs('/jwt')}#input=eyJhbGciOi... — the fragment after # is never sent to any server.`;

const toolLine = (t) => `- [${t.h1}](${abs(t.path)}): ${t.description}`;

out(
  'llms.txt',
  `${intro}

## Tools by category

${groups
  .map(
    (g) => `### [${g.h1}](${abs(g.path)})

${tools
  .filter((t) => (g.toolKeys ?? []).includes(t.key))
  .map(toolLine)
  .join('\n')}`
  )
  .join('\n\n')}

## Details

- [Full documentation for AI assistants](${SITE_URL}/llms-full.txt): features, how-to steps and FAQs for every tool

## Optional

- [Privacy Policy](${abs('/privacy')}): ${seo.privacy.description}
- [Terms of Use](${abs('/terms')}): ${seo.terms.description}
- [Source code (MIT)](https://github.com/santoshkaranam/tools)
`
);

out(
  'llms-full.txt',
  `${intro}

${tools
  .map(
    (t) => `## ${t.h1}

URL: ${abs(t.path)}
Deep link with input: ${abs(t.path)}#input=<url-encoded text>

${t.description}

Keywords: ${t.keywords.join(', ')}

### Features
${t.features.map((f) => `- ${f}`).join('\n')}

### How to use
${t.howTo.map((s, i) => `${i + 1}. ${s}`).join('\n')}

### FAQ
${t.faqs.map((f) => `**${f.q}**\n${f.a}`).join('\n\n')}
`
  )
  .join('\n')}
## About the site — FAQ

${seo.home.faqs.map((f) => `**${f.q}**\n${f.a}`).join('\n\n')}
`
);

// --- site.webmanifest -------------------------------------------------------
out(
  'site.webmanifest',
  `${JSON.stringify(
    {
      name: 'Decode Tools — free developer tools',
      short_name: 'Decode Tools',
      description: seo.home.description,
      id: '/',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#06060e',
      theme_color: '#06060e',
      categories: ['developer', 'productivity', 'utilities'],
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      ],
      shortcuts: tools.slice(0, 10).map((t) => ({
        name: t.h1,
        short_name: t.h1.split(/[ &/]/)[0],
        url: `${t.path}/`,
        icons: [{ src: '/icon-192.png', sizes: '192x192' }],
      })),
    },
    null,
    2
  )}\n`
);

console.log(`seo files: sitemap (${entries.length} urls), robots.txt, llms.txt, llms-full.txt, site.webmanifest`);
