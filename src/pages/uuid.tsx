import {
  ArrowDownTrayIcon,
  ArrowPathIcon,
  ClipboardDocumentIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { copyText, CopyButton } from '@/components/CopyButton';
import { useToast } from '@/components/Toast';
import { ToolPage } from '@/components/ToolPage';
import { Badge, ErrorNote, Segmented, Toggle, ValueRow } from '@/components/ui';
import { relativeTime } from '@/lib/epoch';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';
import type { UuidFormat, UuidVersion } from '@/lib/uuid';
import {
  DEFAULT_FORMAT,
  formatUuid,
  generate,
  inspectUuid,
  NAMESPACES,
  uuidV5,
} from '@/lib/uuid';

const VERSION_HELP: Record<UuidVersion, string> = {
  v4: 'Random (122 random bits). The default choice for IDs and .NET Guid.NewGuid().',
  v7: 'Unix-time ordered + random. Sorts by creation time — ideal for database primary keys.',
  v1: 'Gregorian timestamp + random node. Legacy time-based format.',
  v5: 'Deterministic: SHA-1 of a namespace + name. The same input always gives the same UUID.',
  nil: 'All zeros — a placeholder for "no value".',
  max: 'All ones (RFC 9562) — a sentinel for "maximum value".',
};

const SEPARATORS = {
  newline: { label: 'New line', value: '\n' },
  comma: { label: 'Comma', value: ', ' },
  commaNewline: { label: 'Comma + new line', value: ',\n' },
  space: { label: 'Space', value: ' ' },
} as const;
type Separator = keyof typeof SEPARATORS;

const COUNTS = [1, 10, 100, 1000];

const UuidTool = () => {
  const [version, setVersion] = useState<UuidVersion>('v4');
  const [count, setCount] = useState(5);
  const [format, setFormat] = useState<UuidFormat>(DEFAULT_FORMAT);
  const [separator, setSeparator] = useState<Separator>('newline');
  const [namespace, setNamespace] = useState<string>(NAMESPACES.DNS);
  const [customNs, setCustomNs] = useState('');
  const [names, setNames] = useState('example.com\ndecode-tools.dev');
  const [uuids, setUuids] = useState<string[]>([]);
  const [v5Error, setV5Error] = useState('');
  const [inspect, setInspect] = useState('');
  const toast = useToast();

  const nsValue = namespace === 'custom' ? customNs.trim() : namespace;

  const run = useCallback(async () => {
    if (version !== 'v5') {
      setUuids(generate(version, count));
      return;
    }
    const ns = inspectUuid(nsValue);
    if (!ns.ok) {
      setV5Error(`Namespace: ${ns.error}`);
      setUuids([]);
      return;
    }
    setV5Error('');
    const list = names
      .split('\n')
      .filter((n) => n.length > 0)
      .slice(0, 1000);
    setUuids(await Promise.all(list.map((n) => uuidV5(n, ns.value.canonical))));
  }, [version, count, nsValue, names]);

  // Generate on load and whenever settings change (client-only, so the
  // static HTML never contains a stale UUID).
  useEffect(() => {
    run();
  }, [run]);

  useHandoff('uuid', setInspect);

  const formatted = useMemo(
    () => uuids.map((u) => formatUuid(u, format)),
    [uuids, format]
  );
  const all = formatted.join(SEPARATORS[separator].value);
  const inspected = useMemo(
    () => (inspect.trim() ? inspectUuid(inspect) : undefined),
    [inspect]
  );

  useToolEvent('uuid-generate', {
    version,
    count: version === 'v5' ? uuids.length : count,
    uppercase: format.uppercase,
    hyphens: format.hyphens,
    braces: format.braces,
    urn: format.urn,
    quotes: format.quotes,
    separator,
  });
  useToolEvent(
    'uuid-inspect',
    inspected
      ? {
          ok: inspected.ok,
          version: inspected.ok ? inspected.value.version : undefined,
        }
      : null
  );

  const setFmt = (patch: Partial<UuidFormat>) =>
    setFormat((f) => ({ ...f, ...patch }));

  const copyOne = async (value: string) => {
    if (await copyText(value)) toast.show(`Copied ${value}`);
  };

  const download = () => {
    const blob = new Blob([`${all}\n`], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `uuids-${version}-${formatted.length}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const big = formatted.length <= 5;

  return (
    <div className="space-y-8">
      {toast.node}

      {/* Settings */}
      <div className="space-y-4">
        <div className="max-w-full overflow-x-auto">
          <Segmented
            label="UUID version"
            value={version}
            onChange={setVersion}
            options={[
              { value: 'v4', label: 'v4 Random' },
              { value: 'v7', label: 'v7 Time-ordered' },
              { value: 'v1', label: 'v1 Time' },
              { value: 'v5', label: 'v5 Name' },
              { value: 'nil', label: 'Nil' },
              { value: 'max', label: 'Max' },
            ]}
          />
        </div>
        <p className="text-sm text-muted" data-testid="version-help">
          {VERSION_HELP[version]}
        </p>

        {version === 'v5' ? (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="uuid-ns" className="label">
                Namespace
              </label>
              <select
                id="uuid-ns"
                value={namespace}
                onChange={(e) => setNamespace(e.target.value)}
                className="field font-sans"
              >
                {Object.entries(NAMESPACES).map(([k, v]) => (
                  <option key={k} value={v}>
                    {k} ({v})
                  </option>
                ))}
                <option value="custom">Custom UUID…</option>
              </select>
              {namespace === 'custom' && (
                <input
                  aria-label="Custom namespace UUID"
                  value={customNs}
                  onChange={(e) => setCustomNs(e.target.value)}
                  placeholder="e.g. 3f2504e0-4f89-11d3-9a0c-0305e82c3301"
                  className="field"
                />
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="uuid-names" className="label">
                Names (one per line)
              </label>
              <textarea
                id="uuid-names"
                value={names}
                onChange={(e) => setNames(e.target.value)}
                rows={3}
                spellCheck={false}
                className="field resize-y"
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="uuid-count" className="label mr-1">
              How many
            </label>
            <input
              id="uuid-count"
              type="number"
              min={1}
              max={1000}
              value={count}
              onChange={(e) =>
                setCount(
                  Math.max(1, Math.min(1000, Number(e.target.value) || 1))
                )
              }
              className="field w-24 py-1.5"
            />
            {COUNTS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setCount(n)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  count === n
                    ? 'border-neon-violet text-neon-violet'
                    : 'border-line text-muted hover:text-fg'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Toggle
            checked={format.uppercase}
            onChange={(v) => setFmt({ uppercase: v })}
          >
            Uppercase
          </Toggle>
          <Toggle
            checked={format.hyphens}
            onChange={(v) => setFmt({ hyphens: v })}
          >
            Hyphens
          </Toggle>
          <Toggle
            checked={format.braces}
            onChange={(v) => setFmt({ braces: v })}
          >
            {'{Braces}'}
          </Toggle>
          <Toggle checked={format.urn} onChange={(v) => setFmt({ urn: v })}>
            urn:uuid:
          </Toggle>
          <label className="flex items-center gap-2 text-sm text-muted">
            Quotes
            <select
              value={format.quotes}
              onChange={(e) =>
                setFmt({ quotes: e.target.value as UuidFormat['quotes'] })
              }
              className="field w-auto py-1 font-sans"
            >
              <option value="none">None</option>
              <option value="double">&quot;double&quot;</option>
              <option value="single">&apos;single&apos;</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-muted">
            Separator
            <select
              value={separator}
              onChange={(e) => setSeparator(e.target.value as Separator)}
              className="field w-auto py-1 font-sans"
            >
              {Object.entries(SEPARATORS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Output */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="label">
            {formatted.length} UUID{formatted.length === 1 ? '' : 's'} · click a
            row to copy
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary"
              onClick={run}
              data-testid="regenerate"
            >
              <ArrowPathIcon className="size-4" aria-hidden="true" />
              {version === 'v5' ? 'Regenerate' : 'Generate new'}
            </button>
            <CopyButton value={all} label="Copy all" />
            <button
              type="button"
              className="btn"
              onClick={download}
              disabled={!formatted.length}
            >
              <ArrowDownTrayIcon className="size-4" aria-hidden="true" />
              .txt
            </button>
          </div>
        </div>
        {v5Error && <ErrorNote>{v5Error}</ErrorNote>}
        <ol
          className="max-h-[26rem] overflow-y-auto rounded-xl border border-line bg-raised/40"
          data-testid="uuid-list"
        >
          {formatted.map((u, i) => (
            <li
              // Index is part of the key: nil/max lists repeat the same value.
              // eslint-disable-next-line react/no-array-index-key
              key={`${u}-${i}`}
              className="border-b border-line/50 last:border-0"
            >
              <button
                type="button"
                onClick={() => copyOne(u)}
                title="Click to copy"
                data-track="UUID row (copy)"
                className={`group flex w-full items-center gap-3 px-4 text-left transition hover:bg-neon-violet/10 ${
                  big ? 'py-3' : 'py-1.5'
                }`}
              >
                <span className="w-10 shrink-0 text-right font-mono text-xs text-muted">
                  {i + 1}
                </span>
                <span
                  className={`min-w-0 flex-1 break-all font-mono ${
                    big ? 'text-base text-fg sm:text-lg' : 'text-sm'
                  }`}
                  data-testid="uuid"
                >
                  {u}
                </span>
                <ClipboardDocumentIcon
                  className="size-4 shrink-0 text-muted opacity-0 transition group-hover:opacity-100"
                  aria-hidden="true"
                />
              </button>
            </li>
          ))}
        </ol>
      </div>

      {/* Inspector */}
      <div className="space-y-3 rounded-xl border border-line bg-raised/30 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="uuid-inspect" className="text-lg font-semibold">
            Inspect a UUID / GUID
          </label>
          <div className="flex gap-2">
            {uuids[0] && (
              <button
                type="button"
                className="btn"
                onClick={() => setInspect(uuids[0]!)}
              >
                Use first generated
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => setInspect('')}
              disabled={!inspect}
              aria-label="Clear"
            >
              <TrashIcon className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <input
          id="uuid-inspect"
          value={inspect}
          onChange={(e) => setInspect(e.target.value)}
          placeholder="Paste a UUID, {GUID}, urn:uuid:… or 32 hex digits"
          spellCheck={false}
          autoComplete="off"
          className={`field py-3 ${
            inspected && !inspected.ok ? 'border-danger' : ''
          }`}
        />
        {inspected && !inspected.ok && <ErrorNote>{inspected.error}</ErrorNote>}
        {inspected?.ok && (
          <div className="animate-fade-up" data-testid="uuid-info">
            <div className="mb-2 flex flex-wrap gap-2">
              <Badge tone="lime">Valid</Badge>
              <Badge tone="cyan">{inspected.value.versionName}</Badge>
            </div>
            <ValueRow label="Variant" value={inspected.value.variant} />
            {inspected.value.timestamp && (
              <ValueRow
                label="Created"
                value={`${inspected.value.timestamp.toISOString()} (${relativeTime(
                  inspected.value.timestamp
                )})`}
              />
            )}
            {(
              [
                ['Canonical', inspected.value.canonical],
                ['Uppercase', inspected.value.canonical.toUpperCase()],
                ['No hyphens', inspected.value.canonical.replace(/-/g, '')],
                [
                  '.NET / {GUID}',
                  `{${inspected.value.canonical.toUpperCase()}}`,
                ],
                ['URN', `urn:uuid:${inspected.value.canonical}`],
              ] as const
            ).map(([label, value]) => (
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
    </div>
  );
};

const UuidPage = () => (
  <ToolPage
    id="uuid"
    title="UUID / GUID Generator — v4, v7, v1, v5 online"
    description="Free online UUID and GUID generator. Create random v4, time-ordered v7, v1 and name-based v5 UUIDs in bulk, format them for C#, SQL or JSON, and inspect any UUID. Generated securely in your browser."
    about={
      <>
        <h2>UUID or GUID?</h2>
        <p>
          They are the same thing: a 128-bit identifier written as 32 hex digits
          in groups of 8-4-4-4-12. &quot;GUID&quot; is Microsoft&apos;s name (
          <code>Guid.NewGuid()</code> in .NET, <code>NEWID()</code> in SQL
          Server); &quot;UUID&quot; is the standard name (RFC 9562).
        </p>
        <h2>Which version should I use?</h2>
        <ul>
          <li>
            <strong>v4</strong> — random. Use it when you just need a unique ID.
            The chance of a collision is negligible (2<sup>122</sup>{' '}
            possibilities).
          </li>
          <li>
            <strong>v7</strong> — starts with a millisecond timestamp, so IDs
            sort by creation time. Database indexes stay compact; prefer it for
            primary keys.
          </li>
          <li>
            <strong>v5</strong> — derived from a namespace and a name, so the
            same input always produces the same UUID. Good for stable IDs of
            URLs, emails or file paths.
          </li>
          <li>
            <strong>v1</strong> — legacy time-based. This tool uses a random
            node ID instead of your MAC address, so nothing about your machine
            is revealed.
          </li>
        </ul>
        <h2>Is it secure?</h2>
        <p>
          UUIDs are generated locally with the browser&apos;s cryptographically
          secure <code>crypto.getRandomValues()</code>; nothing is sent to a
          server. UUIDs are identifiers, not secrets — don&apos;t use them as
          passwords or access tokens.
        </p>
        <pre>
          <code>{`crypto.randomUUID()            // JavaScript (v4)
Guid.NewGuid()                 // C#  (v4)
Guid.CreateVersion7()          // C# .NET 9 (v7)
uuid.uuid4()                   // Python (v4)
SELECT gen_random_uuid();      -- PostgreSQL (v4)`}</code>
        </pre>
      </>
    }
  >
    <UuidTool />
  </ToolPage>
);

export default UuidPage;
