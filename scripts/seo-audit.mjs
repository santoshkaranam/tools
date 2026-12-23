/**
 * SEO audit of the static export (run after `yarn build`):
 *   yarn seo-audit
 *
 * For every page: title/description length, single h1, canonical, robots,
 * Open Graph image, valid JSON-LD; where each target keyword from
 * src/data/seo.json appears (title / h1 / description / body); and the
 * phrases the page actually uses most (automatic keyword extraction), with
 * strong phrases that are not yet targeted listed as suggestions.
 * Exits with code 1 if any page has errors.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const seo = JSON.parse(readFileSync(join(root, 'src', 'data', 'seo.json'), 'utf8'));
const pages = Object.entries(seo).map(([key, s]) => ({
  key,
  path: s.path ?? `/${key}`,
  ...s,
}));

const STOP = new Set(
  `a about above after again all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its itself just me more most my no nor not now of off on once only or other our out over own same she should so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who whom why will with you your yours can't don't it's isn't you're e.g etc per via`.split(
    /\s+/
  )
);

const decode = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');

const pick = (html, re) => decode(html.match(re)?.[1] ?? '').trim();

function visibleText(html) {
  return decode(
    html
      .replace(/<head[\s\S]*?<\/head>/i, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<(textarea|svg)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

/** Most frequent 2- and 3-word phrases without stop-word edges. */
function topPhrases(text, n = 8) {
  const words = text.toLowerCase().match(/[a-z0-9][a-z0-9+#.-]*[a-z0-9+#]|[a-z0-9]/g) ?? [];
  const counts = new Map();
  for (const size of [2, 3]) {
    for (let i = 0; i + size <= words.length; i += 1) {
      const gram = words.slice(i, i + size);
      if (STOP.has(gram[0]) || STOP.has(gram[size - 1]) || gram.some((w) => /^\d+$/.test(w))) continue;
      const k = gram.join(' ');
      counts.set(k, (counts.get(k) ?? 0) + size - 1); // favour longer phrases slightly
    }
  }
  return [...counts.entries()]
    .filter(([, c]) => c >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}

const has = (hay, kw) => hay.toLowerCase().includes(kw.toLowerCase());
let errors = 0;
const results = [];

for (const p of pages) {
  const file = p.path === '/' ? join(root, 'out', 'index.html') : join(root, 'out', p.path, 'index.html');
  if (!existsSync(file)) {
    console.log(`✖ ${p.path}: not built (${file})`);
    errors += 1;
    continue;
  }
  const html = readFileSync(file, 'utf8');
  const title = pick(html, /<title[^>]*>([^<]*)<\/title>/i);
  const desc = pick(html, /<meta name="description" content="([^"]*)"/i);
  const canonical = pick(html, /<link rel="canonical" href="([^"]*)"/i);
  const robots = pick(html, /<meta name="robots" content="([^"]*)"/i);
  const ogImage = pick(html, /<meta property="og:image" content="([^"]*)"/i);
  const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => visibleText(m[1]));
  const body = visibleText(html);
  const words = body.split(/\s+/).length;
  const issues = [];
  const warn = [];

  if (!title) issues.push('missing <title>');
  else if (title.length > 65) issues.push(`title ${title.length} chars (>65)`);
  else if (title.length < 25) warn.push(`title short (${title.length})`);
  if (!desc) issues.push('missing description');
  else if (desc.length > 170) issues.push(`description ${desc.length} chars (>170)`);
  else if (desc.length < 90) warn.push(`description short (${desc.length})`);
  if (h1s.length !== 1) issues.push(`${h1s.length} <h1> elements`);
  if (!canonical) issues.push('missing canonical');
  if (!/index/.test(robots)) issues.push(`robots="${robots}"`);
  if (!ogImage) issues.push('missing og:image');
  else if (!existsSync(join(root, 'public', new URL(ogImage).pathname))) issues.push(`og:image file missing ${ogImage}`);
  const imgsNoAlt = [...html.matchAll(/<img(?![^>]*\balt=)[^>]*>/gi)].length;
  if (imgsNoAlt) issues.push(`${imgsNoAlt} <img> without alt`);

  const ldTypes = [];
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1]);
      (data['@graph'] ?? [data]).forEach((n) => ldTypes.push(n['@type']));
    } catch {
      issues.push('invalid JSON-LD');
    }
  }
  if (!ldTypes.length && p.key !== 'privacy' && p.key !== 'terms') warn.push('no JSON-LD');

  const kw = (p.keywords ?? []).map((k) => ({
    k,
    title: has(title, k),
    h1: h1s.some((h) => has(h, k)),
    desc: has(desc, k),
    body: has(body, k),
  }));
  const primary = kw[0];
  if (primary && !primary.title) issues.push(`primary keyword "${primary.k}" not in title`);
  if (primary && !primary.body) issues.push(`primary keyword "${primary.k}" not in body`);
  const missingInBody = kw.filter((x) => !x.body).map((x) => x.k);
  if (missingInBody.length) warn.push(`keywords not in body: ${missingInBody.join(', ')}`);

  const phrases = topPhrases(body);
  const suggestions = phrases
    .map(([ph]) => ph)
    .filter((ph) => !(p.keywords ?? []).some((k) => has(k, ph) || has(ph, k)))
    .slice(0, 4);

  errors += issues.length;
  results.push({ p, title, desc, h1s, words, ldTypes, kw, issues, warn, phrases, suggestions });
}

for (const r of results) {
  const mark = r.issues.length ? '✖' : r.warn.length ? '▲' : '✔';
  console.log(`\n${mark} ${r.p.path}  (${r.words} words)`);
  console.log(`  title (${r.title.length}): ${r.title}`);
  console.log(`  desc  (${r.desc.length}): ${r.desc}`);
  console.log(`  h1: ${r.h1s.join(' | ')}`);
  console.log(`  JSON-LD: ${r.ldTypes.join(', ') || '—'}`);
  if (r.kw.length) {
    const covered = r.kw.filter((x) => x.body).length;
    console.log(`  keywords (${covered}/${r.kw.length} in body; T=title H=h1 D=desc B=body):`);
    console.log(
      `    ${r.kw
        .map((x) => `${x.k} [${x.title ? 'T' : '-'}${x.h1 ? 'H' : '-'}${x.desc ? 'D' : '-'}${x.body ? 'B' : '-'}]`)
        .join('  ')}`
    );
  }
  console.log(`  top phrases: ${r.phrases.map(([ph, c]) => `${ph}(${c})`).join(', ')}`);
  if (r.suggestions.length) console.log(`  untargeted strong phrases: ${r.suggestions.join(', ')}`);
  r.issues.forEach((i) => console.log(`  ERROR ${i}`));
  r.warn.forEach((w) => console.log(`  warn  ${w}`));
}

console.log(`\n${results.length} pages audited, ${errors} error(s).`);
process.exit(errors ? 1 : 0);
