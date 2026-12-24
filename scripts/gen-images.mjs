/**
 * Generates social preview images and app icons into public/:
 *   public/og/<page>.png          1200×630 Open Graph / X cards
 *   public/icon.svg, favicon.ico, favicon-16x16.png, favicon-32x32.png,
 *   apple-touch-icon.png, icon-192.png, icon-512.png, icon-maskable-512.png
 *
 * Run manually after changing tools or SEO copy (needs local Chrome):
 *   node scripts/gen-images.mjs
 * Outputs are committed, so CI/Amplify builds don't need a browser.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { chromium } from 'playwright-core';

const root = process.cwd();
const pub = (...p) => join(root, 'public', ...p);
const seo = JSON.parse(readFileSync(join(root, 'src', 'data', 'seo.json'), 'utf8'));
const { TOOLS, GROUPS } = await import('../src/lib/tools.ts');
const host = (process.env.NEXT_PUBLIC_SITE_URL || 'https://tools-8jae3n.amplify.app').replace(/^https?:\/\//, '').replace(/\/$/, '');

const ACCENT = {
  cyan: '#00f0ff', pink: '#ff2ec4', lime: '#39ff14', violet: '#b066ff',
  yellow: '#faff00', orange: '#ff8c28', blue: '#4d8cff',
};

const LOGO = (size, stroke = 2.5) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#00f0ff"/><stop offset=".5" stop-color="#b066ff"/><stop offset="1" stop-color="#ff2ec4"/>
  </linearGradient></defs>
  <rect x="1.5" y="1.5" width="29" height="29" rx="8" fill="none" stroke="url(#g)" stroke-width="${stroke}"/>
  <path d="M12 10l-5 6 5 6M20 10l5 6-5 6" fill="none" stroke="url(#g)" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function ogHtml({ title, catchphrase, path, accent, glyph }) {
  return `<!doctype html><html><head><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; background: #06060e; color: #ececf8; font-family: 'Segoe UI', system-ui, sans-serif; overflow: hidden; position: relative; }
  .grid { position: absolute; inset: 0; background-image: linear-gradient(#2a2a4688 1px, transparent 1px), linear-gradient(90deg, #2a2a4688 1px, transparent 1px); background-size: 48px 48px; mask-image: radial-gradient(ellipse at 30% 20%, black 20%, transparent 75%); }
  .glow1 { position: absolute; width: 700px; height: 700px; border-radius: 50%; background: ${accent}33; filter: blur(120px); top: -300px; right: -200px; }
  .glow2 { position: absolute; width: 600px; height: 600px; border-radius: 50%; background: #b066ff26; filter: blur(120px); bottom: -320px; left: -160px; }
  .wrap { position: relative; padding: 64px 72px; height: 100%; display: flex; flex-direction: column; }
  .brand { display: flex; align-items: center; gap: 16px; font-size: 34px; font-weight: 700; }
  .brand b { background: linear-gradient(90deg,#00f0ff,#b066ff,#ff2ec4); -webkit-background-clip: text; color: transparent; }
  .main { flex: 1; display: flex; align-items: center; gap: 48px; }
  .badge { flex: none; width: 190px; height: 190px; border-radius: 40px; border: 4px solid ${accent}; color: ${accent}; display: flex; align-items: center; justify-content: center; font: 700 ${glyph.length > 2 ? 64 : 84}px Consolas, monospace; box-shadow: 0 0 80px -10px ${accent}; background: #16162a; }
  h1 { font-size: ${title.length > 34 ? 66 : 76}px; line-height: 1.05; font-weight: 800; letter-spacing: -1.5px; }
  .tag { margin-top: 22px; font-size: 36px; font-weight: 600; color: ${accent}; }
  .foot { display: flex; justify-content: space-between; align-items: center; font-size: 26px; color: #9696b4; }
  .url { font-family: Consolas, monospace; color: #ececf8; background: #16162a; border: 2px solid #2a2a46; padding: 10px 20px; border-radius: 14px; }
  .url span { color: ${accent}; }
  </style></head><body><div class="grid"></div><div class="glow1"></div><div class="glow2"></div>
  <div class="wrap">
    <div class="brand">${LOGO(56)}<span>Decode<b>Tools</b></span></div>
    <div class="main">
      ${glyph ? `<div class="badge">${esc(glyph)}</div>` : ''}
      <div><h1>${esc(title)}</h1><div class="tag">${esc(catchphrase)}</div></div>
    </div>
    <div class="foot"><div class="url">${host}<span>${path === '/' ? '' : path}</span></div>
    <div>Free · No sign-up · Runs in your browser</div></div>
  </div></body></html>`;
}

function iconHtml(size, { maskable = false } = {}) {
  const pad = maskable ? size * 0.2 : size * 0.08;
  const inner = size - pad * 2;
  return `<!doctype html><html><body style="margin:0;width:${size}px;height:${size}px;background:${maskable ? '#06060e' : 'transparent'};display:flex;align-items:center;justify-content:center">
  <div style="width:${inner}px;height:${inner}px;border-radius:${inner * 0.24}px;background:#06060e;display:flex;align-items:center;justify-content:center">${LOGO(inner * 0.86, size <= 32 ? 3.2 : 2.5)}</div></body></html>`;
}

/** Minimal .ico writer with PNG-compressed entries (supported by all browsers). */
function buildIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = 6 + pngs.length * 16;
  const entries = pngs.map(({ size, data }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();

// Open Graph images
mkdirSync(pub('og'), { recursive: true });
const pages = [
  { key: 'home', title: 'Free Online Developer Tools', catchphrase: seo.home.catchphrase, path: '/', accent: ACCENT.cyan, glyph: '' },
  ...TOOLS.map((t) => ({
    key: t.id,
    title: seo[t.id].h1,
    catchphrase: seo[t.id].catchphrase,
    path: t.path,
    accent: ACCENT[t.accent],
    glyph: t.glyph,
  })),
  ...GROUPS.map((g) => ({
    key: g.id,
    title: seo[g.id].h1,
    catchphrase: seo[g.id].catchphrase,
    path: g.path,
    accent: ACCENT[g.accent],
    glyph: '',
  })),
];
await page.setViewportSize({ width: 1200, height: 630 });
for (const p of pages) {
  await page.setContent(ogHtml(p));
  await page.screenshot({ path: pub('og', `${p.key}.png`) });
  console.log(`og/${p.key}.png`);
}

// Icons
writeFileSync(pub('icon.svg'), LOGO(32).trim().replace('<svg ', '<svg style="background:#06060e;border-radius:7px" '));
const icon = async (size, opts) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(iconHtml(size, opts));
  return page.screenshot({ omitBackground: !opts?.maskable });
};
const png16 = await icon(16);
const png32 = await icon(32);
const png48 = await icon(48);
writeFileSync(pub('favicon-16x16.png'), png16);
writeFileSync(pub('favicon-32x32.png'), png32);
writeFileSync(pub('favicon.ico'), buildIco([{ size: 16, data: png16 }, { size: 32, data: png32 }, { size: 48, data: png48 }]));
writeFileSync(pub('apple-touch-icon.png'), await icon(180, { maskable: true }));
writeFileSync(pub('icon-192.png'), await icon(192));
writeFileSync(pub('icon-512.png'), await icon(512));
writeFileSync(pub('icon-maskable-512.png'), await icon(512, { maskable: true }));
console.log('icons: favicon.ico, favicon-16/32, apple-touch-icon, icon-192/512, maskable, icon.svg');

await browser.close();
