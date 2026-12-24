/**
 * QR code generation (via qrcode-generator) with our own SVG and PNG
 * rendering, and payload builders for Wi-Fi, email, phone, SMS and vCard.
 */
import qrcode from 'qrcode-generator';

import type { Result } from './result';
import { fail, ok } from './result';

export type Ecl = 'L' | 'M' | 'Q' | 'H';

export type QrMatrix = { size: number; version: number; modules: boolean[][] };

let utf8Ready = false;

export function makeQr(text: string, ecl: Ecl = 'M'): Result<QrMatrix> {
  if (!text) return fail('Enter some text or a link.');
  if (!utf8Ready) {
    // Encode text as UTF-8 so accents, emoji and non-Latin scripts work.
    // (Set directly: the ES-module build lacks stringToBytesFuncs.)
    qrcode.stringToBytes = (s: string) =>
      Array.from(new TextEncoder().encode(s));
    utf8Ready = true;
  }
  try {
    const qr = qrcode(0, ecl);
    qr.addData(text, 'Byte');
    qr.make();
    const size = qr.getModuleCount();
    const modules = Array.from({ length: size }, (_row, r) =>
      Array.from({ length: size }, (_col, c) => qr.isDark(r, c))
    );
    return ok({ size, version: (size - 17) / 4, modules });
  } catch {
    const bytes = new TextEncoder().encode(text).length;
    return fail(
      `Too much data for one QR code (${bytes.toLocaleString(
        'en'
      )} bytes). The maximum is about 2,900 bytes at level L — shorten the text or lower error correction.`
    );
  }
}

export type RenderOptions = {
  fg: string;
  bg: string;
  /** Quiet zone in modules (4 is the standard). */
  margin: number;
  transparent?: boolean;
};

/** Compact SVG: one path, horizontal runs merged. */
export function toSvg(m: QrMatrix, o: RenderOptions, sizePx?: number): string {
  const dim = m.size + o.margin * 2;
  let d = '';
  m.modules.forEach((row, y) => {
    let x = 0;
    while (x < m.size) {
      if (row[x]) {
        const start = x;
        while (x < m.size && row[x]) x += 1;
        d += `M${start + o.margin} ${y + o.margin}h${x - start}v1h-${
          x - start
        }z`;
      } else {
        x += 1;
      }
    }
  });
  const size = sizePx ? ` width="${sizePx}" height="${sizePx}"` : '';
  const bg = o.transparent
    ? ''
    : `<rect width="${dim}" height="${dim}" fill="${o.bg}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}"${size} shape-rendering="crispEdges">${bg}<path fill="${o.fg}" d="${d}"/></svg>`;
}

/** Draws the code on a canvas; returns a PNG blob. */
export function toPngBlob(
  m: QrMatrix,
  o: RenderOptions,
  sizePx: number
): Promise<Blob> {
  const dim = m.size + o.margin * 2;
  // Exactly sizePx × sizePx; module edges are rounded to whole pixels so
  // every module stays crisp even when sizePx isn't a multiple of dim.
  const unit = sizePx / dim;
  const edge = (i: number) => Math.round(i * unit);
  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d')!;
  if (!o.transparent) {
    ctx.fillStyle = o.bg;
    ctx.fillRect(0, 0, sizePx, sizePx);
  }
  ctx.fillStyle = o.fg;
  m.modules.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (!dark) return;
      const x0 = edge(x + o.margin);
      const y0 = edge(y + o.margin);
      ctx.fillRect(
        x0,
        y0,
        edge(x + o.margin + 1) - x0,
        edge(y + o.margin + 1) - y0
      );
    })
  );
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('PNG export failed'))),
      'image/png'
    );
  });
}

// ---------------------------------------------------------------------------
// Payload builders
// ---------------------------------------------------------------------------

/** Escapes \ ; , : " as required by the Wi-Fi QR format. */
const wifiEscape = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');

export function wifiPayload(o: {
  ssid: string;
  password: string;
  security: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
}) {
  const parts = [`T:${o.security}`, `S:${wifiEscape(o.ssid)}`];
  if (o.security !== 'nopass') parts.push(`P:${wifiEscape(o.password)}`);
  if (o.hidden) parts.push('H:true');
  return `WIFI:${parts.join(';')};;`;
}

export function emailPayload(o: { to: string; subject: string; body: string }) {
  const q = [
    o.subject && `subject=${encodeURIComponent(o.subject)}`,
    o.body && `body=${encodeURIComponent(o.body)}`,
  ]
    .filter(Boolean)
    .join('&');
  return `mailto:${o.to}${q ? `?${q}` : ''}`;
}

export const phonePayload = (phone: string) =>
  `tel:${phone.replace(/[^\d+]/g, '')}`;

export const smsPayload = (o: { phone: string; message: string }) =>
  `SMSTO:${o.phone.replace(/[^\d+]/g, '')}:${o.message}`;

const vEscape = (s: string) =>
  s.replace(/([\\,;])/g, '\\$1').replace(/\n/g, '\\n');

export function vcardPayload(o: {
  first: string;
  last: string;
  org: string;
  title: string;
  phone: string;
  email: string;
  url: string;
}) {
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${vEscape(o.last)};${vEscape(o.first)};;;`,
    `FN:${vEscape([o.first, o.last].filter(Boolean).join(' '))}`,
    o.org && `ORG:${vEscape(o.org)}`,
    o.title && `TITLE:${vEscape(o.title)}`,
    o.phone && `TEL;TYPE=CELL:${o.phone}`,
    o.email && `EMAIL:${o.email}`,
    o.url && `URL:${o.url}`,
    'END:VCARD',
  ]
    .filter(Boolean)
    .join('\n');
}
