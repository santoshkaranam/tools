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
  | 'escape'
  | 'json'
  | 'yaml'
  | 'toml'
  | 'uuid'
  | 'regex'
  | 'cron'
  | 'qr'
  | 'color'
  | 'epoch'
  | 'base'
  | 'roman'
  | 'deg2m'
  | 'count'
  | 'case'
  | 'html'
  | 'images'
  | 'device'
  | 'geojson';

export type GroupId =
  | 'encoders'
  | 'formatters'
  | 'generators'
  | 'converters'
  | 'text'
  | 'gis'
  | 'utilities';

export type Group = {
  id: GroupId;
  /** Hub page listing the group's tools. */
  path: `/${string}`;
  name: string;
  short: string;
  description: string;
  accent: Accent;
};

export const GROUPS: Group[] = [
  {
    id: 'encoders',
    path: '/encoders',
    name: 'Encoders & Decoders',
    short: 'Encode',
    description: 'Encode and decode URLs, Base64, JWTs and escaped strings.',
    accent: 'cyan',
  },
  {
    id: 'formatters',
    path: '/formatters',
    name: 'Formatters & Validators',
    short: 'Format',
    description: 'Format, validate and convert JSON, YAML and TOML.',
    accent: 'lime',
  },
  {
    id: 'generators',
    path: '/generators',
    name: 'Generators',
    short: 'Generate',
    description:
      'Generate UUIDs, regular expressions, cron schedules, QR codes and color palettes.',
    accent: 'violet',
  },
  {
    id: 'converters',
    path: '/converters',
    name: 'Converters',
    short: 'Convert',
    description:
      'Convert timestamps, number bases, Roman numerals and coordinates.',
    accent: 'yellow',
  },
  {
    id: 'gis',
    path: '/gis',
    name: 'GIS & Maps',
    short: 'GIS',
    description:
      'Edit GeoJSON on an OpenStreetMap map, import GeoParquet and convert degrees to meters.',
    accent: 'lime',
  },
  {
    id: 'text',
    path: '/text',
    name: 'Text Tools',
    short: 'Text',
    description:
      'Count words and characters, change letter case and turn formatted text into HTML.',
    accent: 'blue',
  },
  {
    id: 'utilities',
    path: '/utilities',
    name: 'Utilities',
    short: 'Utilities',
    description: 'Download images in bulk and inspect your device and browser.',
    accent: 'orange',
  },
];

export type Tool = {
  id: ToolId;
  /** Short route, e.g. /jwt */
  path: `/${string}`;
  group: GroupId;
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

/** Ordered by group, then by popularity within the group. */
export const TOOLS: Tool[] = [
  // Encoders & Decoders
  {
    id: 'url',
    path: '/url',
    group: 'encoders',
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
    group: 'encoders',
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
    group: 'encoders',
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
    id: 'escape',
    path: '/escape',
    group: 'encoders',
    name: 'Escape / Unescape',
    short: 'Escape',
    tagline: 'Quotes & backslashes for JSON, JS, C#, SQL…',
    description:
      'Escape or unescape quotes, backslashes and newlines for JSON, JavaScript, C#, Java, Python, SQL, CSV, shell, HTML and regex.',
    accent: 'orange',
    glyph: '\\"',
    demo: '18-escape.gif',
  },
  // Formatters & Validators
  {
    id: 'json',
    path: '/json',
    group: 'formatters',
    legacyPath: '/json-format',
    name: 'JSON Formatter',
    short: 'JSON',
    tagline: 'Validate, beautify, minify — to YAML & TOML',
    description:
      'Pretty-print, minify and validate JSON with exact error locations, and convert it to YAML or TOML.',
    accent: 'lime',
    glyph: '{ }',
    demo: '05-json.gif',
  },
  {
    id: 'yaml',
    path: '/yaml',
    group: 'formatters',
    name: 'YAML Validator & Converter',
    short: 'YAML',
    tagline: 'Validate YAML, convert to JSON or TOML',
    description:
      'Validate YAML with exact error lines and convert YAML ⇄ JSON ⇄ TOML in both directions.',
    accent: 'cyan',
    glyph: 'YML',
    demo: '15-yaml.gif',
  },
  {
    id: 'toml',
    path: '/toml',
    group: 'formatters',
    name: 'TOML Validator & Converter',
    short: 'TOML',
    tagline: 'Validate TOML, convert to JSON or YAML',
    description:
      'Validate TOML 1.0 files such as Cargo.toml or pyproject.toml and convert TOML ⇄ JSON ⇄ YAML.',
    accent: 'orange',
    glyph: 'TML',
    demo: '16-toml.gif',
  },
  // Generators
  {
    id: 'uuid',
    path: '/uuid',
    group: 'generators',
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
    id: 'regex',
    path: '/regex',
    group: 'generators',
    name: 'Regex Generator & Tester',
    short: 'Regex',
    tagline: 'Patterns library, live tester, explainer',
    description:
      'Pick a ready-made regex or write your own, validate it, see matches and groups highlighted, and get code for your language.',
    accent: 'pink',
    glyph: '.*',
    demo: '17-regex.gif',
  },
  {
    id: 'cron',
    path: '/cron',
    group: 'generators',
    name: 'Cron Expression Generator',
    short: 'Cron',
    tagline: 'Build, validate & explain cron schedules',
    description:
      'Build cron expressions visually, validate any expression, read it in plain English and see the next run times.',
    accent: 'yellow',
    glyph: '* *',
    demo: '19-cron.gif',
  },
  {
    id: 'qr',
    path: '/qr',
    group: 'generators',
    name: 'QR Code Generator',
    short: 'QR',
    tagline: 'Any text, Wi-Fi, vCard — free SVG & PNG',
    description:
      'Create QR codes for links, text, Wi-Fi, email, phone or contacts, customise colors and download free SVG or PNG files.',
    accent: 'lime',
    glyph: 'QR',
    demo: '20-qr.gif',
  },
  {
    id: 'color',
    path: '/color',
    group: 'generators',
    name: 'Color Picker & Palettes',
    short: 'Color',
    tagline: 'HEX, RGB, HSL — double-click to copy',
    description:
      'Pick any color, browse Tailwind, CSS and spectrum palettes, generate shades and harmonies, and check contrast.',
    accent: 'pink',
    glyph: '#',
    demo: '12-color.gif',
  },
  // Converters
  {
    id: 'epoch',
    path: '/epoch',
    group: 'converters',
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
    id: 'base',
    path: '/base',
    group: 'converters',
    name: 'Number Base Converter',
    short: 'Base',
    tagline: 'Binary, octal, decimal, hex — any base 2–36',
    description:
      'Convert numbers between binary, octal, decimal, hexadecimal and any base from 2 to 36, with big numbers and two’s complement.',
    accent: 'blue',
    glyph: '0x',
    demo: '21-base.gif',
  },
  {
    id: 'roman',
    path: '/roman',
    group: 'converters',
    name: 'Roman Numeral Converter',
    short: 'Roman',
    tagline: 'Roman ⇄ integer with validation',
    description:
      'Convert Roman numerals to numbers and numbers to Roman numerals, with strict validation and a step-by-step breakdown.',
    accent: 'violet',
    glyph: 'XIV',
    demo: '22-roman.gif',
  },
  // GIS & Maps
  {
    id: 'geojson',
    path: '/gis/geojson',
    group: 'gis',
    name: 'GeoJSON Editor & Viewer',
    short: 'GeoJSON',
    tagline: 'Draw, edit & view on OpenStreetMap — GeoParquet too',
    description:
      'Edit GeoJSON side by side with an OpenStreetMap map, draw points, lines and polygons, and import GeoJSON or GeoParquet files.',
    accent: 'lime',
    glyph: 'GEO',
    demo: '26-geojson.gif',
  },
  {
    id: 'deg2m',
    path: '/gis/deg2m',
    group: 'gis',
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
  // Text tools
  {
    id: 'count',
    path: '/count',
    group: 'text',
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
    id: 'case',
    path: '/case',
    group: 'text',
    name: 'Case Converter',
    short: 'Case',
    tagline: 'UPPER, lower, Title, camelCase, snake_case…',
    description:
      'Convert text to UPPERCASE, lowercase, Title Case, Sentence case, camelCase, PascalCase, snake_case, kebab-case and more.',
    accent: 'cyan',
    glyph: 'aA',
    demo: '23-case.gif',
  },
  {
    id: 'html',
    path: '/html',
    group: 'text',
    name: 'Text to HTML Converter',
    short: 'To HTML',
    tagline: 'Rich text, Markdown or plain text → clean HTML',
    description:
      'Paste formatted text from Word or Google Docs, Markdown or plain text and get clean, semantic HTML with a live preview.',
    accent: 'pink',
    glyph: '</>',
    demo: '24-html.gif',
  },
  // Utilities
  {
    id: 'images',
    path: '/images',
    group: 'utilities',
    name: 'Bulk Image Downloader',
    short: 'Images',
    tagline: 'From a URL list or CSV, in batches',
    description:
      'Download many images at once from a list of links or a CSV file — in configurable batches, as files or ZIP.',
    accent: 'lime',
    glyph: 'IMG',
    demo: '14-images.gif',
  },
  {
    id: 'device',
    path: '/device',
    group: 'utilities',
    name: 'Device & Browser Info',
    short: 'Device',
    tagline: 'Browser, OS, screen, GPU, network & more',
    description:
      'See everything your browser reveals: browser and OS, screen and viewport, GPU, CPU cores, memory, network, language and features.',
    accent: 'cyan',
    glyph: '▣',
    demo: '25-device.gif',
  },
];

export const getGroup = (id: GroupId): Group => {
  const g = GROUPS.find((x) => x.id === id);
  if (!g) throw new Error(`Unknown group ${id}`);
  return g;
};

export const toolsInGroup = (id: GroupId) =>
  TOOLS.filter((t) => t.group === id);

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
