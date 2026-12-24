import {
  ArrowDownTrayIcon,
  ArrowsPointingInIcon,
  CheckIcon,
  DocumentArrowUpIcon,
  ExclamationTriangleIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import type { FeatureCollection } from 'geojson';
import dynamic from 'next/dynamic';
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { CopyButton } from '@/components/CopyButton';
import type { MapApi } from '@/components/GeoJsonMap';
import { ToolPage } from '@/components/ToolPage';
import { Badge, ErrorNote, Toggle } from '@/components/ui';
import { sizeBucket, track } from '@/lib/analytics';
import { checkGeoJson, EMPTY_COLLECTION, formatGeoJson } from '@/lib/geojson';
import { readGeoParquet } from '@/lib/geoparquet';
import { saveBlob } from '@/lib/imageDownload';
import { useTheme } from '@/lib/theme';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';

// Leaflet needs `window`: load the map only in the browser.
const GeoJsonMap = dynamic(() => import('@/components/GeoJsonMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-muted">
      Loading map…
    </div>
  ),
});

const SAMPLE: FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        name: 'Stephansdom',
        kind: 'cathedral',
        'marker-color': '#00f0ff',
      },
      geometry: { type: 'Point', coordinates: [16.37338, 48.20849] },
    },
    {
      type: 'Feature',
      properties: {
        name: 'Albertina',
        kind: 'museum',
        'marker-color': '#00f0ff',
      },
      geometry: { type: 'Point', coordinates: [16.36826, 48.20457] },
    },
    {
      type: 'Feature',
      properties: {
        name: 'Walk: Stephansplatz → Stadtpark',
        stroke: '#faff00',
        'stroke-width': 4,
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [16.37338, 48.20849],
          [16.3757, 48.2067],
          [16.3784, 48.2052],
          [16.3797, 48.2046],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {
        name: 'Stadtpark',
        area_ha: 6.5,
        fill: '#39ff14',
        stroke: '#39ff14',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [16.3778, 48.2061],
            [16.3818, 48.2037],
            [16.3843, 48.2011],
            [16.3812, 48.2002],
            [16.3772, 48.2036],
            [16.3778, 48.2061],
          ],
        ],
      },
    },
  ],
};

const MAX_TEXT_EDIT = 3_000_000; // characters; bigger files are view/map-edit only

const GeoJsonTool = () => {
  const theme = useTheme();
  const [text, setText] = useState('');
  const [mapData, setMapData] = useState<FeatureCollection>(EMPTY_COLLECTION);
  const [revision, setRevision] = useState(0);
  const [fitOnChange, setFitOnChange] = useState(true);
  const [darkTiles, setDarkTiles] = useState(true);
  const [notice, setNotice] = useState<{
    tone: 'info' | 'error';
    text: string;
    details?: string[];
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const fromMap = useRef(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mapApi = useRef<MapApi | null>(null);

  useEffect(() => {
    if (theme) setDarkTiles(theme === 'dark');
  }, [theme]);

  const deferred = useDeferredValue(text);
  const report = useMemo(
    () => (deferred.trim() ? checkGeoJson(deferred) : undefined),
    [deferred]
  );

  /** Push a collection to the map (rebuilds layers). */
  const showOnMap = useCallback((fc: FeatureCollection, fit: boolean) => {
    setMapData(fc);
    setFitOnChange(fit);
    setRevision((r) => r + 1);
  }, []);

  // Text edits → map (debounced via useDeferredValue + this effect).
  useEffect(() => {
    if (fromMap.current) {
      fromMap.current = false; // text came from the map: don't rebuild it
      return;
    }
    if (report?.ok && report.collection) {
      showOnMap(report.collection, mapData.features.length === 0);
    } else if (!deferred.trim()) {
      showOnMap(EMPTY_COLLECTION, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report]);

  const loadCollection = (
    fc: FeatureCollection,
    info?: { text: string; details?: string[] }
  ) => {
    fromMap.current = true;
    setText(formatGeoJson(fc));
    showOnMap(fc, true);
    setNotice(info ? { tone: 'info', ...info } : null);
  };

  useHandoff('geojson', (v) => {
    setText(v);
    setFitOnChange(true);
  });

  const onMapChange = useCallback((fc: FeatureCollection) => {
    fromMap.current = true;
    setText(formatGeoJson(fc));
    setMapData(fc);
  }, []);

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setNotice(null);
    try {
      const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
      const isParquet =
        String.fromCharCode(...head) === 'PAR1' ||
        /\.(geo)?parquet$/i.test(file.name);
      if (isParquet) {
        const r = await readGeoParquet(await file.arrayBuffer());
        track('geojson-import', {
          format: 'geoparquet',
          ok: r.ok,
          features: r.ok ? sizeBucket(r.value.rows) : undefined,
        });
        if (!r.ok) {
          setNotice({ tone: 'error', text: r.error });
          return;
        }
        const { rows, encoding, crs, geometryColumn, warnings } = r.value;
        loadCollection(r.value.collection, {
          text: `Loaded ${file.name}: ${rows.toLocaleString(
            'en'
          )} features from column "${geometryColumn}" (${encoding}, ${crs}).`,
          details: warnings,
        });
        return;
      }
      const content = await file.text();
      const check = checkGeoJson(content);
      track('geojson-import', {
        format: 'geojson',
        ok: check.ok,
        features: check.stats ? sizeBucket(check.stats.features) : undefined,
      });
      setText(content);
      setFitOnChange(true);
      if (check.ok && check.collection) {
        fromMap.current = true;
        showOnMap(check.collection, true);
        setNotice({
          tone: 'info',
          text: `Loaded ${
            file.name
          }: ${check.collection.features.length.toLocaleString(
            'en'
          )} features.`,
        });
      }
    } catch (e) {
      setNotice({
        tone: 'error',
        text: `Could not read ${file.name}: ${(e as Error).message}`,
      });
    } finally {
      setBusy(false);
    }
  };

  const jumpTo = (position?: number) => {
    const el = textRef.current;
    if (!el || position === undefined) return;
    el.focus();
    el.setSelectionRange(position, position + 1);
  };

  const download = () => {
    const fc = report?.ok && report.collection ? report.collection : mapData;
    saveBlob(
      new Blob([JSON.stringify(fc, null, 2)], { type: 'application/geo+json' }),
      'features.geojson'
    );
    track('geojson-download', { features: sizeBucket(fc.features.length) });
  };

  const stats = report?.stats;
  useToolEvent(
    'geojson-edit',
    report
      ? {
          ok: report.ok,
          features: stats ? sizeBucket(stats.features) : undefined,
          warnings: report.warnings.length || undefined,
        }
      : null,
    2500
  );
  const tooBig = text.length > MAX_TEXT_EDIT;

  return (
    <div
      className="relative"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        importFile(e.dataTransfer.files[0]);
      }}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-[1000] flex items-center justify-center rounded-xl border-2 border-dashed border-neon-lime bg-bg/80 text-lg font-semibold text-neon-lime">
          Drop a .geojson or .parquet file
        </div>
      )}
      <div className="grid gap-3 lg:h-[78vh] lg:min-h-[560px] lg:grid-cols-[3fr_7fr]">
        {/* Editor — 30% */}
        <div className="flex min-h-0 min-w-0 flex-col gap-2" data-track="off">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              className="btn"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              data-testid="geo-import"
            >
              <DocumentArrowUpIcon className="size-4" aria-hidden="true" />
              {busy ? 'Reading…' : 'Import'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".geojson,.json,.parquet,.geoparquet,application/geo+json,application/json"
              className="sr-only"
              aria-label="Import GeoJSON or GeoParquet file"
              data-testid="geo-file"
              onChange={(e) => {
                importFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className="btn"
              onClick={() => loadCollection(SAMPLE)}
            >
              Sample
            </button>
            <button
              type="button"
              className="btn"
              disabled={!report?.ok}
              onClick={() =>
                report?.collection && setText(formatGeoJson(report.collection))
              }
            >
              Format
            </button>
            <button
              type="button"
              className="btn"
              title="Zoom to data"
              aria-label="Zoom to data"
              onClick={() => mapApi.current?.fit()}
            >
              <ArrowsPointingInIcon className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn"
              title="Download .geojson"
              aria-label="Download .geojson"
              onClick={download}
              disabled={!text.trim()}
              data-testid="geo-download"
            >
              <ArrowDownTrayIcon className="size-4" aria-hidden="true" />
            </button>
            <CopyButton value={text} label="" />
            <button
              type="button"
              className="btn"
              aria-label="Clear"
              onClick={() => {
                setText('');
                setNotice(null);
                showOnMap(EMPTY_COLLECTION, false);
              }}
              disabled={!text}
            >
              <TrashIcon className="size-4" aria-hidden="true" />
            </button>
          </div>
          <label htmlFor="geo-text" className="sr-only">
            GeoJSON
          </label>
          <textarea
            id="geo-text"
            ref={textRef}
            value={
              tooBig
                ? `${text.slice(0, 200000)}\n\n… (${(text.length / 1e6).toFixed(
                    1
                  )} MB — preview truncated; edit on the map or download)`
                : text
            }
            readOnly={tooBig}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            placeholder={
              'Paste GeoJSON, import a .geojson / .parquet file,\nor draw on the map →'
            }
            className={`field min-h-72 flex-1 resize-none text-xs leading-relaxed lg:min-h-0 ${
              report && !report.ok ? 'border-danger' : ''
            }`}
          />
          <div
            className="max-h-44 space-y-1.5 overflow-y-auto text-xs"
            data-testid="geo-status"
            aria-live="polite"
          >
            {notice && (
              <div
                className={`rounded-lg border px-2.5 py-1.5 ${
                  notice.tone === 'error'
                    ? 'border-danger/40 bg-danger/10 text-danger'
                    : 'border-neon-cyan/40 bg-neon-cyan/5 text-fg'
                }`}
                data-testid="geo-notice"
              >
                {notice.text}
                {notice.details?.map((d) => (
                  <p key={d} className="mt-0.5 text-neon-yellow">
                    {d}
                  </p>
                ))}
              </div>
            )}
            {report?.syntax && (
              <ErrorNote>
                {report.syntax.line && (
                  <button
                    type="button"
                    className="mr-1 font-mono font-semibold underline"
                    onClick={() => jumpTo(report.syntax?.position)}
                  >
                    Line {report.syntax.line}, col {report.syntax.column}:
                  </button>
                )}
                {report.syntax.message}
              </ErrorNote>
            )}
            {report && !report.syntax && !report.ok && (
              <div
                className="rounded-lg border border-danger/40 bg-danger/10 px-2.5 py-1.5 text-danger"
                role="alert"
              >
                <p className="font-semibold">
                  Invalid GeoJSON ({report.errors.length} issue
                  {report.errors.length === 1 ? '' : 's'})
                </p>
                <ul className="mt-1 space-y-0.5">
                  {report.errors.slice(0, 8).map((e) => (
                    <li key={e.path + e.message}>
                      <code className="font-mono">{e.path}</code>: {e.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {report?.ok && stats && (
              <div
                className="flex flex-wrap items-center gap-1.5"
                data-testid="geo-stats"
              >
                <Badge tone="lime">
                  <CheckIcon className="size-3.5" aria-hidden="true" /> Valid ·{' '}
                  {stats.features} feature{stats.features === 1 ? '' : 's'}
                </Badge>
                {Object.entries(stats.types).map(([t, n]) => (
                  <Badge key={t} tone="cyan">
                    {n} {t}
                  </Badge>
                ))}
                {stats.bbox && (
                  <span className="font-mono text-muted">
                    bbox {stats.bbox.map((n) => n.toFixed(4)).join(', ')}
                  </span>
                )}
              </div>
            )}
            {report?.warnings.map((w) => (
              <p key={w.path} className="flex gap-1 text-neon-yellow">
                <ExclamationTriangleIcon
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  <code className="font-mono">{w.path}</code>: {w.message}
                </span>
              </p>
            ))}
          </div>
        </div>

        {/* Map — 70% */}
        <div className="relative h-[65vh] min-h-[420px] overflow-hidden rounded-xl border border-line lg:h-auto">
          <GeoJsonMap
            data={mapData}
            revision={revision}
            fitOnChange={fitOnChange}
            onChange={onMapChange}
            darkTiles={darkTiles}
            onReady={(api) => {
              mapApi.current = api;
            }}
          />
          <div className="absolute bottom-2 right-2 z-[500] rounded-lg border border-line bg-surface/90 px-2.5 py-1">
            <Toggle checked={darkTiles} onChange={setDarkTiles}>
              Dark map
            </Toggle>
          </div>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted">
        Draw with the toolbar on the map (point, line, polygon, rectangle), then
        edit vertices, drag, cut or delete. Data stays in your browser; map
        tiles © OpenStreetMap contributors.
      </p>
    </div>
  );
};

const GeoJsonPage = () => (
  <ToolPage
    id="geojson"
    wide
    about={
      <>
        <h2>GeoJSON essentials</h2>
        <ul>
          <li>
            Coordinates are <code>[longitude, latitude]</code> in WGS 84 —
            longitude first.
          </li>
          <li>
            A <code>FeatureCollection</code> holds <code>Feature</code>s; each
            has a <code>geometry</code> (Point, LineString, Polygon, Multi*,
            GeometryCollection or null) and <code>properties</code>.
          </li>
          <li>
            Polygon rings must be closed: the last position repeats the first.
          </li>
        </ul>
        <h2>Styling features</h2>
        <p>
          Properties from the simplestyle spec are honoured on the map:{' '}
          <code>stroke</code>, <code>stroke-width</code>,{' '}
          <code>stroke-opacity</code>, <code>fill</code>,{' '}
          <code>fill-opacity</code> and <code>marker-color</code>.
        </p>
        <h2>GeoParquet support</h2>
        <p>
          GeoParquet files written by GeoPandas, GDAL/OGR, DuckDB or Apache
          Sedona open directly: WKB and native GeoArrow geometry encodings,
          Snappy, Zstd, Gzip, Brotli and LZ4 compression. Web Mercator
          (EPSG:3857) data is reprojected to longitude/latitude; other projected
          CRSs are flagged.
        </p>
      </>
    }
  >
    <GeoJsonTool />
  </ToolPage>
);

export default GeoJsonPage;
