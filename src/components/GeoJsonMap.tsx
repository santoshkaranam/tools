/**
 * Leaflet + OpenStreetMap map with Geoman drawing/editing tools.
 * Client-only: imported with next/dynamic({ ssr: false }).
 *
 * Sync model:
 *  - `revision` changes when the GeoJSON came from outside (text, import,
 *    sample): layers are rebuilt and the view is fitted.
 *  - Drawing/editing on the map calls `onChange` with the new collection;
 *    the parent updates the text without bumping `revision`, so the map
 *    isn't rebuilt under the user's cursor.
 */
import 'leaflet/dist/leaflet.css';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';

import type { Feature, FeatureCollection } from 'geojson';
import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';

// Geoman extends the global `L`; expose Leaflet before loading it (below).
if (typeof window !== 'undefined') (window as unknown as { L: typeof L }).L = L;

export type MapApi = { fit: () => void };

type Props = {
  data: FeatureCollection;
  revision: number;
  /** Fit the view when the revision changes (imports, samples). */
  fitOnChange: boolean;
  onChange: (fc: FeatureCollection) => void;
  darkTiles: boolean;
  /** Receives map actions (e.g. zoom to data) once the map exists. */
  onReady?: (api: MapApi) => void;
};

const NEON = '#ff2ec4';
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** simplestyle-spec colors (stroke, fill, marker-color…) with neon defaults. */
function styleFor(feature?: Feature): L.PathOptions {
  const p = (feature?.properties ?? {}) as Record<string, unknown>;
  const str = (k: string) =>
    typeof p[k] === 'string' ? (p[k] as string) : undefined;
  const num = (k: string) =>
    typeof p[k] === 'number' ? (p[k] as number) : undefined;
  return {
    color: str('stroke') ?? NEON,
    weight: num('stroke-width') ?? 3,
    opacity: num('stroke-opacity') ?? 1,
    fillColor: str('fill') ?? str('marker-color') ?? NEON,
    fillOpacity: num('fill-opacity') ?? 0.25,
  };
}

function popupHtml(feature: Feature): string {
  const props = feature.properties ?? {};
  const rows = Object.entries(props)
    .slice(0, 30)
    .map(
      ([k, v]) =>
        `<tr><th>${esc(k)}</th><td>${esc(
          typeof v === 'object' ? JSON.stringify(v) : String(v)
        )}</td></tr>`
    )
    .join('');
  return `<div class="geo-popup"><strong>${esc(
    feature.geometry?.type ?? 'Feature'
  )}</strong>${rows ? `<table>${rows}</table>` : '<p>No properties</p>'}</div>`;
}

export default function GeoJsonMap({
  data,
  revision,
  fitOnChange,
  onChange,
  darkTiles,
  onReady,
}: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.GeoJSON | null>(null);
  const nullFeatures = useRef<Feature[]>([]);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [ready, setReady] = useState(false);

  // Load the drawing plugin once Leaflet is global.
  useEffect(() => {
    import('@geoman-io/leaflet-geoman-free').then(() => setReady(true));
  }, []);

  // Create the map once (after the plugin is ready).
  useEffect(() => {
    if (!ready || !el.current) return undefined;
    const map = L.map(el.current, {
      zoomControl: true,
      worldCopyJump: true,
    }).setView([30, 10], 2);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    const group = L.geoJSON(undefined, {
      style: (f) => styleFor(f as Feature),
      pointToLayer: (f, latlng) =>
        L.circleMarker(latlng, {
          ...styleFor(f as Feature),
          radius: 7,
          fillOpacity: 0.85,
        }),
      onEachFeature: (f, layer) => layer.bindPopup(popupHtml(f as Feature)),
    }).addTo(map);

    const emit = () => {
      const fc = group.toGeoJSON(
        false as unknown as number
      ) as FeatureCollection;
      fc.features.push(...nullFeatures.current);
      onChangeRef.current(fc);
    };

    map.pm.addControls({
      position: 'topleft',
      drawMarker: false, // circle markers avoid bundler icon issues
      drawCircleMarker: true,
      drawPolyline: true,
      drawRectangle: true,
      drawPolygon: true,
      drawCircle: false,
      drawText: false,
      editMode: true,
      dragMode: true,
      cutPolygon: true,
      removalMode: true,
      rotateMode: false,
    });
    map.pm.setGlobalOptions({
      layerGroup: group,
      pathOptions: {
        color: NEON,
        fillColor: NEON,
        fillOpacity: 0.25,
        weight: 3,
      },
      templineStyle: { color: '#00f0ff' },
      hintlineStyle: { color: '#00f0ff', dashArray: '5,5' },
      markerStyle: {},
    } as L.PM.GlobalOptions);

    map.on('pm:create', (e) => {
      const layer = e.layer as L.Layer & { feature?: Feature };
      layer.feature = {
        type: 'Feature',
        properties: {},
        geometry: null as never,
      };
      if ('setStyle' in layer) (layer as L.Path).setStyle(styleFor());
      emit();
    });
    map.on('pm:remove', emit);
    map.on('pm:cut', emit);
    // Edits and drags fire on the layers; listen at the group level.
    group.on('pm:edit pm:dragend', emit);

    // Live cursor coordinates.
    const coords = new L.Control({ position: 'bottomleft' });
    coords.onAdd = () => {
      const div = L.DomUtil.create('div', 'geo-coords');
      div.textContent = 'lon, lat';
      map.on('mousemove', (ev: L.LeafletMouseEvent) => {
        div.textContent = `${ev.latlng.lng.toFixed(5)}, ${ev.latlng.lat.toFixed(
          5
        )}`;
      });
      return div;
    };
    coords.addTo(map);

    mapRef.current = map;
    groupRef.current = group;
    const fit = () => {
      const b = group.getBounds();
      if (b.isValid()) map.fitBounds(b, { padding: [24, 24], maxZoom: 17 });
    };
    onReady?.({ fit });

    // Keep the map sized to its container (layout changes, resizes).
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      groupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Rebuild layers when the data changed from outside the map.
  useEffect(() => {
    const group = groupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();
    nullFeatures.current = data.features.filter((f) => !f.geometry);
    const drawable = {
      ...data,
      features: data.features.filter((f) => f.geometry),
    };
    try {
      group.addData(drawable);
    } catch {
      // Invalid coordinates are reported by the validator; skip drawing.
    }
    if (fitOnChange) {
      const b = group.getBounds();
      if (b.isValid()) map.fitBounds(b, { padding: [24, 24], maxZoom: 17 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, ready]);

  return (
    <div
      ref={el}
      className={`geo-map size-full ${darkTiles ? 'geo-map-dark' : ''}`}
      role="application"
      aria-label="Map: draw and edit GeoJSON features"
      data-testid="geo-map"
    />
  );
}
