/**
 * JSON ⇄ YAML ⇄ TOML parsing, validation and conversion.
 * The YAML and TOML parsers are loaded on demand so the JSON formatter
 * stays light for people who never convert.
 */
import type { JsonResult } from './json';
import { lineColumn, parseJson, sortDeep } from './json';

export type DataFormat = 'json' | 'yaml' | 'toml';

export const FORMAT_LABEL: Record<DataFormat, string> = {
  json: 'JSON',
  yaml: 'YAML',
  toml: 'TOML',
};

const loadYaml = () => import('yaml');
const loadToml = () => import('smol-toml');

/**
 * Best guess of the format of a pasted document. When nothing clearly
 * points to a format, `fallback` (the page's own format) wins.
 */
export function detectFormat(
  text: string,
  fallback: DataFormat = 'json'
): DataFormat {
  const t = text.trim();
  if (!t) return fallback;
  const tomlTable = /^\[[\w.\-" ]+\]\s*$/m.test(t);
  // "key =" counts even before a value is typed.
  const tomlLines = (t.match(/^\s*[\w.\-"]+\s*=(?!=)/gm) ?? []).length;
  const yamlLines = (t.match(/^\s*(- |[\w.\-"']+\s*:(\s|$))/gm) ?? []).length;
  if (/^[[{]/.test(t)) {
    // "[section]" followed by key = value is a TOML table, not a JSON array.
    return tomlTable && tomlLines ? 'toml' : 'json';
  }
  if (tomlLines > yamlLines || (tomlTable && tomlLines)) return 'toml';
  if (yamlLines > 0) return 'yaml';
  return fallback;
}

type ErrorWithPos = {
  ok: false;
  error: string;
  at?: { line: number; column: number; position: number };
};

function positionOf(text: string, line: number, column: number) {
  const lines = text.split('\n');
  let pos = 0;
  for (let i = 0; i < line - 1 && i < lines.length; i += 1)
    pos += lines[i]!.length + 1;
  return pos + Math.max(0, column - 1);
}

/** Parses any of the three formats; errors carry line/column when known. */
export async function parseData(
  text: string,
  format: DataFormat
): Promise<JsonResult<unknown>> {
  if (!text.trim())
    return {
      ok: false,
      error: `Paste some ${FORMAT_LABEL[format]} to get started.`,
    };
  if (format === 'json') return parseJson(text);

  if (format === 'yaml') {
    const YAML = await loadYaml();
    const docs = YAML.parseAllDocuments(text, { prettyErrors: true });
    const list = Array.isArray(docs) ? docs : [];
    for (const doc of list) {
      const err = doc.errors[0];
      if (err) {
        const lp = err.linePos?.[0];
        const result: ErrorWithPos = {
          ok: false,
          error: err.message
            .split('\n')[0]!
            .replace(/ at line \d+, column \d+:?$/, ''),
        };
        if (lp)
          result.at = {
            line: lp.line,
            column: lp.col,
            position: positionOf(text, lp.line, lp.col),
          };
        return result;
      }
    }
    const values = list.map((d) => d.toJS({ maxAliasCount: 1000 }) as unknown);
    return { ok: true, value: values.length > 1 ? values : values[0] ?? null };
  }

  const TOML = await loadToml();
  try {
    return { ok: true, value: TOML.parse(text) };
  } catch (e) {
    const err = e as Error & { line?: number; column?: number };
    const message = err.message
      .split('\n')[0]!
      .replace(/^Invalid TOML document: /, '');
    if (err.line && err.column) {
      return {
        ok: false,
        error: message,
        at: {
          line: err.line,
          column: err.column,
          position: positionOf(text, err.line, err.column),
        },
      };
    }
    return { ok: false, error: message };
  }
}

/** JSON can't hold BigInt; dates become ISO strings. */
function jsonSafe(value: unknown): unknown {
  if (typeof value === 'bigint') {
    return value <= BigInt(Number.MAX_SAFE_INTEGER) &&
      value >= BigInt(Number.MIN_SAFE_INTEGER)
      ? Number(value)
      : value.toString();
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(jsonSafe);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, jsonSafe(v)])
    );
  }
  return value;
}

/** Path of the first null inside a value (TOML has no null). */
function findNull(value: unknown, path = '$'): string | undefined {
  if (value === null || value === undefined) return path;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const p = findNull(value[i], `${path}[${i}]`);
      if (p) return p;
    }
  } else if (typeof value === 'object' && !(value instanceof Date)) {
    for (const [k, v] of Object.entries(value as object)) {
      const p = findNull(v, `${path}.${k}`);
      if (p) return p;
    }
  }
  return undefined;
}

export type StringifyOptions = {
  indent: 2 | 4 | 'tab';
  minify?: boolean;
  sortKeys?: boolean;
};

export async function stringifyData(
  value: unknown,
  format: DataFormat,
  opts: StringifyOptions
): Promise<JsonResult<string>> {
  const v = opts.sortKeys ? sortDeep(value) : value;
  if (format === 'json') {
    const safe = jsonSafe(v);
    if (opts.minify) return { ok: true, value: JSON.stringify(safe) };
    return {
      ok: true,
      value: JSON.stringify(
        safe,
        null,
        opts.indent === 'tab' ? '\t' : opts.indent
      ),
    };
  }
  if (format === 'yaml') {
    const YAML = await loadYaml();
    return {
      ok: true,
      value: YAML.stringify(v, {
        indent: opts.indent === 4 ? 4 : 2,
        lineWidth: 0,
      }),
    };
  }
  if (v === null || typeof v !== 'object' || Array.isArray(v)) {
    return {
      ok: false,
      error:
        'TOML needs a table (object) at the top level — wrap arrays or values in an object.',
    };
  }
  const nullAt = findNull(v);
  if (nullAt)
    return { ok: false, error: `TOML has no null value (found at ${nullAt}).` };
  const TOML = await loadToml();
  try {
    return { ok: true, value: TOML.stringify(v) };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export { lineColumn };
