import {
  ArrowRightIcon,
  CheckIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { useEffect, useMemo, useRef, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import {
  Badge,
  CodeArea,
  ErrorNote,
  Segmented,
  Stat,
  Toggle,
} from '@/components/ui';
import { sizeBucket } from '@/lib/analytics';
import type { DataFormat } from '@/lib/dataFormats';
import {
  detectFormat,
  FORMAT_LABEL,
  parseData,
  stringifyData,
} from '@/lib/dataFormats';
import type { Indent, JsonResult } from '@/lib/json';
import { jsonStats, parseJson, sortDeep } from '@/lib/json';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';

type Mode = 'pretty' | 'minify';
type InputChoice = 'auto' | DataFormat;

const SAMPLES: Record<DataFormat, string> = {
  json: '{"name":"Decode Tools","version":2,"neon":true,"themes":["dark","light"],"tools":{"jwt":{"path":"/jwt","accent":"pink"},"json":{"path":"/json","accent":"lime"}},"author":null}',
  yaml: `# Kubernetes-style deployment
apiVersion: apps/v1
kind: Deployment
metadata:
  name: decode-tools
  labels:
    app: web
spec:
  replicas: 3
  template:
    spec:
      containers:
        - name: web
          image: nginx:1.27
          ports:
            - containerPort: 80
`,
  toml: `# Cargo-style manifest
[package]
name = "decode-tools"
version = "2.0.0"
edition = "2021"
authors = ["Santosh Karanam"]

[dependencies]
serde = { version = "1.0", features = ["derive"] }
tokio = "1.40"

[[bin]]
name = "decode"
path = "src/main.rs"
`,
};

const bytes = (s: string) => new TextEncoder().encode(s).length;
const kb = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);

type Props = {
  /** Which page this is: sets ids, default formats and analytics names. */
  tool: DataFormat;
};

export function DataFormatTool({ tool }: Props) {
  const [input, setInput] = useState('');
  const [inChoice, setInChoice] = useState<InputChoice>('auto');
  const [out, setOut] = useState<DataFormat>('json');
  const [mode, setMode] = useState<Mode>('pretty');
  const [indent, setIndent] = useState<Indent>(2);
  const [sortKeys, setSortKeys] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useHandoff(tool, setInput);

  const detected = detectFormat(input, tool);
  const inFormat: DataFormat = inChoice === 'auto' ? detected : inChoice;
  const syncPath = inFormat === 'json' && out === 'json';

  // JSON → JSON stays synchronous (instant, no extra libraries).
  const syncParsed = useMemo(
    () => (syncPath && input.trim() ? parseJson(input) : undefined),
    [syncPath, input]
  );
  const syncOutput = useMemo(() => {
    if (!syncParsed?.ok) return '';
    const value = sortKeys ? sortDeep(syncParsed.value) : syncParsed.value;
    if (mode === 'minify') return JSON.stringify(value);
    return JSON.stringify(value, null, indent === 'tab' ? '\t' : indent);
  }, [syncParsed, mode, indent, sortKeys]);

  // Conversions involving YAML/TOML load their parser on demand.
  const [asyncState, setAsyncState] = useState<{
    parsed?: JsonResult<unknown>;
    output: string;
    convertError?: string;
  }>({ output: '' });

  useEffect(() => {
    if (syncPath) return undefined;
    if (!input.trim()) {
      setAsyncState({ output: '' });
      return undefined;
    }
    let stale = false;
    (async () => {
      const parsed = await parseData(input, inFormat);
      if (stale) return;
      if (!parsed.ok) {
        setAsyncState({ parsed, output: '' });
        return;
      }
      const res = await stringifyData(parsed.value, out, {
        indent: out === 'yaml' && indent === 'tab' ? 2 : indent,
        minify: out === 'json' && mode === 'minify',
        sortKeys,
      });
      if (stale) return;
      setAsyncState(
        res.ok
          ? { parsed, output: res.value }
          : { parsed, output: '', convertError: res.error }
      );
    })();
    return () => {
      stale = true;
    };
  }, [syncPath, input, inFormat, out, mode, indent, sortKeys]);

  let parsed: JsonResult<unknown> | undefined = syncParsed;
  if (!syncPath) parsed = input.trim() ? asyncState.parsed : undefined;
  const output = syncPath ? syncOutput : asyncState.output;
  const convertError = syncPath ? undefined : asyncState.convertError;
  const stats = parsed?.ok ? jsonStats(parsed.value) : undefined;

  useToolEvent(
    tool === 'json' ? 'json-format' : `${tool}-convert`,
    parsed
      ? {
          ok: parsed.ok,
          from: inFormat,
          to: out,
          mode: out === 'json' ? mode : undefined,
          indent: String(indent),
          sortKeys,
          size: sizeBucket(input.length),
          depth: stats?.depth,
          errorAt: !parsed.ok && parsed.at ? 'located' : undefined,
        }
      : null
  );

  const jumpToError = () => {
    if (!parsed || parsed.ok || !parsed.at || !inputRef.current) return;
    const el = inputRef.current;
    el.focus();
    el.setSelectionRange(parsed.at.position, parsed.at.position + 1);
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 20;
    el.scrollTop = Math.max(0, (parsed.at.line - 3) * lineHeight);
  };

  const jsonLabel = mode === 'pretty' ? 'Formatted' : 'Minified';
  const outLabel = out === 'json' ? jsonLabel : `${FORMAT_LABEL[out]} output`;

  let outputFooter: React.ReactNode = null;
  if (convertError) outputFooter = <ErrorNote>{convertError}</ErrorNote>;
  else if (stats) {
    outputFooter = (
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <Stat label="Size" value={kb(bytes(output))} />
        <Stat label="Root" value={stats.kind} />
        <Stat label="Keys" value={stats.keys} />
        <Stat label="Depth" value={stats.depth} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-muted">
          From
          <select
            value={inChoice}
            onChange={(e) => setInChoice(e.target.value as InputChoice)}
            className="field w-auto py-1.5 font-sans"
            aria-label="Input format"
            data-testid={`${tool}-from`}
          >
            <option value="auto">
              Auto-detect{input.trim() ? ` (${FORMAT_LABEL[inFormat]})` : ''}
            </option>
            <option value="json">JSON</option>
            <option value="yaml">YAML</option>
            <option value="toml">TOML</option>
          </select>
        </label>
        <ArrowRightIcon className="size-4 text-muted" aria-hidden="true" />
        <Segmented
          label="Output format"
          value={out}
          onChange={setOut}
          options={[
            { value: 'json', label: 'JSON' },
            { value: 'yaml', label: 'YAML' },
            { value: 'toml', label: 'TOML' },
          ]}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {out === 'json' && (
          <Segmented
            label="Output style"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'pretty', label: 'Beautify' },
              { value: 'minify', label: 'Minify' },
            ]}
          />
        )}
        {((out === 'json' && mode === 'pretty') || out === 'yaml') && (
          <Segmented
            label="Indentation"
            value={out === 'yaml' && indent === 'tab' ? 2 : indent}
            onChange={setIndent}
            options={[
              { value: 2, label: '2 spaces' },
              { value: 4, label: '4 spaces' },
              ...(out === 'json'
                ? [{ value: 'tab' as const, label: 'Tab' }]
                : []),
            ]}
          />
        )}
        <Toggle checked={sortKeys} onChange={setSortKeys}>
          Sort keys A→Z
        </Toggle>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <CodeArea
          ref={inputRef}
          id={`${tool}-input`}
          label={`Input ${FORMAT_LABEL[inFormat]}`}
          placeholder={
            tool === 'json'
              ? 'Paste JSON, e.g. {"hello":"world"} — YAML and TOML work too'
              : `Paste ${FORMAT_LABEL[tool]} here — JSON works too`
          }
          value={input}
          onChange={(e) => setInput(e.target.value)}
          invalid={parsed ? !parsed.ok : false}
          className="min-h-80"
          actions={
            <>
              {parsed?.ok && (
                <Badge tone="lime">
                  <CheckIcon className="size-3.5" aria-hidden="true" /> Valid{' '}
                  {FORMAT_LABEL[inFormat]}
                </Badge>
              )}
              <button
                type="button"
                className="btn"
                onClick={() => setInput(SAMPLES[tool])}
              >
                Sample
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
            </>
          }
          footer={
            parsed && !parsed.ok ? (
              <ErrorNote>
                {parsed.at && (
                  <button
                    type="button"
                    onClick={jumpToError}
                    className="mr-1 font-mono font-semibold underline underline-offset-2"
                  >
                    Line {parsed.at.line}, col {parsed.at.column}:
                  </button>
                )}
                {parsed.error}
              </ErrorNote>
            ) : (
              <Stat label="Size" value={kb(bytes(input))} />
            )
          }
        />
        <CodeArea
          id={`${tool}-output`}
          label={outLabel}
          readOnly
          placeholder={`${FORMAT_LABEL[out]} appears here as you type`}
          value={output}
          className="min-h-80"
          actions={
            <>
              <button
                type="button"
                className="btn"
                disabled={!output}
                onClick={() => setInput(output)}
                title="Replace the input with this result"
              >
                Use as input
              </button>
              <CopyButton value={output} />
            </>
          }
          footer={outputFooter}
        />
      </div>
    </div>
  );
}
