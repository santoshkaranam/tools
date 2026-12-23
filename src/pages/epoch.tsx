import { ClockIcon, TrashIcon } from '@heroicons/react/24/outline';
import { useEffect, useMemo, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import { Badge, ErrorNote, ValueRow } from '@/components/ui';
import type { EpochUnit } from '@/lib/epoch';
import { parseTime, relativeTime, toDatetimeLocal } from '@/lib/epoch';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';

type UnitChoice = 'auto' | EpochUnit;

const UNIT_LABEL: Record<EpochUnit | 'date', string> = {
  seconds: 'Unix seconds',
  milliseconds: 'Unix milliseconds',
  microseconds: 'Unix microseconds',
  nanoseconds: 'Unix nanoseconds',
  date: 'Date text',
};

/** Ticks every second, only on the client (avoids hydration mismatch). */
function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function LiveClock() {
  const now = useNow();
  const secs = now ? String(Math.floor(now.getTime() / 1000)) : '—';
  const ms = now ? String(now.getTime()) : '—';
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-neon-yellow/40 bg-neon-yellow/5 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="label flex items-center gap-1.5">
          <ClockIcon className="size-4 text-neon-yellow" aria-hidden="true" />
          Current Unix time
        </p>
        <p
          className="mt-1 font-mono text-3xl font-bold tabular-nums text-neon-yellow sm:text-4xl"
          aria-live="off"
          data-testid="epoch-now"
        >
          {secs}
        </p>
        <p className="font-mono text-sm tabular-nums text-muted">{ms} ms</p>
      </div>
      <div className="flex gap-2">
        <CopyButton value={now ? secs : ''} label="Copy s" />
        <CopyButton value={now ? ms : ''} label="Copy ms" />
      </div>
    </div>
  );
}

const EpochTool = () => {
  const [input, setInput] = useState('');
  const [unit, setUnit] = useState<UnitChoice>('auto');
  useHandoff('epoch', setInput);
  const now = useNow();

  const parsed = useMemo(
    () =>
      input.trim()
        ? parseTime(input, unit === 'auto' ? undefined : unit)
        : undefined,
    [input, unit]
  );

  useToolEvent(
    'epoch-convert',
    parsed
      ? {
          ok: parsed.ok,
          source: parsed.ok ? parsed.value.source : undefined,
          unit,
        }
      : null
  );

  const rows = useMemo(() => {
    if (!parsed?.ok) return [];
    const d = parsed.value.date;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return [
      ['Unix seconds', String(Math.floor(d.getTime() / 1000))],
      ['Unix milliseconds', String(d.getTime())],
      ['ISO 8601 (UTC)', d.toISOString()],
      ['UTC', d.toUTCString()],
      [
        `Local (${tz})`,
        d.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' }),
      ],
    ] as const;
  }, [parsed]);

  return (
    <div className="space-y-6">
      <LiveClock />

      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <label htmlFor="epoch-input" className="label">
            Timestamp or date
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="epoch-unit" className="sr-only">
              Unit
            </label>
            <select
              id="epoch-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value as UnitChoice)}
              className="field w-auto py-1.5 font-sans"
            >
              <option value="auto">Auto-detect unit</option>
              <option value="seconds">Seconds</option>
              <option value="milliseconds">Milliseconds</option>
              <option value="microseconds">Microseconds</option>
              <option value="nanoseconds">Nanoseconds</option>
            </select>
            <button
              type="button"
              className="btn"
              onClick={() => setInput(String(Math.floor(Date.now() / 1000)))}
            >
              Now
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setInput('')}
              disabled={!input}
              aria-label="Clear input"
            >
              <TrashIcon className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <input
          id="epoch-input"
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="1700000000 or 2024-03-01 12:00"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className={`field py-3 text-lg ${
            parsed && !parsed.ok ? 'border-danger' : ''
          }`}
        />
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span>or pick a date:</span>
          <input
            type="datetime-local"
            step={1}
            aria-label="Pick a date and time (local)"
            className="field w-auto py-1.5 font-sans"
            value={parsed?.ok ? toDatetimeLocal(parsed.value.date) : ''}
            onChange={(e) => {
              if (e.target.value)
                setInput(new Date(e.target.value).toISOString());
            }}
          />
        </div>
        {parsed && !parsed.ok && <ErrorNote>{parsed.error}</ErrorNote>}
      </div>

      {parsed?.ok && (
        <div className="animate-fade-up rounded-xl border border-line bg-raised/40 p-4">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge tone="yellow">
              Read as {UNIT_LABEL[parsed.value.source]}
            </Badge>
            {now && (
              <Badge tone="cyan">{relativeTime(parsed.value.date, now)}</Badge>
            )}
          </div>
          {rows.map(([label, value]) => (
            <ValueRow
              key={label}
              label={label}
              value={value}
              action={<CopyButton value={value} label="" />}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const EpochPage = () => (
  <ToolPage
    id="epoch"
    title="Epoch Converter — Unix timestamp to date and back"
    description="Free Unix epoch converter. Convert timestamps in seconds, milliseconds, microseconds or nanoseconds to dates in UTC and local time, and dates back to timestamps."
    about={
      <>
        <h2>What is Unix time?</h2>
        <p>
          Unix time (epoch time, POSIX time) counts the seconds since{' '}
          <code>1970-01-01T00:00:00Z</code>, ignoring leap seconds. It is
          timezone-independent, which makes it the standard way to store and
          exchange moments in time.
        </p>
        <h2>Seconds or milliseconds?</h2>
        <p>
          The unit is guessed from the number of digits: 10 digits are seconds
          (most APIs, databases, JWTs), 13 are milliseconds (JavaScript{' '}
          <code>Date.now()</code>, Java), 16 microseconds and 19 nanoseconds
          (Go, logs). Override it with the unit selector if needed.
        </p>
        <pre>
          <code>{`Math.floor(Date.now() / 1000)          // now, in seconds
new Date(1700000000 * 1000).toISOString() // "2023-11-14T22:13:20.000Z"`}</code>
        </pre>
        <h2>The year 2038 problem</h2>
        <p>
          Systems storing seconds in a signed 32-bit integer overflow at{' '}
          <code>2147483647</code> — 2038-01-19 03:14:07 UTC.
        </p>
      </>
    }
  >
    <EpochTool />
  </ToolPage>
);

export default EpochPage;
