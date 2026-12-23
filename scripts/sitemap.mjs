/**
 * Writes public/sitemap.xml and public/robots.txt BEFORE `next build`.
 *
 * Why not next-sitemap? It runs after the build, but the Amplify adapter
 * collects the static export when `next build` finishes, so files written
 * later never get deployed. Generating into public/ first means Next copies
 * them into the export like any other static asset.
 *
 * Routes are discovered from src/pages, skipping _app/_document, 404 and the
 * legacy redirect pages (files that render <LegacyRedirect>).
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://tools-8jae3n.amplify.app'
).replace(/\/$/, '');

const pagesDir = join(process.cwd(), 'src', 'pages');

const routes = readdirSync(pagesDir)
  .filter((f) => /\.tsx?$/.test(f) && !f.startsWith('_') && !/^404\./.test(f))
  .filter((f) => !readFileSync(join(pagesDir, f), 'utf8').includes('LegacyRedirect'))
  .map((f) => f.replace(/\.tsx?$/, ''))
  .map((name) => (name === 'index' ? '/' : `/${name}/`))
  .sort((a, b) => (a === '/' ? -1 : b === '/' ? 1 : a.localeCompare(b)));

const LOW_PRIORITY = new Set(['/privacy/', '/terms/']);
const today = new Date().toISOString().slice(0, 10);

const urls = routes
  .map((r) => {
    const priority = r === '/' ? '1.0' : LOW_PRIORITY.has(r) ? '0.3' : '0.8';
    return `  <url><loc>${SITE_URL}${r}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>${priority}</priority></url>`;
  })
  .join('\n');

writeFileSync(
  join(process.cwd(), 'public', 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
);

writeFileSync(
  join(process.cwd(), 'public', 'robots.txt'),
  `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`
);

console.log(`sitemap: ${routes.length} routes → public/sitemap.xml, public/robots.txt`);
