import { CSS_NAMED, TAILWIND } from './colorData';
import type { Result } from './result';
import { fail, ok } from './result';

/** sRGB, channels 0–255. */
export type RGB = { r: number; g: number; b: number };
export type HSL = { h: number; s: number; l: number };

export type Swatch = { name: string; hex: string };

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const round = (v: number, d = 0) => {
  const f = 10 ** d;
  return Math.round(v * f) / f;
};

// ---------------------------------------------------------------------------
// Conversions
// ---------------------------------------------------------------------------

export function toHex({ r, g, b }: RGB): string {
  return `#${[r, g, b]
    .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0'))
    .join('')}`;
}

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '');
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l: l * 100 };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: (h * 60 + 360) % 360, s: s * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  const k = (n: number) => (n + ((h % 360) + 360) / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) =>
    ln - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return { r: f(0) * 255, g: f(8) * 255, b: f(4) * 255 };
}

export function rgbToHsv({ r, g, b }: RGB) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const { h } = rgbToHsl({ r, g, b });
  return { h, s: max === 0 ? 0 : ((max - min) / max) * 100, v: max * 100 };
}

const toLinear = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

/** OKLab (Björn Ottosson) — perceptually uniform, used for distances. */
export function rgbToOklab({ r, g, b }: RGB) {
  const lr = toLinear(r);
  const lg = toLinear(g);
  const lb = toLinear(b);
  const l = Math.cbrt(
    0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb
  );
  const m = Math.cbrt(
    0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb
  );
  const s = Math.cbrt(
    0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb
  );
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

export function rgbToOklch(rgb: RGB) {
  const { L, a, b } = rgbToOklab(rgb);
  const C = Math.sqrt(a * a + b * b);
  const h = C < 1e-4 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  return { L, C, h };
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export type ColorFormat = 'hex' | 'rgb' | 'hsl';

export const formatRgb = ({ r, g, b }: RGB) =>
  `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;

export const formatHsl = (rgb: RGB) => {
  const { h, s, l } = rgbToHsl(rgb);
  return `hsl(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(l)}%)`;
};

export const formatHsv = (rgb: RGB) => {
  const { h, s, v } = rgbToHsv(rgb);
  return `hsv(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(v)}%)`;
};

export const formatOklch = (rgb: RGB) => {
  const { L, C, h } = rgbToOklch(rgb);
  return `oklch(${round(L * 100, 1)}% ${round(C, 3)} ${round(h, 1)})`;
};

export function formatColor(rgb: RGB, format: ColorFormat): string {
  if (format === 'rgb') return formatRgb(rgb);
  if (format === 'hsl') return formatHsl(rgb);
  return toHex(rgb);
}

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

const NUM = String.raw`[-+]?\d*\.?\d+`;

/**
 * Accepts #rgb, #rgba, #rrggbb, #rrggbbaa (alpha ignored), rgb()/rgba(),
 * hsl()/hsla() with comma or space syntax, bare "r, g, b" and CSS names.
 */
export function parseColor(input: string): Result<RGB> {
  const text = input.trim().toLowerCase();
  if (!text) return fail('Enter a color.');

  const named = CSS_NAMED[text.replace(/\s+/g, '')];
  if (named) return ok(hexToRgb(named));

  const hex = text.match(/^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hex) {
    let h = hex[1]!;
    if (h.length <= 4)
      h = h
        .split('')
        .map((c) => c + c)
        .join('');
    return ok(hexToRgb(h.slice(0, 6)));
  }

  const fn = text.match(/^(rgba?|hsla?)?\s*\(?\s*([^)]*?)\s*\)?$/);
  if (fn) {
    const kind = fn[1]?.startsWith('hsl') ? 'hsl' : 'rgb';
    const parts = fn[2]!
      .split(/[\s,/]+/)
      .filter(Boolean)
      .slice(0, 3);
    const valid = new RegExp(`^${NUM}(%|deg)?$`);
    if (parts.length === 3 && parts.every((p) => valid.test(p))) {
      const [a, b, c] = parts.map((p) => parseFloat(p)) as [
        number,
        number,
        number
      ];
      if (kind === 'hsl') return ok(hslToRgb({ h: a, s: b, l: c }));
      const pct = parts.map((p) => p.endsWith('%'));
      const ch = (v: number, i: number) =>
        clamp(pct[i] ? (v / 100) * 255 : v, 0, 255);
      return ok({ r: ch(a, 0), g: ch(b, 1), b: ch(c, 2) });
    }
  }
  return fail(
    'Not a color I recognise. Try #ff2ec4, rgb(255, 46, 196), hsl(316, 100%, 59%) or "hotpink".'
  );
}

// ---------------------------------------------------------------------------
// Contrast (WCAG 2.x)
// ---------------------------------------------------------------------------

export function luminance(rgb: RGB): number {
  return (
    0.2126 * toLinear(rgb.r) +
    0.7152 * toLinear(rgb.g) +
    0.0722 * toLinear(rgb.b)
  );
}

export function contrastRatio(a: RGB, b: RGB): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function wcagRating(ratio: number): 'AAA' | 'AA' | 'AA Large' | 'Fail' {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA Large';
  return 'Fail';
}

/** Black or white, whichever is more readable on this background. */
export const readableOn = (bg: RGB): string =>
  contrastRatio(bg, { r: 0, g: 0, b: 0 }) >=
  contrastRatio(bg, { r: 255, g: 255, b: 255 })
    ? '#000000'
    : '#ffffff';

// ---------------------------------------------------------------------------
// Generated palettes
// ---------------------------------------------------------------------------

const mix = (a: RGB, b: RGB, t: number): RGB => ({
  r: a.r + (b.r - a.r) * t,
  g: a.g + (b.g - a.g) * t,
  b: a.b + (b.b - a.b) * t,
});

export const SHADE_STEPS = [
  '50',
  '100',
  '200',
  '300',
  '400',
  '500',
  '600',
  '700',
  '800',
  '900',
  '950',
];

/** Tailwind-style 50–950 scale with the chosen color as 500. */
export function shades(rgb: RGB): Swatch[] {
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 0, g: 0, b: 0 };
  const tints = [0.95, 0.88, 0.74, 0.56, 0.3];
  const darks = [0.16, 0.32, 0.47, 0.6, 0.74];
  return [
    ...tints.map((t) => mix(rgb, white, t)),
    rgb,
    ...darks.map((t) => mix(rgb, black, t)),
  ].map((c, i) => ({ name: SHADE_STEPS[i]!, hex: toHex(c) }));
}

export type Harmony =
  | 'complementary'
  | 'analogous'
  | 'triadic'
  | 'split'
  | 'tetradic'
  | 'monochromatic';

export const HARMONIES: { id: Harmony; label: string }[] = [
  { id: 'complementary', label: 'Complementary' },
  { id: 'analogous', label: 'Analogous' },
  { id: 'triadic', label: 'Triadic' },
  { id: 'split', label: 'Split-complementary' },
  { id: 'tetradic', label: 'Tetradic' },
  { id: 'monochromatic', label: 'Monochromatic' },
];

export function harmony(rgb: RGB, kind: Harmony): Swatch[] {
  const hsl = rgbToHsl(rgb);
  const rotate = (deg: number) =>
    toHex(hslToRgb({ ...hsl, h: (hsl.h + deg + 360) % 360 }));
  const offsets: Record<Exclude<Harmony, 'monochromatic'>, number[]> = {
    complementary: [0, 180],
    analogous: [-30, 0, 30],
    triadic: [0, 120, 240],
    split: [0, 150, 210],
    tetradic: [0, 90, 180, 270],
  };
  if (kind === 'monochromatic') {
    return [15, 30, 45, 60, 75, 90].map((l) => ({
      name: `L ${l}%`,
      hex: toHex(hslToRgb({ ...hsl, l })),
    }));
  }
  return offsets[kind].map((d) => ({
    name: d === 0 ? 'base' : `${d > 0 ? '+' : ''}${d}°`,
    hex: rotate(d),
  }));
}

/** CSS custom properties for a palette, e.g. --color-500: #ff2ec4; */
export function toCssVars(swatches: Swatch[], prefix = 'color'): string {
  return `:root {\n${swatches
    .map(
      (s) =>
        `  --${prefix}-${s.name
          .replace(/[^a-z0-9-]+/gi, '-')
          .replace(/^-|-$/g, '')}: ${s.hex};`
    )
    .join('\n')}\n}`;
}

// ---------------------------------------------------------------------------
// Browsable palettes
// ---------------------------------------------------------------------------

export type PaletteGroup = { title?: string; swatches: Swatch[] };
export type Palette = {
  id: string;
  label: string;
  groups: PaletteGroup[];
  compact?: boolean;
};

const hueOf = (hex: string) => rgbToHsl(hexToRgb(hex));

function spectrum(): PaletteGroup[] {
  const hues = Array.from({ length: 24 }, (_, i) => i * 15);
  const lights = [92, 84, 75, 66, 57, 48, 39, 30, 21, 12];
  const rows: PaletteGroup[] = lights.map((l) => ({
    swatches: hues.map((h) => ({
      name: `hsl(${h}, 90%, ${l}%)`,
      hex: toHex(hslToRgb({ h, s: 90, l })),
    })),
  }));
  rows.push({
    swatches: Array.from({ length: 24 }, (_, i) => {
      const v = Math.round((i / 23) * 255);
      return {
        name: `gray ${Math.round((i / 23) * 100)}%`,
        hex: toHex({ r: v, g: v, b: v }),
      };
    }),
  });
  return rows;
}

function webSafe(): PaletteGroup[] {
  const steps = [0, 0x33, 0x66, 0x99, 0xcc, 0xff];
  return steps.map((r) => ({
    swatches: steps.flatMap((g) =>
      steps.map((b) => {
        const hex = toHex({ r, g, b });
        return { name: hex, hex };
      })
    ),
  }));
}

const FLAT_UI: Swatch[] = [
  ['turquoise', '#1abc9c'],
  ['green sea', '#16a085'],
  ['emerald', '#2ecc71'],
  ['nephritis', '#27ae60'],
  ['peter river', '#3498db'],
  ['belize hole', '#2980b9'],
  ['amethyst', '#9b59b6'],
  ['wisteria', '#8e44ad'],
  ['wet asphalt', '#34495e'],
  ['midnight blue', '#2c3e50'],
  ['sun flower', '#f1c40f'],
  ['orange', '#f39c12'],
  ['carrot', '#e67e22'],
  ['pumpkin', '#d35400'],
  ['alizarin', '#e74c3c'],
  ['pomegranate', '#c0392b'],
  ['clouds', '#ecf0f1'],
  ['silver', '#bdc3c7'],
  ['concrete', '#95a5a6'],
  ['asbestos', '#7f8c8d'],
].map(([name, hex]) => ({ name: name!, hex: hex! }));

const NEON: Swatch[] = [
  ['electric cyan', '#00f0ff'],
  ['hot pink', '#ff2ec4'],
  ['laser lime', '#39ff14'],
  ['ultraviolet', '#b066ff'],
  ['volt yellow', '#faff00'],
  ['blaze orange', '#ff8c28'],
  ['plasma blue', '#4d8cff'],
  ['neon red', '#ff3131'],
  ['aqua glow', '#00ffc6'],
  ['magenta', '#ff00ff'],
  ['acid green', '#b0ff1f'],
  ['synth purple', '#7a00ff'],
  ['infra rose', '#ff1f7a'],
  ['ice blue', '#7df9ff'],
  ['night', '#06060e'],
  ['grid', '#2a2a46'],
].map(([name, hex]) => ({ name: name!, hex: hex! }));

const cssByHue = (): Swatch[] =>
  Object.entries(CSS_NAMED)
    .map(([name, hex]) => ({ name, hex }))
    .sort((a, b) => {
      const ha = hueOf(a.hex);
      const hb = hueOf(b.hex);
      const grayA = ha.s < 8;
      const grayB = hb.s < 8;
      if (grayA !== grayB) return grayA ? 1 : -1;
      if (grayA) return hb.l - ha.l;
      return ha.h - hb.h || hb.l - ha.l;
    });

export const PALETTES: Palette[] = [
  { id: 'spectrum', label: 'Spectrum', groups: spectrum(), compact: true },
  {
    id: 'tailwind',
    label: 'Tailwind',
    groups: Object.entries(TAILWIND).map(([title, shadesMap]) => ({
      title,
      swatches: Object.entries(shadesMap).map(([step, hex]) => ({
        name: `${title}-${step}`,
        hex,
      })),
    })),
  },
  { id: 'css', label: 'CSS named', groups: [{ swatches: cssByHue() }] },
  { id: 'flat', label: 'Flat UI', groups: [{ swatches: FLAT_UI }] },
  { id: 'neon', label: 'Neon', groups: [{ swatches: NEON }] },
  { id: 'websafe', label: 'Web-safe', groups: webSafe(), compact: true },
];

// ---------------------------------------------------------------------------
// Nearest names
// ---------------------------------------------------------------------------

function nearest(
  rgb: RGB,
  candidates: Swatch[]
): Swatch & { distance: number } {
  const a = rgbToOklab(rgb);
  let best = { ...candidates[0]!, distance: Infinity };
  candidates.forEach((c) => {
    const b = rgbToOklab(hexToRgb(c.hex));
    const d = Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
    if (d < best.distance) best = { ...c, distance: d };
  });
  return best;
}

const TAILWIND_FLAT: Swatch[] = Object.entries(TAILWIND).flatMap(([n, s]) =>
  Object.entries(s).map(([step, hex]) => ({ name: `${n}-${step}`, hex }))
);
const CSS_FLAT: Swatch[] = Object.entries(CSS_NAMED).map(([name, hex]) => ({
  name,
  hex,
}));

export const nearestTailwind = (rgb: RGB) => nearest(rgb, TAILWIND_FLAT);
export const nearestCssName = (rgb: RGB) => nearest(rgb, CSS_FLAT);

export function randomColor(): RGB {
  // Pleasant random: random hue, medium-high saturation and lightness.
  return hslToRgb({
    h: Math.random() * 360,
    s: 65 + Math.random() * 35,
    l: 40 + Math.random() * 25,
  });
}
