/* eslint-disable no-bitwise -- WKB headers carry flags in the type integer */
/**
 * GeoParquet → GeoJSON in the browser (hyparquet, loaded on demand).
 * Supports WKB geometry (the GeoParquet default), native GeoArrow
 * encodings (point, linestring, polygon and multi-*), Snappy / Zstd /
 * Gzip / Brotli / LZ4 compression, and reprojects Web Mercator
 * (EPSG:3857) to longitude/latitude.
 */
import type { Feature, FeatureCollection, Geometry, Position } from 'geojson';

import type { Result } from './result';
import { fail, ok } from './result';

// ---------------------------------------------------------------------------
// WKB (OGC / ISO, little- and big-endian, EWKB SRID + Z/M flags)
// ---------------------------------------------------------------------------

export function wkbToGeometry(bytes: Uint8Array): Geometry {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 0;

  const read = (): Geometry => {
    const le = view.getUint8(pos) === 1;
    pos += 1;
    let type = view.getUint32(pos, le);
    pos += 4;
    // EWKB flags
    const ewkbZ = (type & 0x80000000) !== 0;
    const ewkbM = (type & 0x40000000) !== 0;
    if (type & 0x20000000) pos += 4; // SRID
    type &= 0x0fffffff;
    // ISO: 1001 = Point Z, 2001 = Point M, 3001 = Point ZM
    const iso = Math.floor(type / 1000);
    const base = type % 1000;
    const dims =
      2 +
      (ewkbZ || iso === 1 || iso === 3 ? 1 : 0) +
      (ewkbM || iso === 2 || iso === 3 ? 1 : 0);
    const hasZ = ewkbZ || iso === 1 || iso === 3;

    const point = (): Position => {
      const vals: number[] = [];
      for (let i = 0; i < dims; i += 1) {
        vals.push(view.getFloat64(pos, le));
        pos += 8;
      }
      // Keep Z, drop M (GeoJSON has no measure).
      return hasZ ? [vals[0]!, vals[1]!, vals[2]!] : [vals[0]!, vals[1]!];
    };
    const count = () => {
      const n = view.getUint32(pos, le);
      pos += 4;
      return n;
    };
    const points = () => Array.from({ length: count() }, point);
    const rings = () => Array.from({ length: count() }, points);
    const children = () => Array.from({ length: count() }, read);

    switch (base) {
      case 1:
        return { type: 'Point', coordinates: point() };
      case 2:
        return { type: 'LineString', coordinates: points() };
      case 3:
        return { type: 'Polygon', coordinates: rings() };
      case 4:
        return {
          type: 'MultiPoint',
          coordinates: children().map(
            (g) => (g as { coordinates: Position }).coordinates
          ),
        };
      case 5:
        return {
          type: 'MultiLineString',
          coordinates: children().map(
            (g) => (g as { coordinates: Position[] }).coordinates
          ),
        };
      case 6:
        return {
          type: 'MultiPolygon',
          coordinates: children().map(
            (g) => (g as { coordinates: Position[][] }).coordinates
          ),
        };
      case 7:
        return { type: 'GeometryCollection', geometries: children() };
      default:
        throw new Error(`Unsupported WKB geometry type ${type}`);
    }
  };
  return read();
}

// ---------------------------------------------------------------------------
// Native GeoArrow encodings
// ---------------------------------------------------------------------------

type Coord = { x: number; y: number; z?: number } | number[];

const toPos = (c: Coord): Position => {
  if (Array.isArray(c))
    return c.length > 2 ? [c[0]!, c[1]!, c[2]!] : [c[0]!, c[1]!];
  return c.z !== undefined && c.z !== null ? [c.x, c.y, c.z] : [c.x, c.y];
};

export function nativeToGeometry(value: unknown, encoding: string): Geometry {
  const v = value as never;
  switch (encoding.toLowerCase()) {
    case 'point':
      return { type: 'Point', coordinates: toPos(v) };
    case 'linestring':
      return { type: 'LineString', coordinates: (v as Coord[]).map(toPos) };
    case 'polygon':
      return {
        type: 'Polygon',
        coordinates: (v as Coord[][]).map((r) => r.map(toPos)),
      };
    case 'multipoint':
      return { type: 'MultiPoint', coordinates: (v as Coord[]).map(toPos) };
    case 'multilinestring':
      return {
        type: 'MultiLineString',
        coordinates: (v as Coord[][]).map((l) => l.map(toPos)),
      };
    case 'multipolygon':
      return {
        type: 'MultiPolygon',
        coordinates: (v as Coord[][][]).map((p) => p.map((r) => r.map(toPos))),
      };
    default:
      throw new Error(`Unsupported GeoArrow encoding "${encoding}"`);
  }
}

// ---------------------------------------------------------------------------
// CRS handling
// ---------------------------------------------------------------------------

type CrsKind = 'lonlat' | 'webmercator' | 'other';

/** GeoParquet: missing crs = OGC:CRS84 (lon/lat). */
export function crsKind(crs: unknown): { kind: CrsKind; label: string } {
  if (crs === undefined)
    return { kind: 'lonlat', label: 'OGC:CRS84 (default)' };
  if (crs === null) return { kind: 'other', label: 'unknown (crs: null)' };
  const c = crs as {
    id?: { authority?: string; code?: string | number };
    name?: string;
  };
  const id = c.id ? `${c.id.authority}:${c.id.code}` : '';
  const label = id || c.name || 'custom';
  if (
    ['EPSG:4326', 'OGC:CRS84', 'OGC:CRS84h', 'EPSG:4979'].includes(id) ||
    /^WGS 84$/.test(c.name ?? '')
  ) {
    return { kind: 'lonlat', label };
  }
  if (
    ['EPSG:3857', 'EPSG:900913', 'EPSG:3785'].includes(id) ||
    /pseudo-mercator/i.test(c.name ?? '')
  ) {
    return { kind: 'webmercator', label };
  }
  return { kind: 'other', label };
}

const R = 6378137;
export const mercatorToLonLat = ([x, y, ...rest]: Position): Position => [
  (x! / R) * (180 / Math.PI),
  (Math.atan(Math.sinh(y! / R)) * 180) / Math.PI,
  ...rest,
];

function mapPositions(g: Geometry, fn: (p: Position) => Position): Geometry {
  if (g.type === 'GeometryCollection')
    return { ...g, geometries: g.geometries.map((x) => mapPositions(x, fn)) };
  const deep = (c: unknown): unknown =>
    Array.isArray(c) && typeof c[0] === 'number'
      ? fn(c as Position)
      : (c as unknown[]).map(deep);
  return { ...g, coordinates: deep(g.coordinates) } as Geometry;
}

// ---------------------------------------------------------------------------
// Reader
// ---------------------------------------------------------------------------

/** JSON-safe property values (BigInt, Date, binary). */
function cleanValue(v: unknown): unknown {
  if (typeof v === 'bigint')
    return v <= BigInt(Number.MAX_SAFE_INTEGER) &&
      v >= BigInt(Number.MIN_SAFE_INTEGER)
      ? Number(v)
      : v.toString();
  if (v instanceof Date) return v.toISOString();
  if (v instanceof Uint8Array) return `<${v.length} bytes>`;
  if (Array.isArray(v)) return v.map(cleanValue);
  if (v && typeof v === 'object')
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [k, cleanValue(x)])
    );
  return v;
}

export type GeoParquetResult = {
  collection: FeatureCollection;
  rows: number;
  geometryColumn: string;
  encoding: string;
  crs: string;
  warnings: string[];
};

export async function readGeoParquet(
  buffer: ArrayBuffer
): Promise<Result<GeoParquetResult>> {
  const head = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
  if (String.fromCharCode(...head) !== 'PAR1')
    return fail('Not a Parquet file (missing PAR1 header).');
  const [{ parquetMetadata, parquetReadObjects }, { compressors }] =
    await Promise.all([import('hyparquet'), import('hyparquet-compressors')]);
  let meta;
  try {
    meta = parquetMetadata(buffer);
  } catch (e) {
    return fail(`Could not read Parquet metadata: ${(e as Error).message}`);
  }
  const kv = Object.fromEntries(
    (meta.key_value_metadata ?? []).map((x) => [x.key, x.value ?? ''])
  );
  let geo: {
    primary_column?: string;
    columns?: Record<string, { encoding?: string; crs?: unknown }>;
  } = {};
  try {
    geo = kv.geo ? JSON.parse(kv.geo) : {};
  } catch {
    // fall through to column guessing
  }
  const fields = meta.schema.slice(1).map((s) => s.name);
  const geomCol =
    geo.primary_column ??
    fields.find((n) =>
      /^(geometry|geom|wkb_geometry|the_geom|shape)$/i.test(n)
    );
  if (!geomCol) {
    return fail(
      'No geometry column found — this looks like a plain Parquet file, not GeoParquet.'
    );
  }
  const colMeta = geo.columns?.[geomCol] ?? {};
  const encoding = colMeta.encoding ?? 'WKB';
  const crs = crsKind(colMeta.crs);
  const warnings: string[] = [];
  if (!kv.geo)
    warnings.push(
      `No GeoParquet metadata — assuming "${geomCol}" holds WKB in longitude/latitude.`
    );
  if (crs.kind === 'webmercator')
    warnings.push(
      `Reprojected from ${crs.label} (Web Mercator) to longitude/latitude.`
    );
  if (crs.kind === 'other')
    warnings.push(
      `CRS ${crs.label} isn't longitude/latitude — features will be misplaced on the map.`
    );

  let rows: Record<string, unknown>[];
  try {
    rows = (await parquetReadObjects({ file: buffer, compressors })) as Record<
      string,
      unknown
    >[];
  } catch (e) {
    return fail(`Could not read Parquet data: ${(e as Error).message}`);
  }

  const skip = new Set([geomCol, '__index_level_0__']);
  let bad = 0;
  const features: Feature[] = rows.map((row) => {
    const raw = row[geomCol];
    let geometry: Geometry | null = null;
    try {
      if (raw === null || raw === undefined) geometry = null;
      else if (raw instanceof Uint8Array) geometry = wkbToGeometry(raw);
      else if (
        encoding.toUpperCase() === 'WKB' &&
        typeof raw === 'object' &&
        'type' in (raw as object)
      ) {
        geometry = raw as Geometry; // already decoded by hyparquet
      } else geometry = nativeToGeometry(raw, encoding);
      if (geometry && crs.kind === 'webmercator')
        geometry = mapPositions(geometry, mercatorToLonLat);
    } catch {
      bad += 1;
      geometry = null;
    }
    const properties = Object.fromEntries(
      Object.entries(row)
        .filter(([k]) => !skip.has(k))
        .map(([k, v]) => [k, cleanValue(v)])
    );
    // RFC 7946 allows null geometry; @types/geojson's default Feature doesn't.
    return { type: 'Feature', properties, geometry } as Feature;
  });
  if (bad)
    warnings.push(
      `${bad} geometr${
        bad === 1 ? 'y' : 'ies'
      } could not be decoded and were set to null.`
    );
  return ok({
    collection: { type: 'FeatureCollection', features },
    rows: rows.length,
    geometryColumn: geomCol,
    encoding,
    crs: crs.label,
    warnings,
  });
}
