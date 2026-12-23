export type Accent =
  | 'cyan'
  | 'pink'
  | 'lime'
  | 'violet'
  | 'yellow'
  | 'orange'
  | 'blue';

export type ToolId =
  | 'url'
  | 'base64'
  | 'jwt'
  | 'json'
  | 'epoch'
  | 'deg2m'
  | 'count'
  | 'color'
  | 'uuid'
  | 'images';

export type Tool = {
  id: ToolId;
  /** Short route, e.g. /jwt */
  path: `/${string}`;
  /** Old long route kept as a redirect so existing links keep working. */
  legacyPath?: `/${string}`;
  name: string;
  /** Compact label for navigation. */
  short: string;
  tagline: string;
  description: string;
  accent: Accent;
  /** Short label shown in the icon badge. */
  glyph: string;
  /** GIF recording in demos/ (served from /demos/). */
  demo: string;
};

export const TOOLS: Tool[] = [
  {
    id: 'url',
    path: '/url',
    legacyPath: '/urldecode',
    name: 'URL Encode / Decode',
    short: 'URL',
    tagline: 'Percent-encoding with query-string breakdown',
    description:
      'Decode messy percent-encoded links and see every query parameter, or encode text safely for URLs.',
    accent: 'cyan',
    glyph: '%',
    demo: '02-url.gif',
  },
  {
    id: 'base64',
    path: '/base64',
    legacyPath: '/base64decode',
    name: 'Base64 Encode / Decode',
    short: 'Base64',
    tagline: 'Unicode-safe, URL-safe variant supported',
    description:
      'Convert text to and from Base64 with full UTF-8 support, URL-safe mode and binary detection.',
    accent: 'violet',
    glyph: '64',
    demo: '03-base64.gif',
  },
  {
    id: 'jwt',
    path: '/jwt',
    legacyPath: '/jwtdecode',
    name: 'JWT Decoder',
    short: 'JWT',
    tagline: 'Header, payload & expiry at a glance',
    description:
      'Inspect JSON Web Tokens: colour-coded parts, decoded header and payload, and human-readable expiry.',
    accent: 'pink',
    glyph: 'JWT',
    demo: '04-jwt.gif',
  },
  {
    id: 'json',
    path: '/json',
    legacyPath: '/json-format',
    name: 'JSON Formatter',
    short: 'JSON',
    tagline: 'Validate, beautify, minify, sort keys',
    description:
      'Pretty-print or minify JSON with exact error locations, configurable indentation and key sorting.',
    accent: 'lime',
    glyph: '{ }',
    demo: '05-json.gif',
  },
  {
    id: 'epoch',
    path: '/epoch',
    legacyPath: '/epocdecode',
    name: 'Epoch Converter',
    short: 'Epoch',
    tagline: 'Unix timestamps ⇄ dates, units auto-detected',
    description:
      'Turn Unix timestamps (s, ms, µs, ns) into dates and dates into timestamps — in UTC and your local time.',
    accent: 'yellow',
    glyph: '⏱',
    demo: '06-epoch.gif',
  },
  {
    id: 'deg2m',
    path: '/deg2m',
    legacyPath: '/deg2mtrs',
    name: 'Degrees ⇄ Meters',
    short: 'Deg ⇄ m',
    tagline: 'Latitude-aware geo distance',
    description:
      'Convert coordinate degrees to ground distance and back, with correct longitude scaling for any latitude.',
    accent: 'orange',
    glyph: '°m',
    demo: '07-deg2m.gif',
  },
  {
    id: 'count',
    path: '/count',
    name: 'Character & Word Counter',
    short: 'Count',
    tagline: 'Characters, words, sentences, reading time',
    description:
      'Count characters (with and without spaces), words, sentences and lines, and check text against common length limits.',
    accent: 'blue',
    glyph: 'Aa',
    demo: '11-count.gif',
  },
  {
    id: 'color',
    path: '/color',
    name: 'Color Picker & Palettes',
    short: 'Color',
    tagline: 'HEX, RGB, HSL — double-click to copy',
    description:
      'Pick any color, browse Tailwind, CSS and spectrum palettes, generate shades and harmonies, and check contrast.',
    accent: 'pink',
    glyph: '#',
    demo: '12-color.gif',
  },
  {
    id: 'uuid',
    path: '/uuid',
    name: 'UUID / GUID Generator',
    short: 'UUID',
    tagline: 'v4, v7, v1, v5 — bulk, any format',
    description:
      'Generate random or time-ordered UUIDs/GUIDs in bulk, format them for your code, and inspect any UUID’s version and timestamp.',
    accent: 'violet',
    glyph: 'ID',
    demo: '13-uuid.gif',
  },
  {
    id: 'images',
    path: '/images',
    name: 'Bulk Image Downloader',
    short: 'Images',
    tagline: 'From a URL list or CSV, in batches',
    description:
      'Download many images at once from a list of links or a CSV file — in configurable batches, as files or ZIP.',
    accent: 'lime',
    glyph: 'IMG',
    demo: '14-images.gif',
  },
];

export const getTool = (id: ToolId): Tool => {
  const tool = TOOLS.find((t) => t.id === id);
  if (!tool) throw new Error(`Unknown tool ${id}`);
  return tool;
};

/**
 * Full class names per accent. Written out literally so Tailwind's scanner
 * finds them (dynamic `text-neon-${x}` strings would be purged).
 */
export const ACCENT: Record<
  Accent,
  { text: string; bg: string; border: string; glow: string; ring: string }
> = {
  cyan: {
    text: 'text-neon-cyan',
    bg: 'bg-neon-cyan',
    border: 'border-neon-cyan',
    glow: 'shadow-glow-cyan',
    ring: 'hover:border-neon-cyan/70',
  },
  pink: {
    text: 'text-neon-pink',
    bg: 'bg-neon-pink',
    border: 'border-neon-pink',
    glow: 'shadow-glow-pink',
    ring: 'hover:border-neon-pink/70',
  },
  lime: {
    text: 'text-neon-lime',
    bg: 'bg-neon-lime',
    border: 'border-neon-lime',
    glow: 'shadow-glow-lime',
    ring: 'hover:border-neon-lime/70',
  },
  violet: {
    text: 'text-neon-violet',
    bg: 'bg-neon-violet',
    border: 'border-neon-violet',
    glow: 'shadow-glow-violet',
    ring: 'hover:border-neon-violet/70',
  },
  yellow: {
    text: 'text-neon-yellow',
    bg: 'bg-neon-yellow',
    border: 'border-neon-yellow',
    glow: 'shadow-glow-yellow',
    ring: 'hover:border-neon-yellow/70',
  },
  blue: {
    text: 'text-neon-blue',
    bg: 'bg-neon-blue',
    border: 'border-neon-blue',
    glow: 'shadow-glow-blue',
    ring: 'hover:border-neon-blue/70',
  },
  orange: {
    text: 'text-neon-orange',
    bg: 'bg-neon-orange',
    border: 'border-neon-orange',
    glow: 'shadow-glow-orange',
    ring: 'hover:border-neon-orange/70',
  },
};
