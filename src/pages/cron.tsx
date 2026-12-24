import { CheckIcon } from '@heroicons/react/24/outline';
import { useEffect, useMemo, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import { Badge, ErrorNote, Segmented } from '@/components/ui';
import type { FieldName } from '@/lib/cron';
import {
  CRON_PRESETS,
  describeCron,
  FIELDS,
  MACROS,
  nextRuns,
  parseCron,
} from '@/lib/cron';
import { relativeTime } from '@/lib/epoch';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';

type FieldMode = 'every' | 'step' | 'specific' | 'range' | 'custom';

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function modeOf(raw: string): FieldMode {
  if (raw === '*') return 'every';
  if (/^\*\/\d+$/.test(raw)) return 'step';
  if (/^\d+-\d+$/.test(raw)) return 'range';
  if (/^\d+(,\d+)*$/.test(raw)) return 'specific';
  return 'custom';
}

function FieldEditor({
  name,
  raw,
  onChange,
}: {
  name: FieldName;
  raw: string;
  onChange: (raw: string) => void;
}) {
  const spec = FIELDS.find((f) => f.name === name)!;
  const max = name === 'dow' ? 6 : spec.max;
  const mode = modeOf(raw);
  const values = mode === 'specific' ? raw.split(',').map(Number) : [];
  const labelFor = (n: number) => {
    if (name === 'month') return MONTH_SHORT[n - 1]!;
    if (name === 'dow') return DAY_SHORT[n]!;
    return String(n);
  };
  const options = Array.from(
    { length: max - spec.min + 1 },
    (_, i) => spec.min + i
  );
  const [a, b] =
    mode === 'range' ? raw.split('-').map(Number) : [spec.min, max];

  const setMode = (m: FieldMode) => {
    if (m === 'every') onChange('*');
    if (m === 'step') onChange(name === 'minute' ? '*/15' : '*/2');
    if (m === 'specific') onChange(String(name === 'dow' ? 1 : spec.min));
    if (m === 'range')
      onChange(
        `${name === 'dow' ? 1 : spec.min}-${
          name === 'dow' ? 5 : Math.min(max, spec.min + 4)
        }`
      );
  };

  return (
    <div className="grid gap-2 border-b border-line/60 py-3 last:border-0 md:grid-cols-[9rem_1fr]">
      <div>
        <p className="text-sm font-semibold">{spec.label}</p>
        <input
          aria-label={`${spec.label} field`}
          value={raw}
          onChange={(e) => onChange(e.target.value.replace(/\s+/g, ''))}
          className="field mt-1 w-28 py-1 text-xs"
          data-testid={`cron-field-${name}`}
        />
      </div>
      <div className="space-y-2">
        <div className="max-w-full overflow-x-auto">
          <Segmented
            label={`${spec.label} mode`}
            value={mode === 'custom' ? 'every' : mode}
            onChange={setMode}
            options={[
              { value: 'every', label: 'Every' },
              { value: 'step', label: 'Every N' },
              { value: 'specific', label: 'Specific' },
              { value: 'range', label: 'Between' },
            ]}
          />
        </div>
        {mode === 'step' && (
          <label className="flex items-center gap-2 text-sm text-muted">
            Every
            <input
              type="number"
              min={1}
              max={max}
              value={Number(raw.slice(2))}
              onChange={(e) =>
                onChange(
                  `*/${Math.max(1, Math.min(max, Number(e.target.value) || 1))}`
                )
              }
              className="field w-20 py-1"
            />
            {
              {
                minute: 'minutes',
                hour: 'hours',
                dom: 'days',
                month: 'months',
                dow: 'days',
              }[name]
            }
          </label>
        )}
        {mode === 'range' && (
          <div className="flex items-center gap-2 text-sm text-muted">
            From
            <select
              value={a}
              onChange={(e) => onChange(`${e.target.value}-${b}`)}
              className="field w-auto py-1 font-sans"
            >
              {options.map((n) => (
                <option key={n} value={n}>
                  {labelFor(n)}
                </option>
              ))}
            </select>
            to
            <select
              value={b}
              onChange={(e) => onChange(`${a}-${e.target.value}`)}
              className="field w-auto py-1 font-sans"
            >
              {options.map((n) => (
                <option key={n} value={n}>
                  {labelFor(n)}
                </option>
              ))}
            </select>
          </div>
        )}
        {mode === 'specific' && (
          <div className="flex flex-wrap gap-1">
            {options.map((n) => {
              const on = values.includes(n);
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    const next = on
                      ? values.filter((v) => v !== n)
                      : [...values, n];
                    onChange(
                      next.length ? next.sort((x, y) => x - y).join(',') : '*'
                    );
                  }}
                  className={`min-w-9 rounded-md border px-1.5 py-0.5 font-mono text-xs transition ${
                    on
                      ? 'border-neon-yellow bg-neon-yellow/10 text-neon-yellow'
                      : 'border-line text-muted hover:text-fg'
                  }`}
                >
                  {labelFor(n)}
                </button>
              );
            })}
          </div>
        )}
        {mode === 'custom' && (
          <p className="text-xs text-muted">
            Custom value — edit it in the field on the left.
          </p>
        )}
      </div>
    </div>
  );
}

const CronTool = () => {
  const [expr, setExpr] = useState('0 9 * * 1-5');
  const [tz, setTz] = useState<'local' | 'utc'>('local');
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  useHandoff('cron', setExpr);

  const parsed = useMemo(() => parseCron(expr), [expr]);
  const description = parsed.ok ? describeCron(parsed.value) : '';
  const runs = useMemo(
    () => (parsed.ok && now ? nextRuns(parsed.value, now, 10, tz) : []),
    [parsed, now, tz]
  );
  const fields = (
    parsed.ok
      ? parsed.value.expression
      : MACROS[expr.trim().toLowerCase()] ?? expr
  )
    .trim()
    .split(/\s+/);
  const setField = (i: number, raw: string) => {
    const next = [...fields];
    while (next.length < 5) next.push('*');
    next[i] = raw || '*';
    setExpr(next.slice(0, 5).join(' '));
  };

  useToolEvent(
    'cron-build',
    expr.trim()
      ? { ok: parsed.ok, macro: expr.trim().startsWith('@') || undefined }
      : null,
    1500
  );

  const fmt = (d: Date) =>
    tz === 'utc'
      ? `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`
      : d.toLocaleString(undefined, {
          weekday: 'short',
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });

  const exprOut = parsed.ok ? expr.trim() : '';

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="cron-input" className="label">
            Cron expression
          </label>
          <div className="flex items-center gap-2">
            {parsed.ok ? (
              <Badge tone="lime">
                <CheckIcon className="size-3.5" aria-hidden="true" /> Valid
              </Badge>
            ) : (
              <Badge tone="danger">Invalid</Badge>
            )}
            <CopyButton value={exprOut} />
          </div>
        </div>
        <input
          id="cron-input"
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          className={`field py-3 text-center text-2xl tracking-[0.3em] ${
            parsed.ok ? '' : 'border-danger'
          }`}
        />
        <div className="grid grid-cols-5 text-center text-[11px] uppercase tracking-wider text-muted">
          <span>minute</span>
          <span>hour</span>
          <span>day (month)</span>
          <span>month</span>
          <span>day (week)</span>
        </div>
        {parsed.ok ? (
          <p
            className="rounded-xl border border-neon-yellow/40 bg-neon-yellow/5 px-4 py-3 text-lg font-semibold"
            data-testid="cron-description"
          >
            “{description}”
          </p>
        ) : (
          <ErrorNote>{parsed.error}</ErrorNote>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CRON_PRESETS.map((p) => (
          <button
            key={p.expr}
            type="button"
            onClick={() => setExpr(p.expr)}
            className={`rounded-full border px-3 py-1 text-xs transition ${
              expr.trim() === p.expr
                ? 'border-neon-yellow text-neon-yellow'
                : 'border-line text-muted hover:text-fg'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-xl border border-line bg-raised/40 px-4">
          <h2 className="label pt-3">Builder</h2>
          {FIELDS.map((f, i) => (
            <FieldEditor
              key={f.name}
              name={f.name}
              raw={fields[i] ?? '*'}
              onChange={(raw) => setField(i, raw)}
            />
          ))}
        </div>
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-raised/40 p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="label">Next 10 runs</h2>
              <Segmented
                label="Time zone"
                value={tz}
                onChange={setTz}
                options={[
                  { value: 'local', label: 'Local' },
                  { value: 'utc', label: 'UTC' },
                ]}
              />
            </div>
            <ol className="space-y-1 font-mono text-sm" data-testid="cron-runs">
              {runs.map((d) => (
                <li key={d.getTime()} className="flex justify-between gap-2">
                  <span>{fmt(d)}</span>
                  <span className="text-xs text-muted">
                    {now ? relativeTime(d, now) : ''}
                  </span>
                </li>
              ))}
              {parsed.ok && now && runs.length === 0 && (
                <li className="text-muted">
                  No run in the next 5 years (e.g. 31 February).
                </li>
              )}
            </ol>
          </div>
          {exprOut && (
            <div className="space-y-2 rounded-xl border border-line bg-raised/40 p-4 text-sm">
              <h2 className="label">Use it</h2>
              {[
                ['crontab', `${exprOut} /path/to/command`],
                ['Kubernetes CronJob', `schedule: "${exprOut}"`],
                [
                  'GitHub Actions',
                  `on:\n  schedule:\n    - cron: '${exprOut}'`,
                ],
              ].map(([label, code]) => (
                <div key={label}>
                  <p className="text-xs text-muted">{label}</p>
                  <div className="flex gap-2">
                    <pre className="field flex-1 overflow-x-auto py-1.5 text-xs">
                      {code}
                    </pre>
                    <CopyButton value={code!} label="" />
                  </div>
                </div>
              ))}
              <p className="text-xs text-muted">
                GitHub Actions and most cloud schedulers run in UTC.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const CronPage = () => (
  <ToolPage
    id="cron"
    about={
      <>
        <h2>Cron syntax</h2>
        <pre>
          <code>{`┌───────── minute (0–59)
│ ┌─────── hour (0–23)
│ │ ┌───── day of month (1–31)
│ │ │ ┌─── month (1–12 or JAN–DEC)
│ │ │ │ ┌─ day of week (0–6 or SUN–SAT, 7 = Sunday)
│ │ │ │ │
* * * * *`}</code>
        </pre>
        <ul>
          <li>
            <code>*</code> every value · <code>5</code> a value ·{' '}
            <code>1-5</code> a range · <code>1,15</code> a list ·{' '}
            <code>*/10</code> every 10th
          </li>
          <li>
            Macros: <code>@hourly</code>, <code>@daily</code>,{' '}
            <code>@weekly</code>, <code>@monthly</code>, <code>@yearly</code>
          </li>
        </ul>
      </>
    }
  >
    <CronTool />
  </ToolPage>
);

export default CronPage;
