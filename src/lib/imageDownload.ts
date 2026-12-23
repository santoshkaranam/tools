/**
 * Batch image downloading: URL extraction, file naming and a batch runner
 * that fetches N images in parallel, waits for the batch to finish, then
 * moves on (with optional pause, cancel and resume).
 */

export type ItemStatus = 'queued' | 'downloading' | 'done' | 'failed';

export type DownloadItem = {
  id: number;
  url: string;
  /** Optional name from a CSV column. */
  name?: string;
  status: ItemStatus;
  fileName?: string;
  bytes?: number;
  error?: string;
};

export type FetchedImage = { data: Uint8Array; type: string };

const URL_RE = /https?:\/\/[^\s"'<>,;|]+/gi;

/** Every http(s) URL in free text (one per line, comma separated, …). */
export function extractUrls(text: string): string[] {
  return (text.match(URL_RE) ?? []).map((u) => u.replace(/[).\]]+$/, ''));
}

export function dedupe<T>(
  list: T[],
  key: (x: T) => string
): { unique: T[]; duplicates: number } {
  const seen = new Set<string>();
  const unique = list.filter((x) => {
    const k = key(x);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return { unique, duplicates: list.length - unique.length };
}

const EXT_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'image/tiff': 'tiff',
  'image/heic': 'heic',
};
const IMAGE_EXT = /\.(jpe?g|png|gif|webp|avif|svg|bmp|ico|tiff?|heic|jfif)$/i;

export function sanitizeFileName(name: string): string {
  return (
    name
      // Control characters are invalid in file names on every OS.
      // eslint-disable-next-line no-control-regex
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_')
      .replace(/\s+/g, ' ')
      .replace(/^[.\s]+|[.\s]+$/g, '')
      .slice(0, 120)
  );
}

/** Base name from the URL path (decoded), e.g. ".../cat%201.png?x=1" → "cat 1.png". */
export function nameFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const last = u.pathname.split('/').filter(Boolean).pop() ?? '';
    let decoded = last;
    try {
      decoded = decodeURIComponent(last);
    } catch {
      // keep raw
    }
    return sanitizeFileName(decoded) || u.hostname;
  } catch {
    return 'image';
  }
}

/**
 * Final file name: preferred base (CSV column or URL), an extension that
 * matches the content type, optional zero-padded index prefix, and a
 * " (2)" suffix when the name was already used.
 */
export function buildFileName(
  item: Pick<DownloadItem, 'url' | 'name' | 'id'>,
  contentType: string,
  opts: { numbered: boolean; total: number; used: Map<string, number> }
): string {
  let base = sanitizeFileName(item.name ?? '') || nameFromUrl(item.url);
  const typeExt = EXT_BY_TYPE[contentType.split(';')[0]!.trim().toLowerCase()];
  if (!IMAGE_EXT.test(base)) base = `${base}.${typeExt ?? 'jpg'}`;
  if (opts.numbered) {
    const width = String(opts.total).length;
    base = `${String(item.id + 1).padStart(Math.max(3, width), '0')}-${base}`;
  }
  const key = base.toLowerCase();
  const n = opts.used.get(key) ?? 0;
  opts.used.set(key, n + 1);
  if (n === 0) return base;
  const dot = base.lastIndexOf('.');
  return `${base.slice(0, dot)} (${n + 1})${base.slice(dot)}`;
}

/** Fetches one image; throws an Error with a user-friendly message. */
export async function fetchImage(
  url: string,
  signal: AbortSignal
): Promise<FetchedImage> {
  let res: Response;
  try {
    res = await fetch(url, {
      signal,
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
  } catch (e) {
    if (signal.aborted) throw new Error('Cancelled');
    throw new Error(
      'Blocked: the server does not allow cross-site downloads (CORS), or it is unreachable'
    );
  }
  if (!res.ok)
    throw new Error(
      `HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''}`
    );
  const type = res.headers.get('content-type') ?? '';
  if (/text\/html/i.test(type))
    throw new Error('Not an image (the link returns a web page)');
  const data = new Uint8Array(await res.arrayBuffer());
  if (!data.length) throw new Error('Empty response');
  return { data, type };
}

/** Saves a blob via a temporary <a download>. */
export function saveBlob(blob: Blob, fileName: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

export const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (ms <= 0) {
      resolve();
      return;
    }
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      resolve();
    });
  });

export function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export const formatBytes = (n: number) => {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
};
