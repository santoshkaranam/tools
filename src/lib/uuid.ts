/* eslint-disable no-bitwise -- setting version/variant bits is the whole point */

/**
 * UUID / GUID generation and inspection (RFC 9562, formerly RFC 4122).
 * All randomness comes from crypto.getRandomValues — never Math.random.
 */
import type { Result } from './result';
import { fail, ok } from './result';

export type UuidVersion = 'v4' | 'v7' | 'v1' | 'v5' | 'nil' | 'max';

export const NIL = '00000000-0000-0000-0000-000000000000';
export const MAX = 'ffffffff-ffff-ffff-ffff-ffffffffffff';

export const NAMESPACES = {
  DNS: '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
  URL: '6ba7b811-9dad-11d1-80b4-00c04fd430c8',
  OID: '6ba7b812-9dad-11d1-80b4-00c04fd430c8',
  X500: '6ba7b814-9dad-11d1-80b4-00c04fd430c8',
} as const;

const HEX = Array.from({ length: 256 }, (_, i) =>
  i.toString(16).padStart(2, '0')
);

export function bytesToUuid(b: Uint8Array): string {
  const h = Array.from(b, (x) => HEX[x]).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(
    16,
    20
  )}-${h.slice(20)}`;
}

export function uuidToBytes(uuid: string): Uint8Array {
  const h = uuid.replace(/-/g, '');
  return Uint8Array.from({ length: 16 }, (_, i) =>
    parseInt(h.slice(i * 2, i * 2 + 2), 16)
  );
}

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

/** Sets the 4-bit version and the RFC 9562 variant (10xx). */
function stamp(bytes: Uint8Array, version: number): Uint8Array {
  const b = bytes.slice();
  b[6] = (b[6]! & 0x0f) | (version << 4);
  b[8] = (b[8]! & 0x3f) | 0x80;
  return b;
}

export function uuidV4(): string {
  return bytesToUuid(stamp(random(16), 4));
}

// v7: 48-bit Unix ms timestamp + 74 random bits. Within the same millisecond
// we increment the 12-bit rand_a counter so bulk output stays sorted.
let v7LastMs = -1;
let v7Seq = 0;

export function uuidV7(now = Date.now()): string {
  const b = random(16);
  if (now <= v7LastMs) {
    v7Seq += 1;
    if (v7Seq > 0xfff) {
      // Counter overflow: borrow the next millisecond.
      v7LastMs += 1;
      v7Seq = 0;
    }
  } else {
    v7LastMs = now;
    v7Seq = (b[6]! & 0x07) << 8; // random start, leaves headroom to count
  }
  const ms = v7LastMs;
  b[0] = Math.floor(ms / 2 ** 40) & 0xff;
  b[1] = Math.floor(ms / 2 ** 32) & 0xff;
  b[2] = (ms >>> 24) & 0xff;
  b[3] = (ms >>> 16) & 0xff;
  b[4] = (ms >>> 8) & 0xff;
  b[5] = ms & 0xff;
  b[6] = (v7Seq >>> 8) & 0x0f;
  b[7] = v7Seq & 0xff;
  return bytesToUuid(stamp(b, 7));
}

// v1: 60-bit count of 100 ns intervals since 1582-10-15, random clock
// sequence, and a random node ID with the multicast bit set (RFC 9562 §6.10)
// so it never collides with a real MAC address.
const GREGORIAN_OFFSET_MS = 12219292800000;
let v1LastTicks = -1n;
const v1Node = random(6);
v1Node[0] = v1Node[0]! | 0x01;
const v1ClockSeq = random(2);

export function uuidV1(now = Date.now()): string {
  let ticks = (BigInt(now) + BigInt(GREGORIAN_OFFSET_MS)) * 10000n;
  if (ticks <= v1LastTicks) ticks = v1LastTicks + 1n; // unique in bulk
  v1LastTicks = ticks;
  const timeLow = Number(ticks & 0xffffffffn);
  const timeMid = Number((ticks >> 32n) & 0xffffn);
  const timeHi = Number((ticks >> 48n) & 0x0fffn);
  const b = new Uint8Array(16);
  b[0] = timeLow >>> 24;
  b[1] = (timeLow >>> 16) & 0xff;
  b[2] = (timeLow >>> 8) & 0xff;
  b[3] = timeLow & 0xff;
  b[4] = timeMid >>> 8;
  b[5] = timeMid & 0xff;
  b[6] = timeHi >>> 8;
  b[7] = timeHi & 0xff;
  b[8] = v1ClockSeq[0]!;
  b[9] = v1ClockSeq[1]!;
  b.set(v1Node, 10);
  return bytesToUuid(stamp(b, 1));
}

/** v5: SHA-1 of namespace + name. Same input always gives the same UUID. */
export async function uuidV5(name: string, namespace: string): Promise<string> {
  const ns = uuidToBytes(namespace);
  const nameBytes = new TextEncoder().encode(name);
  const data = new Uint8Array(ns.length + nameBytes.length);
  data.set(ns);
  data.set(nameBytes, ns.length);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-1', data));
  return bytesToUuid(stamp(hash.slice(0, 16), 5));
}

export function generate(
  version: Exclude<UuidVersion, 'v5'>,
  count: number
): string[] {
  const n = Math.max(1, Math.min(1000, Math.floor(count) || 1));
  const make = {
    v4: uuidV4,
    v7: () => uuidV7(),
    v1: () => uuidV1(),
    nil: () => NIL,
    max: () => MAX,
  }[version];
  return Array.from({ length: n }, make);
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export type UuidFormat = {
  uppercase: boolean;
  hyphens: boolean;
  braces: boolean;
  urn: boolean;
  quotes: 'none' | 'double' | 'single';
};

export const DEFAULT_FORMAT: UuidFormat = {
  uppercase: false,
  hyphens: true,
  braces: false,
  urn: false,
  quotes: 'none',
};

export function formatUuid(uuid: string, f: UuidFormat): string {
  let s = f.hyphens ? uuid : uuid.replace(/-/g, '');
  if (f.uppercase) s = s.toUpperCase();
  if (f.braces) s = `{${s}}`;
  if (f.urn) s = `urn:uuid:${s}`;
  if (f.quotes === 'double') s = `"${s}"`;
  if (f.quotes === 'single') s = `'${s}'`;
  return s;
}

// ---------------------------------------------------------------------------
// Inspection
// ---------------------------------------------------------------------------

export type UuidInfo = {
  canonical: string;
  version: number;
  versionName: string;
  variant: string;
  /** Embedded creation time for v1, v6 and v7. */
  timestamp?: Date;
  special?: 'nil' | 'max';
};

const VERSION_NAMES: Record<number, string> = {
  1: 'Version 1 — time-based (Gregorian timestamp + node)',
  2: 'Version 2 — DCE security',
  3: 'Version 3 — name-based (MD5)',
  4: 'Version 4 — random',
  5: 'Version 5 — name-based (SHA-1)',
  6: 'Version 6 — reordered time-based',
  7: 'Version 7 — Unix time-ordered',
  8: 'Version 8 — custom / vendor-specific',
};

export function inspectUuid(input: string): Result<UuidInfo> {
  const text = input
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/^urn:uuid:/i, '')
    .replace(/^\{|\}$/g, '');
  if (!text) return fail('Paste a UUID or GUID to inspect it.');
  const hex = text.replace(/-/g, '');
  if (!/^[0-9a-f]{32}$/i.test(hex)) {
    return fail(
      'A UUID is 32 hex digits, usually grouped 8-4-4-4-12, e.g. 123e4567-e89b-12d3-a456-426614174000.'
    );
  }
  if (
    text.includes('-') &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      text
    )
  ) {
    return fail(
      'Hyphens are in the wrong place — the groups must be 8-4-4-4-12 characters.'
    );
  }
  const canonical = bytesToUuid(uuidToBytes(hex.toLowerCase()));
  if (canonical === NIL) {
    return ok({
      canonical,
      version: 0,
      versionName: 'Nil UUID (all zeros)',
      variant: '—',
      special: 'nil',
    });
  }
  if (canonical === MAX) {
    return ok({
      canonical,
      version: 15,
      versionName: 'Max UUID (all ones)',
      variant: '—',
      special: 'max',
    });
  }

  const b = uuidToBytes(canonical);
  const version = b[6]! >> 4;
  const v = b[8]!;
  let variant: string;
  if ((v & 0x80) === 0) variant = 'NCS (reserved, legacy)';
  else if ((v & 0xc0) === 0x80) variant = 'RFC 9562 / RFC 4122';
  else if ((v & 0xe0) === 0xc0) variant = 'Microsoft (reserved, legacy GUID)';
  else variant = 'Reserved (future)';

  let timestamp: Date | undefined;
  const rfc = variant.startsWith('RFC');
  if (rfc && version === 7) {
    const ms = b.slice(0, 6).reduce((acc, x) => acc * 256 + x, 0);
    timestamp = new Date(ms);
  } else if (rfc && (version === 1 || version === 6)) {
    const h = canonical.replace(/-/g, '');
    const ticks =
      version === 1
        ? BigInt(`0x${h.slice(13, 16)}${h.slice(8, 12)}${h.slice(0, 8)}`)
        : BigInt(`0x${h.slice(0, 12)}${h.slice(13, 16)}`);
    timestamp = new Date(Number(ticks / 10000n) - GREGORIAN_OFFSET_MS);
  }

  return ok({
    canonical,
    version,
    versionName: VERSION_NAMES[version] ?? `Version ${version} (unknown)`,
    variant,
    timestamp,
  });
}
