import type { Result } from './result';
import { fail, ok } from './result';

/** Combining overline (vinculum): multiplies a numeral by 1,000. */
export const OVERLINE = '\u0305';
export const MAX_ROMAN = 3_999_999;

const TABLE: [number, string][] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

export type RomanPart = { symbol: string; value: number };

function encodeSmall(n: number): RomanPart[] {
  const parts: RomanPart[] = [];
  let rest = n;
  for (const [value, symbol] of TABLE) {
    while (rest >= value) {
      parts.push({ symbol, value });
      rest -= value;
    }
  }
  return parts;
}

const overline = (s: string) =>
  s
    .split('')
    .map((c) => c + OVERLINE)
    .join('');

/** 1 … 3,999,999; numbers ≥ 4000 use the vinculum for the thousands. */
export function toRoman(
  n: number
): Result<{ roman: string; parts: RomanPart[] }> {
  if (!Number.isInteger(n))
    return fail('Roman numerals only represent whole numbers.');
  if (n < 1)
    return fail(
      'Roman numerals start at 1 — there is no zero or negative numeral.'
    );
  if (n > MAX_ROMAN)
    return fail(
      `The largest supported value is ${MAX_ROMAN.toLocaleString('en')}.`
    );
  if (n < 4000) {
    const parts = encodeSmall(n);
    return ok({ roman: parts.map((p) => p.symbol).join(''), parts });
  }
  const high = encodeSmall(Math.floor(n / 1000)).map((p) => ({
    symbol: overline(p.symbol),
    value: p.value * 1000,
  }));
  const low = encodeSmall(n % 1000);
  const parts = [...high, ...low];
  return ok({ roman: parts.map((p) => p.symbol).join(''), parts });
}

const VALUES: Record<string, number> = {
  I: 1,
  V: 5,
  X: 10,
  L: 50,
  C: 100,
  D: 500,
  M: 1000,
};

/** Strict parser: the input must be in canonical (standard) form. */
export function fromRoman(
  input: string
): Result<{ value: number; parts: RomanPart[] }> {
  const text = input
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[\u0304\u0305]/g, OVERLINE);
  if (!text) return fail('Enter a Roman numeral such as MMXXVI.');
  const bad = text.replace(new RegExp(OVERLINE, 'g'), '').match(/[^IVXLCDM]/);
  if (bad)
    return fail(`"${bad[0]}" is not a Roman numeral symbol (I V X L C D M).`);

  // Tokenise into symbols with their value (overlined = ×1000).
  const syms: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (ch === OVERLINE) return fail('An overline must follow a symbol.');
    const big = text[i + 1] === OVERLINE;
    syms.push(VALUES[ch]! * (big ? 1000 : 1));
    if (big) i += 1;
  }
  let value = 0;
  for (let i = 0; i < syms.length; i += 1) {
    const v = syms[i]!;
    const next = syms[i + 1] ?? 0;
    value += v < next ? -v : v;
  }
  if (value < 1) return fail('Not a valid Roman numeral.');
  const canonical = toRoman(value);
  if (!canonical.ok || canonical.value.roman !== text) {
    const suggestion = canonical.ok ? canonical.value.roman : '';
    return fail(
      `"${input.trim()}" is not standard notation${
        suggestion
          ? ` — did you mean ${suggestion} (${value.toLocaleString('en')})?`
          : '.'
      }`
    );
  }
  return ok({ value, parts: canonical.value.parts });
}

export const ROMAN_CHART: { symbol: string; value: number }[] = [
  { symbol: 'I', value: 1 },
  { symbol: 'V', value: 5 },
  { symbol: 'X', value: 10 },
  { symbol: 'L', value: 50 },
  { symbol: 'C', value: 100 },
  { symbol: 'D', value: 500 },
  { symbol: 'M', value: 1000 },
  { symbol: `V${OVERLINE}`, value: 5000 },
  { symbol: `X${OVERLINE}`, value: 10000 },
  { symbol: `L${OVERLINE}`, value: 50000 },
  { symbol: `C${OVERLINE}`, value: 100000 },
  { symbol: `D${OVERLINE}`, value: 500000 },
  { symbol: `M${OVERLINE}`, value: 1000000 },
];
