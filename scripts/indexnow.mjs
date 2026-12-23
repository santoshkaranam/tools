/**
 * Notifies IndexNow (Bing, Yandex, Seznam, Naver, Yep…) that pages changed,
 * so they are re-crawled within minutes instead of days. Run after a deploy:
 *   yarn indexnow
 * The key file public/<key>.txt is served by the site to prove ownership.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://tools-8jae3n.amplify.app').replace(/\/$/, '');
const root = process.cwd();
const keyFile = readdirSync(join(root, 'public')).find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) throw new Error('No IndexNow key file (public/<32 hex>.txt) found.');
const key = keyFile.replace('.txt', '');

const sitemap = readFileSync(join(root, 'public', 'sitemap.xml'), 'utf8');
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => !u.endsWith('.png'));

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(SITE_URL).host, key, keyLocation: `${SITE_URL}/${keyFile}`, urlList }),
});
console.log(`IndexNow: ${res.status} ${res.statusText} for ${urlList.length} URLs`);
if (res.status >= 400) console.log(await res.text());
