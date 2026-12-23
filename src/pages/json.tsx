import { CheckIcon, TrashIcon } from '@heroicons/react/24/outline';
import { useMemo, useRef, useState } from 'react';

import { CopyButton } from '@/components/CopyButton';
import { ToolPage } from '@/components/ToolPage';
import {
  Badge,
  CodeArea,
  ErrorNote,
  Segmented,
  Stat,
  Toggle,
} from '@/components/ui';
import type { Indent } from '@/lib/json';
import { jsonStats, parseJson, sortDeep } from '@/lib/json';
import { useHandoff } from '@/lib/useHandoff';
import { useToolEvent } from '@/lib/useToolEvent';
import { sizeBucket } from '@/lib/analytics';

type Mode = 'pretty' | 'minify';

const SAMPLE =
  '{"name":"Decode Tools","version":2,"neon":true,"themes":["dark","light"],"tools":{"jwt":{"path":"/jwt","accent":"pink"},"json":{"path":"/json","accent":"lime"}},"author":null}';

const bytes = (s: string) => new TextEncoder().encode(s).length;
const kb = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);

const JsonTool = () => {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<Mode>('pretty');
  const [indent, setIndent] = useState<Indent>(2);
  const [sortKeys, setSortKeys] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useHandoff('json', setInput);

  const parsed = useMemo(
    () => (input.trim() ? parseJson(input) : undefined),
    [input]
  );

  const output = useMemo(() => {
    if (!parsed?.ok) return '';
    const value = sortKeys ? sortDeep(parsed.value) : parsed.value;
    if (mode === 'minify') return JSON.stringify(value);
    return JSON.stringify(value, null, indent === 'tab' ? '\t' : indent);
  }, [parsed, mode, indent, sortKeys]);

  const stats = parsed?.ok ? jsonStats(parsed.value) : undefined;

  useToolEvent(
    'json-format',
    parsed
      ? {
          ok: parsed.ok,
          mode,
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
    // Scroll the error line into view.
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 20;
    el.scrollTop = Math.max(0, (parsed.at.line - 3) * lineHeight);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Output style"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'pretty', label: 'Beautify' },
            { value: 'minify', label: 'Minify' },
          ]}
        />
        {mode === 'pretty' && (
          <Segmented
            label="Indentation"
            value={indent}
            onChange={setIndent}
            options={[
              { value: 2, label: '2 spaces' },
              { value: 4, label: '4 spaces' },
              { value: 'tab', label: 'Tab' },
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
          id="json-input"
          label="Input JSON"
          placeholder='Paste JSON, e.g. {"hello":"world"}'
          value={input}
          onChange={(e) => setInput(e.target.value)}
          invalid={parsed ? !parsed.ok : false}
          className="min-h-80"
          actions={
            <>
              {parsed?.ok && (
                <Badge tone="lime">
                  <CheckIcon className="size-3.5" aria-hidden="true" /> Valid
                </Badge>
              )}
              <button
                type="button"
                className="btn"
                onClick={() => setInput(SAMPLE)}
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
          id="json-output"
          label={mode === 'pretty' ? 'Formatted' : 'Minified'}
          readOnly
          placeholder="Formatted JSON appears here as you type"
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
          footer={
            stats ? (
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <Stat label="Size" value={kb(bytes(output))} />
                <Stat label="Root" value={stats.kind} />
                <Stat label="Keys" value={stats.keys} />
                <Stat label="Depth" value={stats.depth} />
              </div>
            ) : null
          }
        />
      </div>
    </div>
  );
};

const JsonPage = () => (
  <ToolPage
    id="json"
    title="JSON Formatter & Validator — beautify or minify online"
    description="Free online JSON formatter and validator. Beautify or minify JSON, sort keys and find syntax errors by line and column. Runs in your browser."
    about={
      <>
        <h2>Formatting JSON</h2>
        <p>
          Paste minified or messy JSON and it is validated and re-indented as
          you type. Choose 2 spaces, 4 spaces or tabs, sort object keys
          alphabetically to make diffs stable, or minify to strip all whitespace
          for transport.
        </p>
        <h2>Common syntax errors</h2>
        <ul>
          <li>
            Trailing commas: <code>{'{"a": 1,}'}</code>
          </li>
          <li>
            Single quotes instead of double quotes: <code>{"{'a': 1}"}</code>
          </li>
          <li>
            Unquoted keys: <code>{'{a: 1}'}</code>
          </li>
          <li>
            Comments — JSON does not allow <code>&#47;&#47;</code> or{' '}
            <code>{'/* */'}</code>
          </li>
        </ul>
        <p>
          Click the line/column in an error message to jump straight to the
          problem in the input.
        </p>
        <pre>
          <code>{`JSON.stringify(JSON.parse(text), null, 2) // beautify
JSON.stringify(JSON.parse(text))          // minify`}</code>
        </pre>
      </>
    }
  >
    <JsonTool />
  </ToolPage>
);

export default JsonPage;
