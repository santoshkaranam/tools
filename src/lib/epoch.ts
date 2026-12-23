import type { Result } from './result';
import { fail, ok } from './result';

export type EpochUnit =
  | 'seconds'
  | 'milliseconds'
  | 'microseconds'
  | 'nanoseconds';

export type ParsedTime = {
  date: Date;
  /** How the input was interpreted. */
  source: EpochUnit | 'date';
};

const DIVISORS: Record<EpochUnit, number> = {
  seconds: 1 / 1000,
  milliseconds: 1,
  microseconds: 1000,
  nanoseconds: 1_000_000,
};

/** Guesses the unit from the number of integer digits (as most tools do). */
export function detectUnit(digits: number): EpochUnit {
  if (digits <= 11) return 'seconds';
  if (digits <= 14) return 'milliseconds';
  if (digits <= 17) return 'microseconds';
  return 'nanoseconds';
}

/**
 * Accepts either a Unix timestamp (s/ms/µs/ns, auto-detected) or a
 * human-readable date such as "2024-03-01 12:00" or an ISO string.
 */
export function parseTime(input: string, unit?: EpochUnit): Result<ParsedTime> {
  const text = input.trim();
  if (!text) return fail('Enter a timestamp or a date.');

  if (/^-?\d+(\.\d+)?$/.test(text)) {
    const intDigits = text.replace(/^-/, '').split('.')[0]!.length;
    const u = unit ?? detectUnit(intDigits);
    const ms = Number(text) / DIVISORS[u];
    const date = new Date(ms);
    if (Number.isNaN(date.getTime())) {
      return fail(
        'That timestamp is outside the range JavaScript dates support.'
      );
    }
    return ok({ date, source: u });
  }

  const ms = Date.parse(text);
  if (Number.isNaN(ms)) {
    return fail(
      'Not a number or a date I recognise. Try 1700000000 or 2024-03-01T12:00:00Z.'
    );
  }
  return ok({ date: new Date(ms), source: 'date' });
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
];

/** "in 3 days", "2 hours ago", "now". */
export function relativeTime(date: Date, now = new Date()): string {
  const diff = (date.getTime() - now.getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [unit, secs] of UNITS) {
    if (Math.abs(diff) >= secs || unit === 'second') {
      return rtf.format(Math.round(diff / secs), unit);
    }
  }
  return 'now';
}

/** Value for <input type="datetime-local"> in the user's timezone. */
export function toDatetimeLocal(date: Date): string {
  const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 19);
}
