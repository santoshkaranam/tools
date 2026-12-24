/**
 * Reads what the browser exposes about the device. Everything stays local.
 */

export type Info = { label: string; value: string };
export type Section = { id: string; title: string; items: Info[] };

type UAData = {
  brands?: { brand: string; version: string }[];
  mobile?: boolean;
  platform?: string;
  getHighEntropyValues?: (hints: string[]) => Promise<Record<string, unknown>>;
};

export type Parsed = {
  browser: string;
  version: string;
  engine: string;
  os: string;
  device: string;
};

/** Classic user-agent parsing (used when Client Hints are unavailable). */
export function parseUserAgent(ua: string): Parsed {
  const pick = (re: RegExp) => ua.match(re)?.[1] ?? '';
  let browser = 'Unknown browser';
  let version = '';
  if (/Edg\//.test(ua))
    [browser, version] = ['Microsoft Edge', pick(/Edg\/([\d.]+)/)];
  else if (/OPR\//.test(ua))
    [browser, version] = ['Opera', pick(/OPR\/([\d.]+)/)];
  else if (/SamsungBrowser\//.test(ua))
    [browser, version] = ['Samsung Internet', pick(/SamsungBrowser\/([\d.]+)/)];
  else if (/Firefox\/|FxiOS\//.test(ua))
    [browser, version] = ['Firefox', pick(/(?:Firefox|FxiOS)\/([\d.]+)/)];
  else if (/CriOS\//.test(ua))
    [browser, version] = ['Chrome', pick(/CriOS\/([\d.]+)/)];
  else if (/Chrome\//.test(ua))
    [browser, version] = ['Chrome', pick(/Chrome\/([\d.]+)/)];
  else if (/Safari\//.test(ua))
    [browser, version] = ['Safari', pick(/Version\/([\d.]+)/)];

  let engine = 'Unknown';
  if (/Gecko\/\d/.test(ua) && /Firefox/.test(ua)) engine = 'Gecko';
  else if (/Chrome\/|Edg\/|OPR\//.test(ua) && !/iPhone|iPad/.test(ua))
    engine = 'Blink';
  else if (/AppleWebKit/.test(ua)) engine = 'WebKit';

  let os = 'Unknown OS';
  if (/iPhone|iPad|iPod/.test(ua))
    os = `iOS ${pick(/OS (\d+[_\d]*)/).replace(/_/g, '.')}`.trim();
  else if (/Android/.test(ua))
    os = `Android ${pick(/Android ([\d.]+)/)}`.trim();
  else if (/Windows NT 10/.test(ua)) os = 'Windows 10/11';
  else if (/Windows NT/.test(ua))
    os = `Windows NT ${pick(/Windows NT ([\d.]+)/)}`;
  else if (/CrOS/.test(ua)) os = 'ChromeOS';
  else if (/Mac OS X/.test(ua))
    os = `macOS ${pick(/Mac OS X ([\d_]+)/).replace(/_/g, '.')}`.trim();
  else if (/Linux/.test(ua)) os = 'Linux';

  let device = 'Desktop';
  if (/iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)))
    device = 'Tablet';
  else if (/Mobi|iPhone|iPod|Android/.test(ua)) device = 'Mobile';
  return { browser, version, engine, os, device };
}

const yes = (b: boolean) => (b ? 'Yes' : 'No');
const GAMUT_NAMES: Record<string, string> = {
  p3: 'Display P3',
  rec2020: 'Rec. 2020',
  srgb: 'sRGB',
};
const mq = (q: string) =>
  typeof window !== 'undefined' && window.matchMedia(q).matches;

function pointerType(): string {
  if (mq('(pointer: coarse)')) return 'Coarse (touch)';
  if (mq('(pointer: fine)')) return 'Fine (mouse/trackpad)';
  return 'None';
}

function gpu(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ||
      canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return 'WebGL not available';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext
      ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    return String(renderer).replace(/^ANGLE \((.*)\)$/, '$1');
  } catch {
    return 'Unavailable';
  }
}

export type DeviceReport = { summary: Parsed; sections: Section[] };

/** Synchronous snapshot (call again on resize to refresh display values). */
export function collect(): DeviceReport {
  const nav = navigator as Navigator & {
    userAgentData?: UAData;
    deviceMemory?: number;
    connection?: {
      effectiveType?: string;
      downlink?: number;
      rtt?: number;
      saveData?: boolean;
    };
  };
  const summary = parseUserAgent(nav.userAgent);
  const tz = Intl.DateTimeFormat().resolvedOptions();
  const scr = window.screen as Screen & { orientation?: { type: string } };
  const gamut =
    ['rec2020', 'p3', 'srgb'].find((g) => mq(`(color-gamut: ${g})`)) ??
    'unknown';
  const conn = nav.connection;

  const sections: Section[] = [
    {
      id: 'browser',
      title: 'Browser',
      items: [
        {
          label: 'Browser',
          value: `${summary.browser} ${summary.version}`.trim(),
        },
        { label: 'Engine', value: summary.engine },
        {
          label: 'Brands (Client Hints)',
          value:
            nav.userAgentData?.brands
              ?.filter((b) => !/Not.?A.?Brand/i.test(b.brand))
              .map((b) => `${b.brand} ${b.version}`)
              .join(', ') || 'Not supported',
        },
        { label: 'User agent', value: nav.userAgent },
        { label: 'Cookies enabled', value: yes(nav.cookieEnabled) },
        { label: 'Do Not Track', value: nav.doNotTrack === '1' ? 'On' : 'Off' },
        { label: 'Online', value: yes(nav.onLine) },
      ],
    },
    {
      id: 'os',
      title: 'Operating system & device',
      items: [
        { label: 'Operating system', value: summary.os },
        {
          label: 'Platform',
          value: nav.userAgentData?.platform || nav.platform || 'Unknown',
        },
        {
          label: 'Device type',
          value: nav.userAgentData?.mobile ? 'Mobile' : summary.device,
        },
        { label: 'Touch points', value: String(nav.maxTouchPoints ?? 0) },
        {
          label: 'Primary pointer',
          value: pointerType(),
        },
      ],
    },
    {
      id: 'display',
      title: 'Display',
      items: [
        {
          label: 'Screen resolution',
          value: `${scr.width} × ${scr.height} (CSS px)`,
        },
        {
          label: 'Physical pixels',
          value: `${Math.round(
            scr.width * window.devicePixelRatio
          )} × ${Math.round(scr.height * window.devicePixelRatio)}`,
        },
        {
          label: 'Available screen',
          value: `${scr.availWidth} × ${scr.availHeight}`,
        },
        {
          label: 'Viewport (window)',
          value: `${window.innerWidth} × ${window.innerHeight}`,
        },
        {
          label: 'Device pixel ratio',
          value: String(Math.round(window.devicePixelRatio * 100) / 100),
        },
        { label: 'Color depth', value: `${scr.colorDepth}-bit` },
        {
          label: 'Color gamut',
          value: GAMUT_NAMES[gamut] ?? 'Unknown',
        },
        {
          label: 'HDR',
          value: mq('(dynamic-range: high)') ? 'Supported' : 'No',
        },
        {
          label: 'Orientation',
          value:
            scr.orientation?.type ??
            (window.innerWidth > window.innerHeight ? 'landscape' : 'portrait'),
        },
        {
          label: 'Color scheme preference',
          value: mq('(prefers-color-scheme: dark)') ? 'Dark' : 'Light',
        },
        {
          label: 'Reduced motion',
          value: mq('(prefers-reduced-motion: reduce)')
            ? 'Requested'
            : 'No preference',
        },
      ],
    },
    {
      id: 'hardware',
      title: 'Hardware',
      items: [
        {
          label: 'CPU threads',
          value: nav.hardwareConcurrency
            ? String(nav.hardwareConcurrency)
            : 'Unknown',
        },
        {
          label: 'Memory (approx.)',
          value: nav.deviceMemory
            ? `${nav.deviceMemory} GB or more`
            : 'Not exposed by this browser',
        },
        { label: 'GPU', value: gpu() },
      ],
    },
    {
      id: 'network',
      title: 'Network',
      items: [
        {
          label: 'Connection type',
          value: conn?.effectiveType
            ? conn.effectiveType.toUpperCase()
            : 'Not exposed by this browser',
        },
        {
          label: 'Estimated bandwidth',
          value: conn?.downlink ? `${conn.downlink} Mbps` : '—',
        },
        {
          label: 'Round-trip time',
          value: conn?.rtt !== undefined ? `${conn.rtt} ms` : '—',
        },
        { label: 'Data saver', value: conn ? yes(!!conn.saveData) : '—' },
      ],
    },
    {
      id: 'locale',
      title: 'Language & time',
      items: [
        { label: 'Language', value: nav.language },
        {
          label: 'Preferred languages',
          value: (nav.languages ?? []).join(', '),
        },
        { label: 'Time zone', value: tz.timeZone },
        {
          label: 'UTC offset',
          value: (() => {
            const o = -new Date().getTimezoneOffset();
            return `UTC${o >= 0 ? '+' : '−'}${String(
              Math.floor(Math.abs(o) / 60)
            ).padStart(2, '0')}:${String(Math.abs(o) % 60).padStart(2, '0')}`;
          })(),
        },
        {
          label: 'Locale formats',
          value: `${new Date(
            2026,
            0,
            31,
            14,
            5
          ).toLocaleString()} · ${(1234567.89).toLocaleString()}`,
        },
        {
          label: 'Calendar / numbering',
          value: `${tz.calendar} / ${tz.numberingSystem}`,
        },
      ],
    },
    {
      id: 'features',
      title: 'Supported features',
      items: [
        { label: 'WebAssembly', value: yes(typeof WebAssembly === 'object') },
        {
          label: 'WebGL 2',
          value: yes(!!document.createElement('canvas').getContext('webgl2')),
        },
        { label: 'WebGPU', value: yes('gpu' in nav) },
        { label: 'Service workers', value: yes('serviceWorker' in nav) },
        { label: 'Web Share', value: yes('share' in nav) },
        { label: 'Clipboard API', value: yes(!!nav.clipboard) },
        { label: 'Notifications', value: yes('Notification' in window) },
        { label: 'Geolocation API', value: yes('geolocation' in nav) },
        { label: 'Bluetooth', value: yes('bluetooth' in nav) },
        { label: 'WebUSB', value: yes('usb' in nav) },
        { label: 'IndexedDB', value: yes('indexedDB' in window) },
        {
          label: 'Local storage',
          value: (() => {
            try {
              return yes(!!window.localStorage);
            } catch {
              return 'Blocked';
            }
          })(),
        },
        {
          label: 'PWA display mode',
          value: mq('(display-mode: standalone)')
            ? 'Installed app'
            : 'Browser tab',
        },
      ],
    },
  ];
  return { summary, sections };
}

/** Async extras: precise OS / browser versions via Client Hints, storage. */
export async function collectExtras(): Promise<Info[]> {
  const out: Info[] = [];
  const uaData = (navigator as Navigator & { userAgentData?: UAData })
    .userAgentData;
  if (uaData?.getHighEntropyValues) {
    try {
      const h = await uaData.getHighEntropyValues([
        'platformVersion',
        'architecture',
        'bitness',
        'model',
        'fullVersionList',
      ]);
      const platform = uaData.platform ?? '';
      let osVersion = String(h.platformVersion ?? '');
      if (platform === 'Windows' && osVersion) {
        osVersion = Number(osVersion.split('.')[0]) >= 13 ? '11' : '10';
      }
      if (platform)
        out.push({
          label: 'OS (Client Hints)',
          value: `${platform} ${osVersion}`.trim(),
        });
      if (h.architecture)
        out.push({
          label: 'CPU architecture',
          value: `${h.architecture}${h.bitness ? ` ${h.bitness}-bit` : ''}`,
        });
      if (h.model) out.push({ label: 'Device model', value: String(h.model) });
      const full = (
        h.fullVersionList as { brand: string; version: string }[] | undefined
      )?.filter((b) => !/Not.?A.?Brand/i.test(b.brand));
      if (full?.length)
        out.push({
          label: 'Full browser version',
          value: full.map((b) => `${b.brand} ${b.version}`).join(', '),
        });
    } catch {
      // Some browsers reject high-entropy hints.
    }
  }
  try {
    const est = await navigator.storage?.estimate?.();
    if (est?.quota)
      out.push({
        label: 'Storage quota',
        value: `${Math.round(est.quota / 1024 ** 3)} GB available to this site`,
      });
  } catch {
    // ignore
  }
  return out;
}

export function reportText(r: DeviceReport, extras: Info[]): string {
  const lines = [
    `${r.summary.browser} ${r.summary.version} on ${r.summary.os} (${r.summary.device})`,
    '',
  ];
  r.sections.forEach((s) => {
    lines.push(`## ${s.title}`);
    s.items.forEach((i) => lines.push(`${i.label}: ${i.value}`));
    if (s.id === 'os')
      extras.forEach((i) => lines.push(`${i.label}: ${i.value}`));
    lines.push('');
  });
  return lines.join('\n').trim();
}

export function reportJson(r: DeviceReport, extras: Info[]): string {
  const obj: Record<string, Record<string, string>> = {};
  r.sections.forEach((s) => {
    obj[s.title] = Object.fromEntries(s.items.map((i) => [i.label, i.value]));
  });
  if (extras.length)
    obj['Client hints & storage'] = Object.fromEntries(
      extras.map((i) => [i.label, i.value])
    );
  return JSON.stringify(obj, null, 2);
}
