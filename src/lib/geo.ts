/**
 * Length of one degree on the WGS84 ellipsoid. The old tool used a flat
 * 111 139 m for everything, which is wrong for longitude away from the
 * equator (at 60° latitude a degree of longitude is only ~55.8 km).
 * Series from the standard ellipsoid expansion, accurate to ~1 cm.
 */
const rad = (deg: number) => (deg * Math.PI) / 180;

export function metersPerDegreeLat(latDeg: number): number {
  const p = rad(latDeg);
  return (
    111132.92 -
    559.82 * Math.cos(2 * p) +
    1.175 * Math.cos(4 * p) -
    0.0023 * Math.cos(6 * p)
  );
}

export function metersPerDegreeLon(latDeg: number): number {
  const p = rad(latDeg);
  const m =
    111412.84 * Math.cos(p) - 93.5 * Math.cos(3 * p) + 0.118 * Math.cos(5 * p);
  return Math.max(0, m);
}

export const clampLatitude = (lat: number) => Math.min(90, Math.max(-90, lat));

/** Human length: 0.85 mm, 12.3 cm, 4.56 m, 12.35 km. */
export function formatLength(meters: number): string {
  const abs = Math.abs(meters);
  const fmt = (n: number, unit: string) =>
    `${n.toLocaleString('en', {
      maximumFractionDigits: n < 10 ? 3 : 2,
    })} ${unit}`;
  if (abs === 0) return '0 m';
  if (abs < 0.01) return fmt(meters * 1000, 'mm');
  if (abs < 1) return fmt(meters * 100, 'cm');
  if (abs < 1000) return fmt(meters, 'm');
  return fmt(meters / 1000, 'km');
}

/** Parses decimal degrees or DMS like 40°26'46"N / 40 26 46 S. */
export function parseDegrees(input: string): number | undefined {
  const text = input.trim();
  if (!text) return undefined;
  if (/^[-+]?\d*\.?\d+$/.test(text)) return Number(text);
  const m = text.match(
    /^([-+]?\d+(?:\.\d+)?)\s*[°d\s]\s*(?:(\d+(?:\.\d+)?)\s*['′m\s]\s*)?(?:(\d+(?:\.\d+)?)\s*["″s]?\s*)?([NSEW])?$/i
  );
  if (!m) return undefined;
  const deg = Number(m[1]);
  const min = Number(m[2] ?? 0);
  const sec = Number(m[3] ?? 0);
  if (min >= 60 || sec >= 60) return undefined;
  const sign = deg < 0 || /[SW]/i.test(m[4] ?? '') ? -1 : 1;
  return sign * (Math.abs(deg) + min / 60 + sec / 3600);
}
