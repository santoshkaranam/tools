/**
 * @jest-environment node
 */
import { readFileSync } from 'fs';
import { join } from 'path';

import {
  checkGeoJson,
  formatGeoJson,
  geoStats,
  toFeatureCollection,
} from '../geojson';
import {
  crsKind,
  mercatorToLonLat,
  readGeoParquet,
  wkbToGeometry,
} from '../geoparquet';

const fixture = (name: string) => {
  const buf = readFileSync(join(__dirname, 'fixtures', name));
  return buf.buffer.slice(
    buf.byteOffset,
    buf.byteOffset + buf.byteLength
  ) as ArrayBuffer;
};

describe('GeoJSON validation', () => {
  const fc = (geometry: unknown) =>
    JSON.stringify({
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: {}, geometry }],
    });

  it('accepts valid documents of every kind', () => {
    const ok = checkGeoJson(
      JSON.stringify({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: { name: 'a' },
            geometry: { type: 'Point', coordinates: [16.37, 48.2] },
          },
          {
            type: 'Feature',
            properties: null,
            geometry: {
              type: 'LineString',
              coordinates: [
                [0, 0],
                [1, 1],
              ],
            },
          },
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [0, 0],
                  [1, 0],
                  [1, 1],
                  [0, 0],
                ],
              ],
            },
          },
          { type: 'Feature', properties: {}, geometry: null },
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'GeometryCollection',
              geometries: [{ type: 'Point', coordinates: [1, 2, 3] }],
            },
          },
        ],
      })
    );
    expect(ok.ok).toBe(true);
    expect(ok.stats).toMatchObject({
      features: 5,
      types: {
        Point: 1,
        LineString: 1,
        Polygon: 1,
        'null geometry': 1,
        GeometryCollection: 1,
      },
    });
    expect(ok.stats!.bbox).toEqual([0, 0, 16.37, 48.2]);
  });

  it('wraps bare geometries and features', () => {
    expect(
      toFeatureCollection({ type: 'Point', coordinates: [1, 2] })!.features
    ).toHaveLength(1);
    expect(
      checkGeoJson(
        '{"type":"Feature","properties":{},"geometry":{"type":"Point","coordinates":[1,2]}}'
      ).collection!.features
    ).toHaveLength(1);
  });

  it.each([
    [
      fc({
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
        ],
      }),
      'must be closed',
    ],
    [
      fc({
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [0, 0],
          ],
        ],
      }),
      'at least 4 positions',
    ],
    [fc({ type: 'LineString', coordinates: [[0, 0]] }), 'at least 2 positions'],
    [fc({ type: 'Point', coordinates: ['a', 1] }), 'array of 2–3 numbers'],
    [
      fc({ type: 'Circle', coordinates: [0, 0] }),
      'unknown geometry type "Circle"',
    ],
    [
      '{"type":"Feature","properties":[],"geometry":null}',
      'properties must be an object',
    ],
    ['{"type":"Nope"}', '"type" must be FeatureCollection'],
  ])('reports %s', (text, msg) => {
    const r = checkGeoJson(text);
    expect(r.ok).toBe(false);
    expect(r.errors.map((e) => `${e.path}: ${e.message}`).join('\n')).toContain(
      msg
    );
  });

  it('gives paths and syntax positions', () => {
    const r = checkGeoJson(fc({ type: 'LineString', coordinates: [[0, 0]] }));
    expect(r.errors[0]!.path).toBe('features[0].geometry.coordinates');
    const s = checkGeoJson(
      '{\n  "type": "FeatureCollection",\n  "features": [,]\n}'
    );
    expect(s.syntax).toMatchObject({ line: 3 });
  });

  it('warns about swapped or projected coordinates', () => {
    const r = checkGeoJson(
      fc({ type: 'Point', coordinates: [1822000, 6141000] })
    );
    expect(r.ok).toBe(true);
    expect(r.warnings[0]!.message).toMatch(/swapped .* or projected/);
  });

  it('formats positions on one line', () => {
    expect(formatGeoJson({ type: 'Point', coordinates: [16.37, 48.2] })).toBe(
      '{\n  "type": "Point",\n  "coordinates": [16.37, 48.2]\n}'
    );
    expect(geoStats({ type: 'FeatureCollection', features: [] })).toEqual({
      features: 0,
      types: {},
      vertices: 0,
      bbox: undefined,
    });
  });
});

describe('WKB', () => {
  const cases = JSON.parse(
    readFileSync(join(__dirname, 'fixtures', 'wkb.json'), 'utf8')
  ) as Record<string, { hex: string; geojson: unknown }>;

  it.each(Object.keys(cases))('decodes %s like shapely', (name) => {
    const { hex, geojson } = cases[name]!;
    const bytes = Uint8Array.from(
      hex.match(/../g)!.map((h) => parseInt(h, 16))
    );
    expect(wkbToGeometry(bytes)).toEqual(geojson);
  });
});

describe('GeoParquet', () => {
  it.each(['wkb.parquet', 'wkb-zstd.parquet', 'wkb-gzip.parquet'])(
    'reads %s (geopandas, WKB)',
    async (file) => {
      const r = await readGeoParquet(fixture(file));
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      const { collection, encoding, geometryColumn, warnings } = r.value;
      expect([encoding, geometryColumn, warnings]).toEqual([
        'WKB',
        'geometry',
        [],
      ]);
      expect(collection.features).toHaveLength(5);
      expect(collection.features[0]).toEqual({
        type: 'Feature',
        properties: { name: 'Stephansdom', visitors: 6000000, open: true },
        geometry: { type: 'Point', coordinates: [16.3738, 48.2085] },
      });
      expect(collection.features[2]!.geometry!.type).toBe('Polygon');
      expect(
        (collection.features[2]!.geometry as { coordinates: unknown[] })
          .coordinates
      ).toHaveLength(2); // with hole
      expect(collection.features[3]!.geometry!.type).toBe('MultiPolygon');
      expect(checkGeoJson(JSON.stringify(collection)).ok).toBe(true);
    }
  );

  it('reads native GeoArrow point and polygon encodings', async () => {
    const p = await readGeoParquet(fixture('native-point.parquet'));
    expect(p.ok && p.value.encoding).toBe('point');
    expect(p.ok && p.value.collection.features[0]!.geometry).toEqual({
      type: 'Point',
      coordinates: [16.3738, 48.2085],
    });
    expect(
      p.ok &&
        'index_level_0__' in (p.value.collection.features[0]!.properties ?? {})
    ).toBe(false);
    const poly = await readGeoParquet(fixture('native-polygon.parquet'));
    expect(
      poly.ok && poly.value.collection.features[0]!.geometry
    ).toMatchObject({ type: 'Polygon' });
    expect(
      poly.ok &&
        (
          poly.value.collection.features[0]!.geometry as {
            coordinates: number[][][];
          }
        ).coordinates[0]![0]
    ).toEqual([16.377, 48.204]);
  });

  it('reprojects Web Mercator back to lon/lat', async () => {
    const r = await readGeoParquet(fixture('mercator.parquet'));
    expect(r.ok && r.value.warnings[0]).toMatch(/Reprojected from EPSG:3857/);
    const c = r.ok
      ? (r.value.collection.features[0]!.geometry as { coordinates: number[] })
          .coordinates
      : [];
    expect(c[0]).toBeCloseTo(16.3738, 6);
    expect(c[1]).toBeCloseTo(48.2085, 6);
    expect(mercatorToLonLat([0, 0])).toEqual([0, 0]);
    expect(crsKind(undefined).kind).toBe('lonlat');
  });

  it('rejects non-parquet input', async () => {
    const r = await readGeoParquet(
      new TextEncoder().encode('{"type":"x"}').buffer as ArrayBuffer
    );
    expect(!r.ok && r.error).toMatch(/Not a Parquet file/);
  });
});

describe('detectTools', () => {
  it('suggests the GeoJSON editor before the JSON formatter', () => {
    // eslint-disable-next-line global-require
    const { detectTools } = require('../detect');
    expect(
      detectTools('{"type":"FeatureCollection","features":[]}').slice(0, 2)
    ).toEqual(['geojson', 'json']);
  });
});
