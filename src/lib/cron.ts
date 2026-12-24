/**
 * Standard 5-field cron (minute hour day-of-month month day-of-week):
 * parsing with precise errors, plain-English description and next runs.
 * Supports * , - / steps, JAN–DEC / SUN–SAT names, 7 = Sunday and
 * @yearly @monthly @weekly @daily @hourly macros.
 */
import type { Result } from './result';
import { fail, ok } from './result';

export type FieldName = 'minute' | 'hour' | 'dom' | 'month' | 'dow';

type FieldSpec = {
  name: FieldName;
  label: string;
  min: number;
  max: number;
  names?: string[];
};

export const FIELDS: FieldSpec[] = [
  { name: 'minute', label: 'Minute', min: 0, max: 59 },
  { name: 'hour', label: 'Hour', min: 0, max: 23 },
  { name: 'dom', label: 'Day of month', min: 1, max: 31 },
  {
    name: 'month',
    label: 'Month',
    min: 1,
    max: 12,
    names: [
      'JAN',
      'FEB',
      'MAR',
      'APR',
      'MAY',
      'JUN',
      'JUL',
      'AUG',
      'SEP',
      'OCT',
      'NOV',
      'DEC',
    ],
  },
  {
    name: 'dow',
    label: 'Day of week',
    min: 0,
    max: 7,
    names: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
  },
];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

export type CronSchedule = {
  expression: string;
  raw: Record<FieldName, string>;
  values: Record<FieldName, Set<number>>;
};

function parseValue(token: string, spec: FieldSpec): number {
  const upper = token.toUpperCase();
  if (spec.names) {
    const idx = spec.names.indexOf(upper);
    if (idx >= 0) return idx + (spec.name === 'month' ? 1 : 0);
  }
  if (!/^\d+$/.test(token)) {
    throw new Error(
      spec.names
        ? `"${token}" is not a number or a name like ${spec.names[0]}`
        : `"${token}" is not a number`
    );
  }
  const n = Number(token);
  if (n < spec.min || n > spec.max)
    throw new Error(`${n} is out of range ${spec.min}–${spec.max}`);
  return n;
}

function parseField(raw: string, spec: FieldSpec): Set<number> {
  const out = new Set<number>();
  for (const part of raw.split(',')) {
    if (!part) throw new Error('empty list item');
    const [rangePart, stepPart, extra] = part.split('/');
    if (extra !== undefined) throw new Error(`"${part}" has more than one "/"`);
    let step = 1;
    if (stepPart !== undefined) {
      if (!/^\d+$/.test(stepPart) || Number(stepPart) === 0)
        throw new Error(`invalid step "/${stepPart}"`);
      step = Number(stepPart);
    }
    let lo: number;
    let hi: number;
    if (rangePart === '*') {
      lo = spec.min;
      hi = spec.name === 'dow' ? 6 : spec.max;
    } else if (rangePart!.includes('-')) {
      const [a, b] = rangePart!.split('-');
      lo = parseValue(a!, spec);
      hi = parseValue(b!, spec);
      if (lo > hi) throw new Error(`range ${a}-${b} goes backwards`);
    } else {
      lo = parseValue(rangePart!, spec);
      const top = spec.name === 'dow' ? 6 : spec.max;
      hi = stepPart !== undefined ? top : lo;
    }
    for (let v = lo; v <= hi; v += step)
      out.add(spec.name === 'dow' && v === 7 ? 0 : v);
  }
  return out;
}

export function parseCron(input: string): Result<CronSchedule> {
  const text = input.trim().replace(/\s+/g, ' ');
  if (!text) return fail('Enter a cron expression, e.g. */5 * * * *');
  if (text.toLowerCase() === '@reboot')
    return fail('@reboot runs once at startup — it has no time schedule.');
  const expanded = MACROS[text.toLowerCase()] ?? text;
  if (expanded.startsWith('@'))
    return fail(
      `Unknown macro "${text}". Use @yearly, @monthly, @weekly, @daily or @hourly.`
    );
  const parts = expanded.split(' ');
  if (parts.length === 6) {
    return fail(
      '6 fields found — this tool uses standard 5-field cron (no seconds). Remove the first field if it is seconds.'
    );
  }
  if (parts.length !== 5) {
    return fail(
      `Expected 5 fields (minute hour day-of-month month day-of-week), got ${parts.length}.`
    );
  }
  if (
    parts.some(
      (p) => p.includes('?') || /[LW#]/i.test(p.replace(/[A-Z]{3}/gi, ''))
    )
  ) {
    return fail(
      '"?", L, W and # are Quartz extensions — standard cron does not support them.'
    );
  }
  const raw = {} as Record<FieldName, string>;
  const values = {} as Record<FieldName, Set<number>>;
  for (let i = 0; i < 5; i += 1) {
    const spec = FIELDS[i]!;
    raw[spec.name] = parts[i]!;
    try {
      values[spec.name] = parseField(parts[i]!, spec);
    } catch (e) {
      return fail(`${spec.label}: ${(e as Error).message}.`);
    }
  }
  return ok({ expression: expanded, raw, values });
}

// ---------------------------------------------------------------------------
// Next run times
// ---------------------------------------------------------------------------

type Clock = {
  get: (d: Date) => {
    y: number;
    mo: number;
    d: number;
    h: number;
    mi: number;
    wd: number;
  };
  make: (y: number, mo: number, d: number, h: number, mi: number) => Date;
};

const LOCAL: Clock = {
  get: (d) => ({
    y: d.getFullYear(),
    mo: d.getMonth(),
    d: d.getDate(),
    h: d.getHours(),
    mi: d.getMinutes(),
    wd: d.getDay(),
  }),
  make: (y, mo, d, h, mi) => new Date(y, mo, d, h, mi, 0, 0),
};
const UTC: Clock = {
  get: (d) => ({
    y: d.getUTCFullYear(),
    mo: d.getUTCMonth(),
    d: d.getUTCDate(),
    h: d.getUTCHours(),
    mi: d.getUTCMinutes(),
    wd: d.getUTCDay(),
  }),
  make: (y, mo, d, h, mi) => new Date(Date.UTC(y, mo, d, h, mi, 0, 0)),
};

/** Next `count` run times after `from` (within 5 years). */
export function nextRuns(
  s: CronSchedule,
  from: Date,
  count = 10,
  tz: 'local' | 'utc' = 'local'
): Date[] {
  const clock = tz === 'utc' ? UTC : LOCAL;
  const domStar = s.raw.dom.startsWith('*');
  const dowStar = s.raw.dow.startsWith('*');
  const dayOk = (t: ReturnType<Clock['get']>) => {
    const dom = s.values.dom.has(t.d);
    const dow = s.values.dow.has(t.wd);
    if (!domStar && !dowStar) return dom || dow; // standard cron: either matches
    if (!domStar) return dom;
    if (!dowStar) return dow;
    return true;
  };
  const out: Date[] = [];
  const start = clock.get(from);
  let cur = clock.make(start.y, start.mo, start.d, start.h, start.mi + 1);
  const limit = clock.make(start.y + 5, start.mo, start.d, 0, 0).getTime();
  for (
    let guard = 0;
    out.length < count && cur.getTime() < limit && guard < 200000;
    guard += 1
  ) {
    const t = clock.get(cur);
    if (!s.values.month.has(t.mo + 1)) cur = clock.make(t.y, t.mo + 1, 1, 0, 0);
    else if (!dayOk(t)) cur = clock.make(t.y, t.mo, t.d + 1, 0, 0);
    else if (!s.values.hour.has(t.h))
      cur = clock.make(t.y, t.mo, t.d, t.h + 1, 0);
    else if (!s.values.minute.has(t.mi))
      cur = clock.make(t.y, t.mo, t.d, t.h, t.mi + 1);
    else {
      out.push(cur);
      cur = clock.make(t.y, t.mo, t.d, t.h, t.mi + 1);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Plain-English description
// ---------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, '0');
const listJoin = (items: string[]) =>
  items.length <= 1
    ? items[0] ?? ''
    : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

function describePart(
  raw: string,
  spec: FieldSpec,
  nameOf: (n: number) => string
): string {
  return listJoin(
    raw.split(',').map((part) => {
      const [range, step] = part.split('/');
      const val = (t: string) =>
        nameOf(parseValue(t, spec) % (spec.name === 'dow' ? 7 : 1000));
      let base: string;
      if (range === '*') base = '';
      else if (range!.includes('-')) {
        const [a, b] = range!.split('-');
        base = `${val(a!)} through ${val(b!)}`;
      } else base = step ? `from ${val(range!)}` : val(range!);
      if (step)
        return `every ${ordinal(Number(step))} ${spec.label.toLowerCase()}${
          base ? ` ${base.startsWith('from') ? base : `from ${base}`}` : ''
        }`;
      return base;
    })
  );
}

export function describeCron(s: CronSchedule): string {
  const { raw, values } = s;
  const minSpec = FIELDS[0]!;
  const hourSpec = FIELDS[1]!;
  let time: string;
  const singleMin = /^\d+$/.test(raw.minute);
  const singleHour = /^\d+$/.test(raw.hour);
  if (raw.minute === '*' && raw.hour === '*') time = 'Every minute';
  else if (/^\*\/\d+$/.test(raw.minute) && raw.hour === '*')
    time = `Every ${raw.minute.slice(2)} minutes`;
  else if (singleMin && raw.hour === '*')
    time =
      raw.minute === '0'
        ? 'Every hour'
        : `At minute ${raw.minute} of every hour`;
  else if (singleMin && singleHour)
    time = `At ${pad(Number(raw.hour))}:${pad(Number(raw.minute))}`;
  else if (singleMin && values.hour.size <= 6 && !raw.hour.includes('/')) {
    time = `At ${listJoin(
      [...values.hour]
        .sort((a, b) => a - b)
        .map((h) => `${pad(h)}:${pad(Number(raw.minute))}`)
    )}`;
  } else if (singleMin) {
    time = `At minute ${raw.minute} past ${describePart(
      raw.hour,
      hourSpec,
      (n) => `${pad(n)}:00`
    )}`;
    if (/^\*\/\d+$/.test(raw.hour))
      time = `At minute ${raw.minute} every ${raw.hour.slice(2)} hours`;
  } else if (raw.hour === '*')
    time = `At ${describePart(
      raw.minute,
      minSpec,
      (n) => `minute ${n}`
    )} of every hour`;
  else {
    const mins =
      raw.minute === '*'
        ? 'Every minute'
        : `At ${describePart(raw.minute, minSpec, (n) => `minute ${n}`)}`;
    time = `${mins} during ${describePart(
      raw.hour,
      hourSpec,
      (n) => `${pad(n)}:00`
    )}`;
    if (/^\*\/\d+$/.test(raw.hour))
      time = `${mins} every ${raw.hour.slice(2)} hours`;
  }

  const days: string[] = [];
  const domSpec = FIELDS[2]!;
  const dowSpec = FIELDS[4]!;
  const domText =
    raw.dom.startsWith('*') && raw.dom === '*'
      ? ''
      : `on ${describePart(raw.dom, domSpec, (n) => `day ${n}`)} of the month`;
  const dowText =
    raw.dow === '*'
      ? ''
      : `on ${describePart(raw.dow, dowSpec, (n) => DAY_NAMES[n]!)}`;
  if (
    domText &&
    dowText &&
    !raw.dom.startsWith('*') &&
    !raw.dow.startsWith('*')
  )
    days.push(`${domText} or ${dowText}`);
  else {
    if (domText) days.push(domText);
    if (dowText) days.push(dowText);
  }
  const monthText =
    raw.month === '*'
      ? ''
      : `in ${describePart(raw.month, FIELDS[3]!, (n) => MONTH_NAMES[n - 1]!)}`;
  return [time, ...days, monthText]
    .filter(Boolean)
    .join(', ')
    .replace(/ +/g, ' ');
}

export const CRON_PRESETS: { label: string; expr: string }[] = [
  { label: 'Every minute', expr: '* * * * *' },
  { label: 'Every 5 minutes', expr: '*/5 * * * *' },
  { label: 'Every 15 minutes', expr: '*/15 * * * *' },
  { label: 'Every hour', expr: '0 * * * *' },
  { label: 'Every 6 hours', expr: '0 */6 * * *' },
  { label: 'Daily at midnight', expr: '0 0 * * *' },
  { label: 'Daily at 09:00', expr: '0 9 * * *' },
  { label: 'Weekdays at 09:00', expr: '0 9 * * 1-5' },
  { label: 'Weekends at 10:00', expr: '0 10 * * 6,0' },
  { label: 'Every Monday 08:00', expr: '0 8 * * 1' },
  { label: '1st of the month', expr: '0 0 1 * *' },
  { label: 'Every quarter', expr: '0 0 1 1,4,7,10 *' },
  { label: 'Yearly (Jan 1)', expr: '0 0 1 1 *' },
];
