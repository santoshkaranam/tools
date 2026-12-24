import { base64Decode } from './base64';
import type { ToolId } from './tools';

/**
 * Guesses which tool fits a pasted value, best match first.
 * Heuristics only — the user always picks.
 */
export function detectTools(raw: string): ToolId[] {
  const text = raw.trim();
  if (!text) return [];
  const found: ToolId[] = [];
  const add = (id: ToolId) => !found.includes(id) && found.push(id);

  if (
    /^\{?[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}\}?$/i.test(
      text
    )
  )
    add('uuid');
  if (/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(text)) add('color');
  if (/^(rgb|hsl)a?\(/i.test(text)) add('color');
  if (/^\/.+\/[dgimsuvy]*$/s.test(text)) add('regex');
  // Cron: the minute field is always numeric or * (never a word).
  if (
    /^@(yearly|annually|monthly|weekly|daily|midnight|hourly)$/i.test(text) ||
    /^[\d*/,-]+( [\w*/,-]+){4}$/.test(text)
  ) {
    add('cron');
  }
  if (/^(0x[0-9a-f_]+|0b[01_]+|0o[0-7_]+)$/i.test(text)) add('base');
  if (/^[MDCLXVI]+$/.test(text) && text.length <= 15) add('roman');
  // TOML: "[section]" lines with "key = value" pairs (may start with "[").
  const tomlTable =
    /^\s*\[[\w.\-" ]+\]\s*$/m.test(text) && /^\s*[\w.-]+\s*=\s*\S/m.test(text);
  if (
    tomlTable ||
    (!/^[[{]/.test(text) &&
      (text.match(/^\s*[\w.-]+\s*=\s*\S/gm) ?? []).length >= 2)
  ) {
    add('toml');
  } else if (
    !/^[[{]/.test(text) &&
    text.includes('\n') &&
    (text.match(/^\s*(- |[\w.\-"']+:(\s|$))/gm) ?? []).length >= 2
  ) {
    add('yaml');
  }
  if (/\\[nrt"'\\u]/.test(text)) add('escape');
  // Several image links → bulk image downloader
  if (
    (
      text.match(/https?:\/\/\S+\.(jpe?g|png|gif|webp|avif|svg)(\?\S*)?/gi) ??
      []
    ).length >= 2
  )
    add('images');
  if (/^(Bearer\s+)?eyJ[\w-]*\.[\w-]+\.[\w-]*$/.test(text)) add('jwt');
  // GeoJSON (before plain JSON): a "type" of FeatureCollection, Feature or a geometry.
  if (
    /^\{/.test(text) &&
    /"type"\s*:\s*"(FeatureCollection|Feature|Point|MultiPoint|LineString|MultiLineString|Polygon|MultiPolygon|GeometryCollection)"/.test(
      text
    )
  ) {
    add('geojson');
  }
  if (/^[[{]/.test(text)) add('json');
  if (/^-?\d{9,19}(\.\d+)?$/.test(text)) add('epoch');
  if (/^\d{4}-\d{2}-\d{2}([T ][\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/.test(text))
    add('epoch');
  if (/^-?\d{1,3}\.\d+$/.test(text) || /^-?\d{1,3}\s*°/.test(text))
    add('deg2m');
  if (/%[0-9A-Fa-f]{2}/.test(text) || /^https?:\/\//i.test(text)) add('url');
  if (
    text.length >= 8 &&
    /^[A-Za-z0-9+/_-]+={0,2}$/.test(text) &&
    !/^\d+$/.test(text)
  ) {
    const decoded = base64Decode(text);
    if (decoded.ok && !decoded.value.binary) add('base64');
  }
  // Prose (several words) → counter; listed after any more specific match.
  if (/\p{L}{2,}\s+\p{L}{2,}/u.test(text) && !/^[[{]/.test(text)) add('count');
  if (found.length === 0)
    add(/[^\x20-\x7E]|[\s&?=/]/.test(text) ? 'url' : 'base64');
  return found;
}

const HANDOFF_KEY = 'dt-handoff';

/** Passes pasted text to a tool page without putting it in the URL. */
export function handoff(tool: ToolId, value: string) {
  try {
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ tool, value }));
  } catch {
    // Storage blocked: the tool simply opens empty.
  }
}

/** Reads (and clears) text handed off to this tool, if any. */
export function takeHandoff(tool: ToolId): string | undefined {
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    if (!raw) return undefined;
    const data = JSON.parse(raw) as { tool?: string; value?: string };
    if (data.tool !== tool || typeof data.value !== 'string') return undefined;
    sessionStorage.removeItem(HANDOFF_KEY);
    return data.value;
  } catch {
    return undefined;
  }
}
