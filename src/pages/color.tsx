import {
  ArrowPathIcon,
  CheckIcon,
  EyeDropperIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { copyText, CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import { Badge, ErrorNote, Segmented } from '@/components/ui';
import type { ColorFormat, Harmony, RGB, Swatch } from '@/lib/color';
import {
  contrastRatio,
  formatColor,
  formatHsl,
  formatHsv,
  formatOklch,
  formatRgb,
  harmony,
  HARMONIES,
  hexToRgb,
  nearestCssName,
  nearestTailwind,
  PALETTES,
  parseColor,
  randomColor,
  readableOn,
  shades,
  toCssVars,
  toHex,
  wcagRating,
} from '@/lib/color';
import { useHandoff } from '@/lib/useHandoff';

type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };

const START = hexToRgb('#ff2ec4');

const RATING_TONE = {
  AAA: 'lime',
  AA: 'lime',
  'AA Large': 'yellow',
  Fail: 'danger',
} as const;

/**
 * Small "Copied #ff2ec4" toast, announced to screen readers. Rendered in a
 * portal: the tool card uses backdrop-blur, which would otherwise make
 * position: fixed relative to the card instead of the viewport.
 */
function useToast() {
  const [msg, setMsg] = useState('');
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((text: string) => {
    setMsg(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(''), 1600);
  }, []);
  const toastEl = (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
    >
      {msg && (
        <p
          data-testid="color-toast"
          className="flex animate-fade-up items-center gap-2 rounded-full border border-neon-lime/50 bg-surface px-4 py-2 font-mono text-sm text-fg shadow-glow-lime"
        >
          <CheckIcon className="size-4 text-neon-lime" aria-hidden="true" />
          {msg}
        </p>
      )}
    </div>
  );
  const node = mounted ? createPortal(toastEl, document.body) : null;
  return { show, node };
}

/** One clickable color. Click selects, double-click copies. */
function SwatchButton({
  swatch,
  selected,
  onSelect,
  onCopy,
  className = '',
  children,
}: {
  swatch: Swatch;
  selected: boolean;
  onSelect: (hex: string) => void;
  onCopy: (hex: string) => void;
  className?: string;
  children?: React.ReactNode;
}) {
  const rgb = hexToRgb(swatch.hex);
  return (
    <button
      type="button"
      title={`${swatch.name}\n${swatch.hex}\n${formatRgb(
        rgb
      )}\nClick to select · double-click to copy`}
      aria-label={`${swatch.name} ${swatch.hex}`}
      aria-pressed={selected}
      data-hex={swatch.hex}
      onClick={() => onSelect(swatch.hex)}
      onDoubleClick={() => onCopy(swatch.hex)}
      className={`relative transition hover:z-10 hover:scale-110 focus-visible:z-10 ${
        selected
          ? 'z-10 scale-110 ring-2 ring-fg ring-offset-2 ring-offset-bg'
          : ''
      } ${className}`}
      style={{ backgroundColor: swatch.hex, color: readableOn(rgb) }}
    >
      {children}
    </button>
  );
}

function ValueRow({
  label,
  value,
  onCopy,
}: {
  label: string;
  value: string;
  onCopy: (v: string) => void;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-line/60 py-2 last:border-0">
      <span className="w-16 shrink-0 text-xs font-semibold uppercase tracking-wider text-muted sm:w-20">
        {label}
      </span>
      {/* Double-click to copy, like the swatches */}
      <span
        className="min-w-0 flex-1 cursor-copy select-all break-words font-mono text-sm"
        onDoubleClick={() => onCopy(value)}
        title="Double-click to copy"
        data-testid={`value-${label.toLowerCase()}`}
      >
        {value}
      </span>
      <CopyButton value={value} label="" />
    </div>
  );
}

const ColorTool = () => {
  const [rgb, setRgb] = useState<RGB>(START);
  const [text, setText] = useState(toHex(START));
  const [copyFormat, setCopyFormat] = useState<ColorFormat>('hex');
  const [paletteId, setPaletteId] = useState('tailwind');
  const [harmonyKind, setHarmonyKind] = useState<Harmony>('complementary');
  const [filter, setFilter] = useState('');
  const [EyeDropper, setEyeDropper] = useState<EyeDropperCtor | null>(null);
  const toast = useToast();

  const hex = toHex(rgb);
  const parsed = useMemo(() => parseColor(text), [text]);

  const select = useCallback((value: RGB | string) => {
    const next = typeof value === 'string' ? hexToRgb(value) : value;
    setRgb(next);
    setText(toHex(next));
  }, []);

  const copy = useCallback(
    async (value: string, raw = false) => {
      const out = raw ? value : formatColor(hexToRgb(value), copyFormat);
      if (await copyText(out)) toast.show(`Copied ${out}`);
    },
    [copyFormat, toast]
  );

  // Initial color from ?c=ff2ec4 (shareable links) and EyeDropper support.
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get('c');
    if (c) {
      const r = parseColor(c);
      if (r.ok) select(r.value);
    }
    const w = window as unknown as { EyeDropper?: EyeDropperCtor };
    if (w.EyeDropper) setEyeDropper(() => w.EyeDropper!);
  }, [select]);

  useHandoff('color', (v) => {
    const r = parseColor(v);
    if (r.ok) select(r.value);
    else setText(v);
  });

  // Keep the URL shareable without adding history entries.
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('c', hex.slice(1));
    window.history.replaceState(window.history.state, '', url);
  }, [hex]);

  const shadeList = useMemo(() => shades(rgb), [rgb]);
  const harmonyList = useMemo(
    () => harmony(rgb, harmonyKind),
    [rgb, harmonyKind]
  );
  const tw = useMemo(() => nearestTailwind(rgb), [rgb]);
  const css = useMemo(() => nearestCssName(rgb), [rgb]);
  const onWhite = contrastRatio(rgb, { r: 255, g: 255, b: 255 });
  const onBlack = contrastRatio(rgb, { r: 0, g: 0, b: 0 });
  const fg = readableOn(rgb);

  const palette = PALETTES.find((p) => p.id === paletteId)!;
  const q = filter.trim().toLowerCase();
  const groups = q
    ? palette.groups
        .map((g) => ({
          ...g,
          swatches: g.swatches.filter(
            (s) =>
              s.name.toLowerCase().includes(q) ||
              s.hex.includes(q.replace('#', ''))
          ),
        }))
        .filter((g) => g.swatches.length)
    : palette.groups;

  return (
    <div className="space-y-8">
      {toast.node}

      {/* Picker + values */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="space-y-3">
          <button
            type="button"
            onDoubleClick={() => copy(hex)}
            title="Double-click to copy"
            aria-label={`Selected color ${hex}. Double-click to copy.`}
            data-testid="color-preview"
            className="flex h-44 w-full flex-col items-start justify-end rounded-2xl border border-line p-4 text-left shadow-lg transition"
            style={{
              backgroundColor: hex,
              color: fg,
              boxShadow: `0 0 48px -12px ${hex}`,
            }}
          >
            <span className="font-mono text-2xl font-bold">{hex}</span>
            <span className="font-mono text-sm opacity-80">
              {formatRgb(rgb)}
            </span>
          </button>

          <div className="flex gap-2">
            <label className="relative size-11 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-line">
              <span className="sr-only">Open color picker</span>
              <input
                type="color"
                value={hex}
                onChange={(e) => select(e.target.value)}
                className="absolute -inset-2 size-16 cursor-pointer"
                data-testid="native-picker"
              />
            </label>
            <label htmlFor="color-input" className="sr-only">
              Color value
            </label>
            <input
              id="color-input"
              value={text}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => {
                setText(e.target.value);
                const r = parseColor(e.target.value);
                if (r.ok) setRgb(r.value);
              }}
              placeholder="#ff2ec4, rgb(…), hsl(…), hotpink"
              className={`field min-w-0 flex-1 py-2.5 ${
                parsed.ok ? '' : 'border-danger'
              }`}
            />
            {EyeDropper && (
              <button
                type="button"
                className="btn px-3"
                title="Pick a color from your screen"
                aria-label="Pick a color from your screen"
                onClick={async () => {
                  try {
                    const res = await new EyeDropper().open();
                    select(res.sRGBHex);
                  } catch {
                    // User cancelled.
                  }
                }}
              >
                <EyeDropperIcon className="size-5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="btn px-3"
              onClick={() => select(randomColor())}
              title="Random color"
              aria-label="Random color"
            >
              <ArrowPathIcon className="size-5" aria-hidden="true" />
            </button>
          </div>
          {!parsed.ok && text.trim() && <ErrorNote>{parsed.error}</ErrorNote>}

          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'On white', bg: '#ffffff', ratio: onWhite },
              { label: 'On black', bg: '#000000', ratio: onBlack },
            ].map((c) => {
              const rating = wcagRating(c.ratio);
              return (
                <div
                  key={c.label}
                  className="overflow-hidden rounded-xl border border-line"
                >
                  <div
                    className="px-3 py-2.5"
                    style={{ backgroundColor: c.bg, color: hex }}
                  >
                    <p className="text-lg font-bold leading-tight">Aa Text</p>
                    <p className="text-xs">The quick brown fox</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-raised px-3 py-1.5 text-xs">
                    <span className="text-muted">
                      {c.label}{' '}
                      <span className="font-mono text-fg">
                        {c.ratio.toFixed(2)}:1
                      </span>
                    </span>
                    <Badge tone={RATING_TONE[rating]}>{rating}</Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-line bg-raised/40 px-4 py-2">
          <ValueRow label="HEX" value={hex} onCopy={(v) => copy(v, true)} />
          <ValueRow
            label="RGB"
            value={formatRgb(rgb)}
            onCopy={(v) => copy(v, true)}
          />
          <ValueRow
            label="HSL"
            value={formatHsl(rgb)}
            onCopy={(v) => copy(v, true)}
          />
          <ValueRow
            label="HSV"
            value={formatHsv(rgb)}
            onCopy={(v) => copy(v, true)}
          />
          <ValueRow
            label="OKLCH"
            value={formatOklch(rgb)}
            onCopy={(v) => copy(v, true)}
          />
          <ValueRow
            label="CSS var"
            value={`--color-primary: ${hex};`}
            onCopy={(v) => copy(v, true)}
          />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm">
            <button
              type="button"
              className="inline-flex items-center gap-2 hover:text-neon-cyan"
              onClick={() => select(tw.hex)}
              title={`Select ${tw.name} (${tw.hex})`}
            >
              <span
                className="size-4 rounded border border-line"
                style={{ backgroundColor: tw.hex }}
              />
              <span className="text-muted">Tailwind</span>
              <span className="font-mono">
                {tw.distance < 0.002 ? '' : '≈ '}
                {tw.name}
              </span>
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-2 hover:text-neon-cyan"
              onClick={() => select(css.hex)}
              title={`Select ${css.name} (${css.hex})`}
            >
              <span
                className="size-4 rounded border border-line"
                style={{ backgroundColor: css.hex }}
              />
              <span className="text-muted">CSS name</span>
              <span className="font-mono">
                {css.distance < 0.002 ? '' : '≈ '}
                {css.name}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Generated: shades + harmonies */}
      <div className="grid gap-6 xl:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="label">Shades (50–950)</h2>
            <CopyButton
              value={toCssVars(shadeList, 'brand')}
              label="Copy CSS vars"
            />
          </div>
          <div className="grid grid-cols-11 overflow-hidden rounded-xl border border-line">
            {shadeList.map((s) => (
              <SwatchButton
                key={s.name}
                swatch={{ name: `brand-${s.name}`, hex: s.hex }}
                selected={s.hex === hex}
                onSelect={select}
                onCopy={copy}
                className="flex h-20 flex-col items-center justify-end pb-1.5 text-[10px] font-semibold hover:scale-100 hover:brightness-110"
              >
                {s.name}
              </SwatchButton>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="label">Harmony</h2>
            <label htmlFor="harmony" className="sr-only">
              Harmony type
            </label>
            <select
              id="harmony"
              value={harmonyKind}
              onChange={(e) => setHarmonyKind(e.target.value as Harmony)}
              className="field w-auto py-1.5 font-sans"
            >
              {HARMONIES.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label}
                </option>
              ))}
            </select>
          </div>
          <div
            className="grid overflow-hidden rounded-xl border border-line"
            style={{
              gridTemplateColumns: `repeat(${harmonyList.length}, minmax(0, 1fr))`,
            }}
          >
            {harmonyList.map((s) => (
              <SwatchButton
                key={s.name}
                swatch={s}
                selected={s.hex === hex}
                onSelect={select}
                onCopy={copy}
                className="flex h-20 flex-col items-center justify-end pb-1.5 font-mono text-[10px] font-semibold hover:scale-100 hover:brightness-110"
              >
                {s.hex}
              </SwatchButton>
            ))}
          </div>
        </div>
      </div>

      {/* Palette browser */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Browse palettes</h2>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <span>Double-click copies</span>
            <Segmented
              label="Copy format"
              value={copyFormat}
              onChange={setCopyFormat}
              options={[
                { value: 'hex', label: 'HEX' },
                { value: 'rgb', label: 'RGB' },
                { value: 'hsl', label: 'HSL' },
              ]}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="max-w-full overflow-x-auto">
            <Segmented
              label="Palette"
              value={paletteId}
              onChange={(id) => {
                setPaletteId(id);
                setFilter('');
              }}
              options={PALETTES.map((p) => ({ value: p.id, label: p.label }))}
            />
          </div>
          {!palette.compact && (
            <div className="relative min-w-48 flex-1 sm:max-w-xs">
              <MagnifyingGlassIcon
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <label htmlFor="palette-filter" className="sr-only">
                Filter colors
              </label>
              <input
                id="palette-filter"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter by name or hex…"
                className="field py-2 pl-9 font-sans"
              />
            </div>
          )}
        </div>
        <p className="text-sm text-muted">
          Click a color to select it · double-click to copy its{' '}
          <span className="font-mono text-fg">{copyFormat.toUpperCase()}</span>{' '}
          value · hover for details.
        </p>

        <div
          className="rounded-xl border border-line bg-raised/30 p-3 sm:p-4"
          data-testid="palette"
        >
          {groups.length === 0 && (
            <p className="text-sm text-muted">No colors match “{filter}”.</p>
          )}

          {palette.compact && (
            <div className="space-y-0 overflow-hidden rounded-lg">
              {groups.map((g, i) => (
                <div
                  // eslint-disable-next-line react/no-array-index-key
                  key={i}
                  className="grid"
                  style={{
                    gridTemplateColumns: `repeat(${g.swatches.length}, minmax(0, 1fr))`,
                  }}
                >
                  {g.swatches.map((s) => (
                    <SwatchButton
                      key={s.hex + s.name}
                      swatch={s}
                      selected={s.hex === hex}
                      onSelect={select}
                      onCopy={copy}
                      className="h-6 sm:h-8"
                    />
                  ))}
                </div>
              ))}
            </div>
          )}

          {paletteId === 'tailwind' && (
            <div className="space-y-1.5 overflow-x-auto">
              <div className="grid min-w-[36rem] grid-cols-[5rem_repeat(11,minmax(0,1fr))] gap-1.5 text-center font-mono text-[10px] text-muted">
                <span />
                {groups[0]?.swatches.map((s) => (
                  <span key={s.name}>{s.name.split('-').pop()}</span>
                ))}
              </div>
              {groups.map((g) => (
                <div
                  key={g.title}
                  className="grid min-w-[36rem] grid-cols-[5rem_repeat(11,minmax(0,1fr))] items-center gap-1.5"
                >
                  <span className="truncate text-xs font-medium capitalize text-muted">
                    {g.title}
                  </span>
                  {g.swatches.map((s) => (
                    <SwatchButton
                      key={s.name}
                      swatch={s}
                      selected={s.hex === hex}
                      onSelect={select}
                      onCopy={copy}
                      className="h-8 rounded-md"
                    />
                  ))}
                </div>
              ))}
            </div>
          )}

          {!palette.compact && paletteId !== 'tailwind' && (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-3">
              {groups.flatMap((g) =>
                g.swatches.map((s) => (
                  <li key={s.name} className="min-w-0">
                    <SwatchButton
                      swatch={s}
                      selected={s.hex === hex}
                      onSelect={select}
                      onCopy={copy}
                      className="block h-14 w-full rounded-lg border border-line"
                    />
                    <p
                      className="mt-1 truncate text-xs font-medium"
                      title={s.name}
                    >
                      {s.name}
                    </p>
                    <p className="font-mono text-[11px] text-muted">{s.hex}</p>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

const ColorPage = () => (
  <ToolPage
    id="color"
    title="Color Picker — HEX, RGB, HSL, palettes & contrast"
    description="Free color picker for developers. Pick any color, browse Tailwind, CSS named and spectrum palettes, generate shades and harmonies, check WCAG contrast, and double-click to copy HEX, RGB or HSL."
    about={
      <>
        <h2>Picking and copying colors</h2>
        <p>
          Click any swatch to make it the current color;{' '}
          <strong>double-click</strong> to copy it straight to your clipboard in
          the format you choose (HEX, RGB or HSL). The value list on the right
          copies every format, including modern <code>oklch()</code> for CSS
          Color 4. The URL updates as you pick (<code>?c=ff2ec4</code>), so you
          can share a color.
        </p>
        <h2>Which format should I use?</h2>
        <ul>
          <li>
            <strong>HEX</strong> (<code>#ff2ec4</code>) — compact, universal in
            design tools and CSS.
          </li>
          <li>
            <strong>RGB</strong> (<code>rgb(255, 46, 196)</code>) — channels
            0–255; easy to add alpha with <code>rgb(255 46 196 / 50%)</code>.
          </li>
          <li>
            <strong>HSL</strong> — hue, saturation, lightness; the easiest to
            tweak by hand (lighter/darker variants).
          </li>
          <li>
            <strong>OKLCH</strong> — perceptually uniform, so equal lightness
            values actually look equally light. Great for design systems.
          </li>
        </ul>
        <h2>Contrast and accessibility</h2>
        <p>
          WCAG 2 requires a contrast ratio of at least <code>4.5:1</code> for
          normal text (AA), <code>3:1</code> for large text, and{' '}
          <code>7:1</code> for AAA. The preview shows your color as text on
          white and on black with the exact ratio.
        </p>
        <h2>Shades and harmonies</h2>
        <p>
          Shades build a Tailwind-style 50–950 scale with your color at 500 —
          copy them as CSS variables. Harmonies rotate the hue around the color
          wheel to find complementary, analogous, triadic and other schemes.
        </p>
      </>
    }
  >
    <ColorTool />
  </ToolPage>
);

export default ColorPage;
