import type { Result } from './result';
import { fail, ok } from './result';

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

export const BASE_NAMES: Record<number, string> = {
  2: 'Binary',
  8: 'Octal',
  10: 'Decimal',
  16: 'Hexadecimal',
  32: 'Base 32',
  36: 'Base 36',
};

export type ParsedNumber = { value: bigint; base: number };

/**
 * Parses an integer in `base` (2–36). With base "auto", 0x / 0b / 0o
 * prefixes are honoured and anything else is decimal. Spaces, underscores
 * and commas used as digit separators are ignored.
 */
export function parseInBase(
  input: string,
  base: number | 'auto'
): Result<ParsedNumber> {
  let text = input
    .trim()
    .replace(/[\s_,']/g, '')
    .toLowerCase();
  if (!text) return fail('Enter a number.');
  let sign = 1n;
  if (text.startsWith('-')) {
    sign = -1n;
    text = text.slice(1);
  } else if (text.startsWith('+')) text = text.slice(1);

  let b = base === 'auto' ? 10 : base;
  const prefix = text.match(/^0([xbo])/);
  if (
    prefix &&
    (base === 'auto' ||
      base === { x: 16, b: 2, o: 8 }[prefix[1] as 'x' | 'b' | 'o'])
  ) {
    b = { x: 16, b: 2, o: 8 }[prefix[1] as 'x' | 'b' | 'o'];
    text = text.slice(2);
  }
  if (!Number.isInteger(b) || b < 2 || b > 36)
    return fail('Base must be between 2 and 36.');
  if (!text) return fail('Enter digits after the prefix.');
  if (text.includes('.'))
    return fail('Only whole numbers are supported (no fractions).');

  let value = 0n;
  const big = BigInt(b);
  for (const ch of text) {
    const d = DIGITS.indexOf(ch);
    if (d < 0 || d >= b) {
      return fail(
        `"${ch}" is not a valid digit in base ${b}${
          b <= 10 ? ` (use 0–${b - 1})` : ''
        }.`
      );
    }
    value = value * big + BigInt(d);
  }
  return ok({ value: sign * value, base: b });
}

export function toBase(value: bigint, base: number, upper = false): string {
  const s = value.toString(base);
  return upper ? s.toUpperCase() : s;
}

/** Groups digits from the right, e.g. 1111 0000 or ff_ff. */
export function groupDigits(s: string, size: number, sep = ' '): string {
  const neg = s.startsWith('-');
  const body = neg ? s.slice(1) : s;
  const out: string[] = [];
  for (let i = body.length; i > 0; i -= size)
    out.unshift(body.slice(Math.max(0, i - size), i));
  return (neg ? '-' : '') + out.join(sep);
}

/** Two's complement bit pattern for a signed or unsigned value in `bits`. */
export function twosComplement(
  value: bigint,
  bits: number
): string | undefined {
  const max = 2n ** BigInt(bits);
  const minSigned = -(max / 2n);
  if (value < minSigned || value >= max) return undefined;
  const pattern = value < 0n ? max + value : value;
  return pattern.toString(2).padStart(bits, '0');
}

export const bitLength = (v: bigint) =>
  v === 0n ? 1 : (v < 0n ? -v : v).toString(2).length;
