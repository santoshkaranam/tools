import { locateJsonError } from './jsonLocate';
import { errorMessage, ok } from './result';

export type Indent = 2 | 4 | 'tab';

/** Like Result, but failures may carry the line/column of the syntax error. */
export type JsonResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      error: string;
      at?: { line: number; column: number; position: number };
    };

/** Recursively sorts object keys (arrays keep their order). */
export function sortDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value as object)
        .sort((a, b) => a.localeCompare(b))
        .map((k) => [k, sortDeep((value as Record<string, unknown>)[k])])
    );
  }
  return value;
}

/** Converts a character offset into a 1-based line and column. */
export function lineColumn(text: string, position: number) {
  const before = text.slice(0, position);
  const lines = before.split('\n');
  return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 };
}

export function parseJson(input: string): JsonResult<unknown> {
  if (!input.trim())
    return { ok: false, error: 'Paste some JSON to get started.' };
  try {
    return ok(JSON.parse(input) as unknown);
  } catch (e) {
    const located = locateJsonError(input);
    if (!located) return { ok: false, error: errorMessage(e) };
    return {
      ok: false,
      error: located.message,
      at: {
        ...lineColumn(input, located.position),
        position: located.position,
      },
    };
  }
}

export function formatJson(
  input: string,
  indent: Indent = 2,
  sortKeys = false
): JsonResult<string> {
  const parsed = parseJson(input);
  if (!parsed.ok) return parsed;
  const value = sortKeys ? sortDeep(parsed.value) : parsed.value;
  return ok(JSON.stringify(value, null, indent === 'tab' ? '\t' : indent));
}

export function minifyJson(input: string): JsonResult<string> {
  const parsed = parseJson(input);
  if (!parsed.ok) return parsed;
  return ok(JSON.stringify(parsed.value));
}

export type JsonStats = { keys: number; depth: number; kind: string };

export function jsonStats(value: unknown): JsonStats {
  let keys = 0;
  const walk = (v: unknown, d: number): number => {
    if (Array.isArray(v)) {
      return v.reduce<number>((m, x) => Math.max(m, walk(x, d + 1)), d + 1);
    }
    if (v && typeof v === 'object') {
      const entries = Object.values(v as object);
      keys += entries.length;
      return entries.reduce<number>(
        (m, x) => Math.max(m, walk(x, d + 1)),
        d + 1
      );
    }
    return d;
  };
  const depth = walk(value, 0);
  let kind: string = typeof value;
  if (Array.isArray(value)) kind = 'array';
  else if (value === null) kind = 'null';
  return { keys, depth, kind };
}
