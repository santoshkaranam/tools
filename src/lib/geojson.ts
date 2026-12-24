/**
 * GeoJSON (RFC 7946) validation, normalisation and statistics.
 */
import type { Feature, FeatureCollection, Geometry, Position } from 'geojson';

import { parseJson } from './json';

export type GeoIssue = { path: string; message: string };

export type GeoReport = {
  ok: boolean;
  /** JSON syntax error with location, if the text isn't valid JSON. */
  syntax?: {
    message: string;
    line?: number;
    column?: number;
    position?: number;
  };
  errors: GeoIssue[];
  warnings: GeoIssue[];
  collection?: FeatureCollection;
  stats?: GeoStats;
};

export type GeoStats = {
  features: number;
  types: Record<string, number>;
  bbox?: [number, number, number, number];
  vertices: number;
};

const GEOMETRY_TYPES = [
  'Point',
  'MultiPoint',
  'LineString',
  'MultiLineString',
  'Polygon',
  'MultiPolygon',
  'GeometryCollection',
];

const MAX_ISSUES = 25;

function isPosition(p: unknown): p is Position {
  return (
    Array.isArray(p) &&
    p.length >= 2 &&
    p.length <= 4 &&
    p.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

class Checker {
  errors: GeoIssue[] = [];

  warnings: GeoIssue[] = [];

  outOfRange = 0;

  error(path: string, message: string) {
    if (this.errors.length < MAX_ISSUES) this.errors.push({ path, message });
  }

  warn(path: string, message: string) {
    if (this.warnings.length < MAX_ISSUES)
      this.warnings.push({ path, message });
  }

  position(p: unknown, path: string) {
    if (!isPosition(p)) {
      this.error(
        path,
        'a position must be an array of 2–3 numbers [longitude, latitude, (altitude)]'
      );
      return;
    }
    const [lon, lat] = p;
    if (Math.abs(lon!) > 180 || Math.abs(lat!) > 90) {
      this.outOfRange += 1;
      if (this.outOfRange === 1) {
        this.warn(
          path,
          `[${lon}, ${lat}] is outside longitude ±180 / latitude ±90 — coordinates may be swapped ([lat, lon]) or projected (e.g. meters in EPSG:3857)`
        );
      }
    }
  }

  positions(list: unknown, path: string, min: number, what: string) {
    if (!Array.isArray(list)) {
      this.error(path, `${what} must be an array of positions`);
      return;
    }
    if (list.length < min)
      this.error(
        path,
        `${what} needs at least ${min} positions (has ${list.length})`
      );
    list.forEach((p, i) => this.position(p, `${path}[${i}]`));
  }

  ring(ring: unknown, path: string) {
    this.positions(ring, path, 4, 'a polygon ring');
    if (
      Array.isArray(ring) &&
      ring.length >= 2 &&
      isPosition(ring[0]) &&
      isPosition(ring.at(-1))
    ) {
      const a = ring[0];
      const b = ring.at(-1)!;
      if (a[0] !== b[0] || a[1] !== b[1])
        this.error(
          path,
          'a polygon ring must be closed — the last position must equal the first'
        );
    }
  }

  geometry(g: unknown, path: string): void {
    if (g === null) return; // allowed for features
    if (!g || typeof g !== 'object') {
      this.error(path, 'geometry must be an object or null');
      return;
    }
    const geom = g as Record<string, unknown>;
    const type = geom.type as string;
    if (!GEOMETRY_TYPES.includes(type)) {
      this.error(path, `unknown geometry type "${String(type)}"`);
      return;
    }
    if (type === 'GeometryCollection') {
      if (!Array.isArray(geom.geometries))
        this.error(path, 'GeometryCollection needs a "geometries" array');
      else
        geom.geometries.forEach((x, i) =>
          this.geometry(x, `${path}.geometries[${i}]`)
        );
      return;
    }
    const c = geom.coordinates;
    const cp = `${path}.coordinates`;
    if (!Array.isArray(c)) {
      this.error(path, `${type} needs a "coordinates" array`);
      return;
    }
    switch (type) {
      case 'Point':
        this.position(c, cp);
        break;
      case 'MultiPoint':
        this.positions(c, cp, 0, 'MultiPoint coordinates');
        break;
      case 'LineString':
        this.positions(c, cp, 2, 'a LineString');
        break;
      case 'MultiLineString':
        c.forEach((l, i) =>
          this.positions(l, `${cp}[${i}]`, 2, 'a LineString')
        );
        break;
      case 'Polygon':
        if (!c.length) this.error(cp, 'a Polygon needs at least one ring');
        c.forEach((r, i) => this.ring(r, `${cp}[${i}]`));
        break;
      default: // MultiPolygon
        c.forEach((poly, i) => {
          if (!Array.isArray(poly))
            this.error(`${cp}[${i}]`, 'each polygon must be an array of rings');
          else poly.forEach((r, j) => this.ring(r, `${cp}[${i}][${j}]`));
        });
    }
  }

  feature(f: unknown, path: string) {
    if (
      !f ||
      typeof f !== 'object' ||
      (f as { type?: string }).type !== 'Feature'
    ) {
      this.error(path, 'expected an object with "type": "Feature"');
      return;
    }
    const feat = f as Record<string, unknown>;
    if (!('geometry' in feat))
      this.error(path, 'a Feature needs a "geometry" member (it may be null)');
    else this.geometry(feat.geometry, `${path}.geometry`);
    if (
      feat.properties !== undefined &&
      feat.properties !== null &&
      (typeof feat.properties !== 'object' || Array.isArray(feat.properties))
    ) {
      this.error(`${path}.properties`, 'properties must be an object or null');
    }
  }
}

/** Wraps a Geometry or Feature into a FeatureCollection. */
export function toFeatureCollection(
  value: unknown
): FeatureCollection | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const v = value as { type?: string };
  if (v.type === 'FeatureCollection') return value as FeatureCollection;
  if (v.type === 'Feature')
    return { type: 'FeatureCollection', features: [value as Feature] };
  if (GEOMETRY_TYPES.includes(v.type ?? '')) {
    return {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: {}, geometry: value as Geometry },
      ],
    };
  }
  return undefined;
}

function walkPositions(g: Geometry | null, fn: (p: Position) => void) {
  if (!g) return;
  if (g.type === 'GeometryCollection') {
    g.geometries.forEach((x) => walkPositions(x, fn));
    return;
  }
  const visit = (c: unknown): void => {
    if (isPosition(c)) fn(c);
    else if (Array.isArray(c)) c.forEach(visit);
  };
  visit(g.coordinates);
}

export function geoStats(fc: FeatureCollection): GeoStats {
  const types: Record<string, number> = {};
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let vertices = 0;
  fc.features.forEach((f) => {
    const t = f.geometry?.type ?? 'null geometry';
    types[t] = (types[t] ?? 0) + 1;
    walkPositions(f.geometry, ([x, y]) => {
      vertices += 1;
      minX = Math.min(minX, x!);
      minY = Math.min(minY, y!);
      maxX = Math.max(maxX, x!);
      maxY = Math.max(maxY, y!);
    });
  });
  return {
    features: fc.features.length,
    types,
    vertices,
    bbox: vertices ? [minX, minY, maxX, maxY] : undefined,
  };
}

/** Full check of GeoJSON text: JSON syntax, structure and coordinates. */
export function checkGeoJson(text: string): GeoReport {
  const parsed = parseJson(text);
  if (!parsed.ok) {
    return {
      ok: false,
      syntax: {
        message: parsed.error,
        line: parsed.at?.line,
        column: parsed.at?.column,
        position: parsed.at?.position,
      },
      errors: [],
      warnings: [],
    };
  }
  const value = parsed.value as Record<string, unknown>;
  const c = new Checker();
  const type =
    value && typeof value === 'object' ? (value.type as string) : undefined;
  if (type === 'FeatureCollection') {
    if (!Array.isArray(value.features))
      c.error('$', 'a FeatureCollection needs a "features" array');
    else value.features.forEach((f, i) => c.feature(f, `features[${i}]`));
  } else if (type === 'Feature') c.feature(value, '$');
  else if (GEOMETRY_TYPES.includes(type ?? '')) c.geometry(value, '$');
  else {
    c.error(
      '$',
      `"type" must be FeatureCollection, Feature or a geometry type${
        type ? ` (got "${type}")` : ''
      }`
    );
  }
  if (c.outOfRange > 1) {
    c.warnings[0]!.message += ` (${c.outOfRange} positions out of range)`;
  }
  const collection = c.errors.length ? undefined : toFeatureCollection(value);
  return {
    ok: c.errors.length === 0,
    errors: c.errors,
    warnings: c.warnings,
    collection,
    stats: collection ? geoStats(collection) : undefined,
  };
}

export const EMPTY_COLLECTION: FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

/** Pretty JSON for the editor; compact positions keep large files readable. */
export function formatGeoJson(value: unknown): string {
  const json = JSON.stringify(value, null, 2);
  // Put each [lon, lat] position on one line.
  return json.replace(
    /\[\s+(-?[\d.eE+-]+),\s+(-?[\d.eE+-]+)(?:,\s+(-?[\d.eE+-]+))?\s+\]/g,
    (_m, a, b, z) => (z !== undefined ? `[${a}, ${b}, ${z}]` : `[${a}, ${b}]`)
  );
}
