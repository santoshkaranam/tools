import { useMemo, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import { ErrorNote, Segmented } from '@/components/ui';
import {
  clampLatitude,
  formatLength,
  metersPerDegreeLat,
  metersPerDegreeLon,
  parseDegrees,
} from '@/lib/geo';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';

type Mode = 'deg2m' | 'm2deg';

const PRESETS = [
  { label: 'Equator', lat: 0 },
  { label: 'Singapore', lat: 1.35 },
  { label: 'Mumbai', lat: 19.08 },
  { label: 'New York', lat: 40.71 },
  { label: 'Vienna', lat: 48.21 },
  { label: 'Oslo', lat: 59.91 },
];

const fmtDeg = (d: number) =>
  `${d.toLocaleString('en', { maximumSignificantDigits: 8 })}°`;

function ResultCard({
  title,
  hint,
  value,
  copy,
  accent,
}: {
  title: string;
  hint: string;
  value: string;
  copy: string;
  accent: string;
}) {
  return (
    <div className={`rounded-xl border bg-raised/40 p-4 ${accent}`}>
      <p className="label">{title}</p>
      <p
        className="mt-1 break-all font-mono text-2xl font-bold"
        data-testid={`result-${title}`}
      >
        {value}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs text-muted">{hint}</p>
        <CopyButton value={copy} label="" />
      </div>
    </div>
  );
}

const Deg2mTool = () => {
  const [mode, setMode] = useState<Mode>('deg2m');
  const [value, setValue] = useState('0.001');
  const [latText, setLatText] = useState('0');

  useHandoff('deg2m', (v) => {
    setMode('deg2m');
    setValue(v);
  });

  const lat = parseDegrees(latText);
  const latOk = lat !== undefined && Math.abs(lat) <= 90;
  const latitude = latOk ? clampLatitude(lat) : 0;

  const num =
    mode === 'deg2m' ? parseDegrees(value) : Number(value.replace(/,/g, ''));
  const numOk =
    value.trim() !== '' && num !== undefined && Number.isFinite(num);

  useToolEvent(
    `deg2m-${mode}`,
    value.trim()
      ? { ok: numOk && latOk, latitudeBand: Math.round(latitude / 10) * 10 }
      : null
  );

  const perLat = metersPerDegreeLat(latitude);
  const perLon = metersPerDegreeLon(latitude);

  const precision = useMemo(
    () =>
      [0, 1, 2, 3, 4, 5, 6, 7].map((places) => {
        const deg = 10 ** -places;
        return { places, deg, ns: deg * perLat, ew: deg * perLon };
      }),
    [perLat, perLon]
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <div className="flex min-h-9 items-center justify-between gap-2">
            <label htmlFor="geo-value" className="label">
              {mode === 'deg2m' ? 'Degrees' : 'Meters'}
            </label>
            <Segmented
              label="Direction"
              value={mode}
              onChange={(m) => {
                setMode(m);
                setValue(m === 'deg2m' ? '0.001' : '100');
              }}
              options={[
                { value: 'deg2m', label: '° → m' },
                { value: 'm2deg', label: 'm → °' },
              ]}
            />
          </div>
          <input
            id="geo-value"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={mode === 'deg2m' ? '0.001 or 0°0\'3.6"' : '100'}
            className={`field py-3 text-lg ${
              numOk || !value ? '' : 'border-danger'
            }`}
          />
          {!numOk && value.trim() !== '' && (
            <ErrorNote>
              {mode === 'deg2m'
                ? 'Enter decimal degrees (0.001) or DMS (0°0\'3.6").'
                : 'Enter a distance in meters.'}
            </ErrorNote>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex min-h-9 items-center justify-between gap-2">
            <label htmlFor="geo-lat" className="label">
              At latitude
            </label>
            <span className="font-mono text-sm text-neon-orange">
              {fmtDeg(latitude)}
            </span>
          </div>
          <input
            id="geo-lat"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={latText}
            onChange={(e) => setLatText(e.target.value)}
            placeholder="48.2082 or 48°12'30&quot;N"
            className={`field py-3 text-lg ${latOk ? '' : 'border-danger'}`}
          />
          <input
            type="range"
            min={-90}
            max={90}
            step={0.5}
            value={latitude}
            onChange={(e) => setLatText(e.target.value)}
            aria-label="Latitude slider"
            className="w-full accent-neon-orange"
          />
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted hover:border-neon-orange hover:text-neon-orange"
                onClick={() => setLatText(String(p.lat))}
              >
                {p.label}
              </button>
            ))}
          </div>
          {!latOk && (
            <ErrorNote>Latitude must be between -90 and 90.</ErrorNote>
          )}
        </div>
      </div>

      {numOk && num !== undefined && (
        <div className="grid animate-fade-up gap-4 sm:grid-cols-2">
          {mode === 'deg2m' ? (
            <>
              <ResultCard
                title="North–South"
                hint="Along a meridian (change in latitude)"
                value={formatLength(num * perLat)}
                copy={String(num * perLat)}
                accent="border-neon-orange/50"
              />
              <ResultCard
                title="East–West"
                hint="Along this parallel (change in longitude)"
                value={formatLength(num * perLon)}
                copy={String(num * perLon)}
                accent="border-neon-cyan/50"
              />
            </>
          ) : (
            <>
              <ResultCard
                title="Latitude degrees"
                hint="Degrees to move north/south"
                value={fmtDeg(num / perLat)}
                copy={String(num / perLat)}
                accent="border-neon-orange/50"
              />
              <ResultCard
                title="Longitude degrees"
                hint={
                  perLon < 1
                    ? 'Undefined at the poles'
                    : 'Degrees to move east/west'
                }
                value={perLon < 1 ? '∞' : fmtDeg(num / perLon)}
                copy={perLon < 1 ? '' : String(num / perLon)}
                accent="border-neon-cyan/50"
              />
            </>
          )}
        </div>
      )}

      <div className="rounded-xl border border-line bg-raised/40 p-4">
        <h2 className="label">Coordinate precision at {fmtDeg(latitude)}</h2>
        <p className="mt-1 text-sm text-muted">
          How far one step in the last decimal place of a coordinate moves you.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[28rem] text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 pr-3 font-semibold">Decimals</th>
                <th className="py-2 pr-3 font-semibold">Degrees</th>
                <th className="py-2 pr-3 font-semibold">North–South</th>
                <th className="py-2 font-semibold">East–West</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {precision.map((r) => (
                <tr key={r.places} className="border-t border-line/60">
                  <td className="py-2 pr-3 text-neon-orange">{r.places}</td>
                  <td className="py-2 pr-3">{r.deg.toFixed(r.places)}</td>
                  <td className="py-2 pr-3">{formatLength(r.ns)}</td>
                  <td className="py-2">{formatLength(r.ew)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const Deg2mPage = () => (
  <ToolPage
    id="deg2m"
    title="Degrees to Meters converter — latitude-aware"
    description="Convert latitude/longitude degrees to meters and meters to degrees at any latitude using the WGS84 ellipsoid. Includes a coordinate precision table."
    about={
      <>
        <h2>Why does latitude matter?</h2>
        <p>
          One degree of <strong>latitude</strong> is always about 111 km (110.6
          km at the equator, 111.7 km at the poles). One degree of{' '}
          <strong>longitude</strong> shrinks as meridians converge: 111.3 km at
          the equator, 78.8 km at 45°, 55.8 km at 60° and zero at the poles. Set
          the latitude of your area to get correct east–west distances.
        </p>
        <h2>Formula</h2>
        <pre>
          <code>{`m per ° lat = 111132.92 − 559.82·cos 2φ + 1.175·cos 4φ − 0.0023·cos 6φ
m per ° lon = 111412.84·cos φ − 93.5·cos 3φ + 0.118·cos 5φ`}</code>
        </pre>
        <p>
          These series approximate the WGS84 ellipsoid to within a centimetre
          and are ideal for small distances, bounding boxes and choosing
          coordinate precision. For long distances between two points, use a
          geodesic (Vincenty / Karney) calculation instead.
        </p>
        <h2>How many decimals do I need?</h2>
        <p>
          5 decimal places (~1.1 m) is plenty for most apps; 6 (~11 cm) for
          surveying-grade GPS. More digits than that are noise.
        </p>
      </>
    }
  >
    <Deg2mTool />
  </ToolPage>
);

export default Deg2mPage;
